import { pool } from "../database.js";
import mercadopago from "mercadopago";
import dotenv from "dotenv";
dotenv.config();

if (process.env.MP_TOKEN) mercadopago.configure({ access_token: process.env.MP_TOKEN });

// ── SUBIR COMPROBANTE (pendiente de verificación admin) ──────
export const subirComprobanteQR = async (req, res) => {
  const client = await pool.connect();
  try {
    const { cuotaId, codigoUsuario, comprobante } = req.body;
    if (!cuotaId || !codigoUsuario || !comprobante) {
      client.release();
      return res.status(400).json({ error: "Faltan cuotaId, codigoUsuario o comprobante" });
    }

    // Verificar cuota
    const verif = await client.query(`
      SELECT c.id, c.estado, c.monto, c.numero_cuota, m.id as membresia_id, m.usuario_id
      FROM cuotas c
      JOIN membresias m ON c.membresia_id = m.id
      JOIN usuarios u ON m.usuario_id = u.id
      WHERE c.id = $1 AND u.codigo_usuario = $2`,
      [Number(cuotaId), codigoUsuario]
    );

    if (verif.rows.length === 0) {
      client.release();
      return res.status(404).json({ error: "Cuota no encontrada" });
    }
    const cuota = verif.rows[0];
    if (cuota.estado === "pagado") {
      client.release();
      return res.status(400).json({ error: "Esta cuota ya está pagada" });
    }

    // Verificar que no tenga ya un pago pendiente
    const existe = await client.query(
      "SELECT id FROM pagos WHERE cuota_id = $1 AND estado IN ('pendiente','pendiente_verificacion')",
      [cuota.id]
    );
    if (existe.rows.length > 0) {
      client.release();
      return res.status(400).json({ error: "Ya existe un pago pendiente de verificación para esta cuota" });
    }

    // Guardar comprobante como texto base64 (en producción usar S3/Cloudinary)
    const comprobanteRef = `comp-cuota${cuotaId}-${Date.now()}`;

    await client.query(`
      INSERT INTO pagos (usuario_id, tipo, referencia_id, cuota_id, monto, metodo, estado, comprobante_url)
      VALUES ($1, 'membresia', $2, $3, $4, 'QR', 'pendiente_verificacion', $5)`,
      [cuota.usuario_id, cuota.membresia_id, cuota.id, cuota.monto, comprobante]
    );

    client.release();
    res.json({
      mensaje: "Comprobante enviado. Un administrador verificará tu pago pronto.",
      estado: "pendiente_verificacion",
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    client.release();
    console.error("❌ subirComprobanteQR:", err.message);
    res.status(500).json({ error: "Error interno", detalle: err.message });
  }
};

// ── INICIAR PAGO MERCADO PAGO ────────────────────────────────
export const iniciarPagoMP = async (req, res) => {
  try {
    const { cuotaId, codigoUsuario } = req.body;
    if (!process.env.MP_TOKEN) {
      return res.status(503).json({ error: "Mercado Pago no configurado. Agrega MP_TOKEN al .env" });
    }
    const cuotaRes = await pool.query(`
      SELECT c.*, m.plan, u.nombre, u.email
      FROM cuotas c
      JOIN membresias m ON c.membresia_id = m.id
      JOIN usuarios u ON m.usuario_id = u.id
      WHERE c.id = $1 AND u.codigo_usuario = $2`,
      [cuotaId, codigoUsuario]
    );
    if (cuotaRes.rows.length === 0) return res.status(404).json({ error: "Cuota no encontrada" });
    const cuota = cuotaRes.rows[0];
    if (cuota.estado === "pagado") return res.status(400).json({ error: "Ya está pagada" });

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const backendUrl  = process.env.BACKEND_URL  || "http://localhost:4000";

    const pref = await mercadopago.preferences.create({
      items: [{
        title: `${cuota.plan} - Cuota ${cuota.numero_cuota}`,
        quantity: 1, currency_id: "BOB", unit_price: Number(cuota.monto),
      }],
      payer: { name: cuota.nombre, email: cuota.email || `${codigoUsuario}@playacanaveral.com` },
      external_reference: `CUOTA-${cuotaId}-${codigoUsuario}`,
      back_urls: {
        success: `${frontendUrl}/mi-cuenta?pago=exitoso&codigo=${codigoUsuario}`,
        failure: `${frontendUrl}/mi-cuenta?pago=fallido&codigo=${codigoUsuario}`,
        pending: `${frontendUrl}/mi-cuenta?pago=pendiente&codigo=${codigoUsuario}`,
      },
      auto_return: "approved",
      notification_url: `${backendUrl}/api/pagos/mp/webhook`,
    });

    // Registrar intención de pago
    await pool.query(`
      INSERT INTO pagos (usuario_id, tipo, referencia_id, cuota_id, monto, metodo, estado, referencia_qr)
      SELECT m.usuario_id, 'membresia', m.id, $1, c.monto, 'mercadopago', 'pendiente', $2
      FROM cuotas c JOIN membresias m ON c.membresia_id = m.id WHERE c.id = $1`,
      [cuotaId, pref.body.id]
    );

    res.json({ init_point: pref.body.init_point, sandbox_init_point: pref.body.sandbox_init_point });
  } catch (err) {
    console.error("❌ iniciarPagoMP:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── WEBHOOK MERCADO PAGO (automático) ────────────────────────
export const webhookMercadoPago = async (req, res) => {
  try {
    const { type, data } = req.body;
    if (type !== "payment" || !data?.id) return res.sendStatus(200);
    const pagoRes = await mercadopago.payment.findById(data.id);
    const pago = pagoRes.body;
    if (pago.status === "approved" && pago.external_reference) {
      const cuotaId = pago.external_reference.split("-")[1];
      await activarCuotaAutomatica(cuotaId, String(pago.id));
    }
    res.sendStatus(200);
  } catch (err) {
    console.error("❌ webhook:", err.message);
    res.sendStatus(500);
  }
};

// ── VERIFICAR REDIRECT MP ────────────────────────────────────
export const verificarPagoMP = async (req, res) => {
  try {
    const { payment_id, external_reference, status } = req.query;
    if (status === "approved" && external_reference) {
      const cuotaId = external_reference.split("-")[1];
      await activarCuotaAutomatica(cuotaId, payment_id);
    }
    res.json({ estado: status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── HELPER: activar cuota y membresía si corresponde ────────
async function activarCuotaAutomatica(cuotaId, referencia) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE cuotas SET estado='pagado', fecha_pago=NOW() WHERE id=$1", [cuotaId]);
    await client.query("UPDATE pagos SET estado='confirmado' WHERE cuota_id=$1 AND estado='pendiente'", [cuotaId]);
    const check = await client.query(`
      SELECT membresia_id, COUNT(*) as total,
             SUM(CASE WHEN estado='pagado' THEN 1 ELSE 0 END) as pagadas
      FROM cuotas WHERE membresia_id=(SELECT membresia_id FROM cuotas WHERE id=$1)
      GROUP BY membresia_id`, [cuotaId]
    );
    if (check.rows.length > 0) {
      const { total, pagadas, membresia_id } = check.rows[0];
      if (parseInt(pagadas) >= parseInt(total)) {
        await client.query("UPDATE membresias SET estado='activa' WHERE id=$1", [membresia_id]);
        console.log("✅ Membresía activada:", membresia_id);
      }
    }
    await client.query("COMMIT");
    console.log("✅ Cuota activada:", cuotaId, "ref:", referencia);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
