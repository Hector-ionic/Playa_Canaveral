import { pool } from "../database.js";

// ── USUARIO: Solicitar plan de cuotas para su lote ───────────
export const crearSolicitud = async (req, res) => {
  try {
    const { numCuotas } = req.body;
    const usuarioId = req.usuario.id;

    if (!numCuotas || numCuotas < 1 || numCuotas > 36)
      return res.status(400).json({ error: "Número de cuotas inválido (1-36)" });

    // Buscar lote del usuario
    const loteRes = await pool.query(
      "SELECT * FROM lotes WHERE usuario_id = $1 AND estado = 'reservado'",
      [usuarioId]
    );
    if (loteRes.rows.length === 0)
      return res.status(404).json({ error: "No tienes un lote reservado" });

    const lote = loteRes.rows[0];
    const montoCuota = Math.ceil(Number(lote.precio) / numCuotas);

    // Verificar que no tenga solicitud pendiente
    const existe = await pool.query(
      "SELECT id FROM solicitudes_cuotas WHERE usuario_id = $1 AND estado = 'pendiente'",
      [usuarioId]
    );
    if (existe.rows.length > 0)
      return res.status(409).json({ error: "Ya tienes una solicitud pendiente. Espera la aprobación del administrador." });

    const result = await pool.query(
      `INSERT INTO solicitudes_cuotas (usuario_id, lote_id, num_cuotas, monto_cuota, precio_total)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [usuarioId, lote.id, numCuotas, montoCuota, lote.precio]
    );

    res.status(201).json({
      mensaje: "Solicitud enviada. El administrador la revisará pronto.",
      solicitud: result.rows[0],
    });
  } catch (err) {
    console.error("❌ crearSolicitud:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── USUARIO: Ver su solicitud actual ─────────────────────────
export const miSolicitud = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.*, l.codigo_lote, l.manzana, l.superficie, l.precio
       FROM solicitudes_cuotas s JOIN lotes l ON s.lote_id = l.id
       WHERE s.usuario_id = $1 ORDER BY s.created_at DESC LIMIT 1`,
      [req.usuario.id]
    );
    res.json(result.rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── ADMIN: Ver todas las solicitudes ─────────────────────────
export const getSolicitudes = async (req, res) => {
  try {
    const { estado = "pendiente" } = req.query;
    const result = await pool.query(
      `SELECT s.*, u.nombre, u.codigo_usuario, u.telefono, u.ci,
              l.codigo_lote, l.manzana, l.superficie, l.precio as precio_lote
       FROM solicitudes_cuotas s
       JOIN usuarios u ON s.usuario_id = u.id
       JOIN lotes l ON s.lote_id = l.id
       WHERE s.estado = $1
       ORDER BY s.created_at DESC`,
      [estado]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── ADMIN: Aprobar solicitud y generar cuotas ─────────────────
export const aprobarSolicitud = async (req, res) => {
  const client = await pool.connect();
  try {
    const { solicitudId } = req.params;

    const solRes = await client.query(
      "SELECT * FROM solicitudes_cuotas WHERE id = $1",
      [solicitudId]
    );
    if (solRes.rows.length === 0) {
      client.release();
      return res.status(404).json({ error: "Solicitud no encontrada" });
    }
    const sol = solRes.rows[0];
    if (sol.estado !== "pendiente") {
      client.release();
      return res.status(400).json({ error: "Esta solicitud ya fue procesada" });
    }

    await client.query("BEGIN");

    // Marcar solicitud como aprobada
    await client.query(
      "UPDATE solicitudes_cuotas SET estado = 'aprobada' WHERE id = $1",
      [solicitudId]
    );

    // Eliminar cuotas existentes del lote (si las hay)
    await client.query("DELETE FROM cuotas WHERE lote_id = $1", [sol.lote_id]);

    // Crear cuotas según el plan aprobado
    for (let i = 1; i <= sol.num_cuotas; i++) {
      const fv = new Date();
      fv.setMonth(fv.getMonth() + i - 1);
      await client.query(
        `INSERT INTO cuotas (lote_id, numero_cuota, monto, fecha_vencimiento, estado)
         VALUES ($1,$2,$3,$4,'pendiente')`,
        [sol.lote_id, i, sol.monto_cuota, fv.toISOString().split("T")[0]]
      );
    }

    await client.query("COMMIT");
    res.json({ mensaje: `Plan de ${sol.num_cuotas} cuotas aprobado y generado exitosamente` });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("❌ aprobarSolicitud:", err.message);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};

// ── ADMIN: Rechazar solicitud ─────────────────────────────────
export const rechazarSolicitud = async (req, res) => {
  try {
    const { solicitudId } = req.params;
    const { nota } = req.body;
    await pool.query(
      "UPDATE solicitudes_cuotas SET estado = 'rechazada', nota_admin = $1 WHERE id = $2",
      [nota || "Solicitud rechazada por el administrador", solicitudId]
    );
    res.json({ mensaje: "Solicitud rechazada" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
