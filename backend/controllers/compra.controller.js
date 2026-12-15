import { pool } from "../database.js";
import { generarCodigoUsuario } from "../utils/generarCodigoUsuario.js";

const PLANES = {
  "Membresía Básica":   { precio: 500,  maxBeneficiarios: 2 },
  "Membresía Familiar": { precio: 800,  maxBeneficiarios: 5 },
  "Membresía Premium":  { precio: 1200, maxBeneficiarios: 8 },
};

// Verificar tablas al arrancar
export const verificarTablas = async () => {
  try {
    const res = await pool.query(`SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name`);
    const tablas = res.rows.map(r => r.table_name);
    const requeridas = ["usuarios","membresias","beneficiarios","lotes","cuotas","pagos","admins"];
    const faltantes = requeridas.filter(t => !tablas.includes(t));
    if (faltantes.length > 0) console.error("❌ TABLAS FALTANTES:", faltantes.join(", "));
    else console.log("✅ Tablas OK:", tablas.join(", "));
    const lotesCount = await pool.query("SELECT COUNT(*) FROM lotes");
    if (parseInt(lotesCount.rows[0].count) === 0) console.warn("⚠️  Tabla lotes VACÍA → Ejecuta seed_lotes.sql");
    else console.log("🏠 Lotes en DB:", lotesCount.rows[0].count);
  } catch (err) { console.error("❌ verificarTablas:", err.message); }
};
verificarTablas();

// ── COMPRAR MEMBRESÍA ────────────────────────────────────────
export const crearCompra = async (req, res) => {
  const client = await pool.connect();
  try {
    const { nombre, telefono, ci, fechaNacimiento, email, plan, cuotas, beneficiarios = [] } = req.body;
    if (!nombre || !telefono || !ci || !fechaNacimiento || !plan)
      return res.status(400).json({ error: "Faltan datos: nombre, telefono, ci, fechaNacimiento, plan" });

    const planData = PLANES[plan];
    if (!planData) return res.status(400).json({ error: `Plan inválido. Opciones: ${Object.keys(PLANES).join(", ")}` });
    if (beneficiarios.length > planData.maxBeneficiarios)
      return res.status(400).json({ error: `El plan "${plan}" permite máximo ${planData.maxBeneficiarios} beneficiarios.` });

    for (const [i, b] of beneficiarios.entries()) {
      if (!b.nombre || !b.ci || !b.fechaNacimiento)
        return res.status(400).json({ error: `Beneficiario ${i + 1} incompleto.` });
    }

    await client.query("BEGIN");
    const codigoUsuario = generarCodigoUsuario(fechaNacimiento, ci);
    const existe = await client.query("SELECT id FROM usuarios WHERE ci = $1", [ci]);
    if (existe.rows.length > 0) { await client.query("ROLLBACK"); return res.status(409).json({ error: "Ya existe un registro con ese CI." }); }

    const uRes = await client.query(
      `INSERT INTO usuarios (nombre, telefono, ci, fecha_nacimiento, email, codigo_usuario) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [nombre, telefono, ci, fechaNacimiento, email || null, codigoUsuario]
    );
    const usuarioId = uRes.rows[0].id;
    const numCuotas = cuotas || 1;
    const montoCuota = Math.ceil(planData.precio / numCuotas);

    const mRes = await client.query(
      `INSERT INTO membresias (usuario_id, plan, precio_total, num_cuotas, monto_cuota, estado) VALUES ($1,$2,$3,$4,$5,'pendiente') RETURNING *`,
      [usuarioId, plan, planData.precio, numCuotas, montoCuota]
    );
    const membresiaId = mRes.rows[0].id;

    for (let i = 1; i <= numCuotas; i++) {
      const fv = new Date(); fv.setMonth(fv.getMonth() + i - 1);
      await client.query(
        `INSERT INTO cuotas (membresia_id, numero_cuota, monto, fecha_vencimiento, estado) VALUES ($1,$2,$3,$4,'pendiente')`,
        [membresiaId, i, montoCuota, fv.toISOString().split("T")[0]]
      );
    }

    const beneficiariosInsertados = [];
    for (const b of beneficiarios) {
      const cb = generarCodigoUsuario(b.fechaNacimiento, b.ci);
      await client.query(
        `INSERT INTO beneficiarios (membresia_id, nombre, ci, fecha_nacimiento, codigo_usuario) VALUES ($1,$2,$3,$4,$5)`,
        [membresiaId, b.nombre, b.ci, b.fechaNacimiento, cb]
      );
      beneficiariosInsertados.push({ nombre: b.nombre, codigoUsuario: cb });
    }

    await client.query("COMMIT");
    res.status(201).json({
      mensaje: "Compra registrada exitosamente",
      titular: { nombre, codigoUsuario, plan, precioTotal: planData.precio, numCuotas, montoCuota },
      beneficiarios: beneficiariosInsertados,
      instruccionesPago: { monto: planData.precio, nota: "Una vez confirmado el pago tu membresía quedará activa." }
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("❌ crearCompra:", error.message);
    res.status(500).json({ error: "Error interno", detalle: error.message });
  } finally { client.release(); }
};

// ── OBTENER CUENTA (lote + membresía) ───────────────────────
export const obtenerCompra = async (req, res) => {
  try {
    const { codigoUsuario } = req.params;

    // Usuario base
    const uRes = await pool.query(
      `SELECT u.* FROM usuarios u WHERE u.codigo_usuario = $1`,
      [codigoUsuario]
    );
    if (uRes.rows.length === 0)
      return res.status(404).json({ error: "Código de usuario no encontrado" });

    const usuario = uRes.rows[0];

    // Lote reservado por este usuario
    const loteRes = await pool.query(
      `SELECT l.*, 
              COUNT(c.id) as total_cuotas,
              SUM(CASE WHEN c.estado = 'pagado' THEN 1 ELSE 0 END) as cuotas_pagadas
       FROM lotes l
       LEFT JOIN cuotas c ON c.lote_id = l.id
       WHERE l.usuario_id = $1
       GROUP BY l.id`,
      [usuario.id]
    );

    // Membresía
    const mRes = await pool.query(
      `SELECT m.plan, m.precio_total, m.num_cuotas, m.monto_cuota, m.estado as estado_membresia
       FROM membresias m WHERE m.usuario_id = $1`,
      [usuario.id]
    );

    // Cuotas del lote
    const cuotasLote = await pool.query(
      `SELECT c.* FROM cuotas c
       JOIN lotes l ON c.lote_id = l.id
       WHERE l.usuario_id = $1
       ORDER BY c.numero_cuota`,
      [usuario.id]
    );

    // Cuotas de membresía
    const cuotasMem = await pool.query(
      `SELECT c.* FROM cuotas c
       JOIN membresias m ON c.membresia_id = m.id
       WHERE m.usuario_id = $1
       ORDER BY c.numero_cuota`,
      [usuario.id]
    );

    // Beneficiarios
    const benef = await pool.query(
      `SELECT b.nombre, b.ci, b.codigo_usuario FROM beneficiarios b
       JOIN membresias m ON b.membresia_id = m.id
       WHERE m.usuario_id = $1`,
      [usuario.id]
    );

    const lote = loteRes.rows[0] || null;
    const membresia = mRes.rows[0] || null;

    res.json({
      usuario: {
        ...usuario,
        // Si tiene membresía, exponer sus datos
        ...(membresia || {}),
      },
      lote,
      cuotasLote: cuotasLote.rows,
      cuotas: cuotasMem.rows,           // cuotas de membresía (compatibilidad)
      beneficiarios: benef.rows,
    });
  } catch (error) {
    console.error("❌ obtenerCompra:", error.message);
    res.status(500).json({ error: "Error interno", detalle: error.message });
  }
};

// ── RESERVAR LOTE (crea usuario + cuotas del lote) ──────────
export const reservarLote = async (req, res) => {
  const client = await pool.connect();
  try {
    const { nombre, telefono, ci, fechaNacimiento, email, loteId, cuotas = 24 } = req.body;
    if (!nombre || !telefono || !ci || !fechaNacimiento || !loteId)
      return res.status(400).json({ error: "Faltan datos: nombre, telefono, ci, fechaNacimiento, loteId" });

    await client.query("BEGIN");
    const codigoUsuario = generarCodigoUsuario(fechaNacimiento, ci);

    // Buscar lote disponible
    const loteResult = await client.query(
      "SELECT * FROM lotes WHERE codigo_lote = $1 AND estado = 'disponible'",
      [String(loteId)]
    );
    if (loteResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: `El lote "${loteId}" no está disponible.` });
    }
    const lote = loteResult.rows[0];

    // Crear o reusar usuario
    let usuarioId;
    const usuarioExiste = await client.query("SELECT id FROM usuarios WHERE ci = $1", [ci]);
    if (usuarioExiste.rows.length > 0) {
      usuarioId = usuarioExiste.rows[0].id;
    } else {
      const uRes = await client.query(
        `INSERT INTO usuarios (nombre, telefono, ci, fecha_nacimiento, email, codigo_usuario) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [nombre, telefono, ci, fechaNacimiento, email || null, codigoUsuario]
      );
      usuarioId = uRes.rows[0].id;
    }

    // Marcar lote como reservado
    await client.query(
      "UPDATE lotes SET estado='reservado', usuario_id=$1, fecha_reserva=NOW() WHERE codigo_lote=$2",
      [usuarioId, String(loteId)]
    );

    // Crear cuotas del lote
    const numCuotas = Number(cuotas) || 24;
    const montoCuota = Math.ceil(Number(lote.precio) / numCuotas);

    for (let i = 1; i <= numCuotas; i++) {
      const fv = new Date(); fv.setMonth(fv.getMonth() + i - 1);
      await client.query(
        `INSERT INTO cuotas (lote_id, numero_cuota, monto, fecha_vencimiento, estado) VALUES ($1,$2,$3,$4,'pendiente')`,
        [lote.id, i, montoCuota, fv.toISOString().split("T")[0]]
      );
    }

    await client.query("COMMIT");
    res.status(201).json({
      mensaje: "Lote reservado exitosamente",
      codigoUsuario,
      lote: lote.codigo_lote,
      numCuotas,
      montoCuota,
      precioTotal: lote.precio,
      instruccionesPago: {
        monto: lote.precio,
        montoCuota,
        numCuotas,
        nota: "Un asesor confirmará tu reserva en menos de 24 horas."
      }
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("❌ reservarLote:", error.message);
    res.status(500).json({ error: "Error interno", detalle: error.message });
  } finally { client.release(); }
};
