import { pool } from "../database.js";

// ── DASHBOARD ─────────────────────────────────────────────────
export const getDashboard = async (req, res) => {
  try {
    const [usuarios, memActivas, pagosConf, pagosPend, lotes, solicPend] = await Promise.all([
      pool.query("SELECT COUNT(*) FROM usuarios"),
      pool.query("SELECT COUNT(*) FROM membresias WHERE estado = 'activa'"),
      pool.query("SELECT COUNT(*), COALESCE(SUM(monto),0) as total FROM pagos WHERE estado = 'confirmado'"),
      pool.query("SELECT COUNT(*) FROM pagos WHERE estado IN ('pendiente','pendiente_verificacion')"),
      pool.query("SELECT estado, COUNT(*) FROM lotes GROUP BY estado"),
      pool.query("SELECT COUNT(*) FROM solicitudes_cuotas WHERE estado = 'pendiente'"),
    ]);
    res.json({
      usuarios:           parseInt(usuarios.rows[0].count),
      membresiasActivas:  parseInt(memActivas.rows[0].count),
      pagosConfirmados:   parseInt(pagosConf.rows[0].count),
      ingresoTotal:       parseFloat(pagosConf.rows[0].total),
      pagosPendientes:    parseInt(pagosPend.rows[0].count),
      solicitudesPendientes: parseInt(solicPend.rows[0].count),
      lotes:              lotes.rows,
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── PAGOS PENDIENTES ──────────────────────────────────────────
export const getPagosPendientes = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.id, p.monto, p.metodo, p.estado, p.comprobante_url, p.created_at,
             u.nombre, u.codigo_usuario, u.telefono, u.ci,
             c.numero_cuota, m.plan, p.cuota_id
      FROM pagos p
      JOIN usuarios u ON p.usuario_id = u.id
      LEFT JOIN cuotas c ON p.cuota_id = c.id
      LEFT JOIN membresias m ON c.membresia_id = m.id
      WHERE p.estado IN ('pendiente','pendiente_verificacion')
      ORDER BY p.created_at DESC
    `);
    res.json(Array.isArray(result.rows) ? result.rows : []);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── TODOS LOS PAGOS ───────────────────────────────────────────
export const getTodosPagos = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.id, p.monto, p.metodo, p.estado, p.created_at,
             u.nombre, u.codigo_usuario,
             c.numero_cuota, m.plan, p.cuota_id
      FROM pagos p
      JOIN usuarios u ON p.usuario_id = u.id
      LEFT JOIN cuotas c ON p.cuota_id = c.id
      LEFT JOIN membresias m ON c.membresia_id = m.id
      ORDER BY p.created_at DESC LIMIT 200
    `);
    res.json(Array.isArray(result.rows) ? result.rows : []);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── CONFIRMAR PAGO ────────────────────────────────────────────
export const confirmarPago = async (req, res) => {
  const client = await pool.connect();
  try {
    const { pagoId } = req.params;
    const pagoRes = await client.query("SELECT * FROM pagos WHERE id = $1", [pagoId]);
    if (pagoRes.rows.length === 0) { client.release(); return res.status(404).json({ error: "Pago no encontrado" }); }
    const pago = pagoRes.rows[0];

    await client.query("BEGIN");
    await client.query("UPDATE pagos SET estado = 'confirmado' WHERE id = $1", [pagoId]);

    if (pago.cuota_id) {
      await client.query("UPDATE cuotas SET estado = 'pagado', fecha_pago = NOW() WHERE id = $1", [pago.cuota_id]);
      const check = await client.query(`
        SELECT membresia_id, COUNT(*) as total, SUM(CASE WHEN estado='pagado' THEN 1 ELSE 0 END) as pagadas
        FROM cuotas WHERE membresia_id = (SELECT membresia_id FROM cuotas WHERE id=$1 AND membresia_id IS NOT NULL)
        GROUP BY membresia_id`, [pago.cuota_id]
      );
      if (check.rows.length > 0 && check.rows[0].membresia_id) {
        const { total, pagadas, membresia_id } = check.rows[0];
        if (parseInt(pagadas) >= parseInt(total))
          await client.query("UPDATE membresias SET estado='activa' WHERE id=$1", [membresia_id]);
      }
    }

    await client.query("COMMIT");
    res.json({ mensaje: "Pago confirmado exitosamente" });
  } catch (err) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: err.message });
  } finally { client.release(); }
};

// ── RECHAZAR PAGO ─────────────────────────────────────────────
export const rechazarPago = async (req, res) => {
  try {
    const { pagoId } = req.params;
    const r = await pool.query("UPDATE pagos SET estado='rechazado' WHERE id=$1 RETURNING id", [pagoId]);
    if (r.rows.length === 0) return res.status(404).json({ error: "Pago no encontrado" });
    res.json({ mensaje: "Pago rechazado" });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── LISTAR USUARIOS ───────────────────────────────────────────
export const getUsuarios = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.id, u.nombre, u.codigo_usuario, u.ci, u.telefono, u.email, u.created_at,
             m.plan, m.estado as estado_membresia, m.precio_total, m.num_cuotas,
             l.codigo_lote, l.estado as estado_lote,
             (SELECT COUNT(*) FROM cuotas c WHERE c.membresia_id = m.id AND c.estado='pagado') as cuotas_mem_pagadas,
             (SELECT COUNT(*) FROM cuotas c2 WHERE c2.lote_id = l.id AND c2.estado='pagado') as cuotas_lote_pagadas,
             m.num_cuotas as cuotas_total
      FROM usuarios u
      LEFT JOIN membresias m ON m.usuario_id = u.id
      LEFT JOIN lotes l ON l.usuario_id = u.id
      ORDER BY u.created_at DESC
    `);
    res.json(Array.isArray(result.rows) ? result.rows : []);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── EDITAR USUARIO ────────────────────────────────────────────
export const editarUsuario = async (req, res) => {
  try {
    const { usuarioId } = req.params;
    const { nombre, telefono, email, ci } = req.body;
    const result = await pool.query(
      `UPDATE usuarios SET nombre=COALESCE($1,nombre), telefono=COALESCE($2,telefono),
       email=COALESCE($3,email), ci=COALESCE($4,ci) WHERE id=$5 RETURNING *`,
      [nombre, telefono, email, ci, usuarioId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Usuario no encontrado" });
    res.json({ mensaje: "Usuario actualizado", usuario: result.rows[0] });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── ELIMINAR USUARIO ──────────────────────────────────────────
export const eliminarUsuario = async (req, res) => {
  const client = await pool.connect();
  try {
    const { usuarioId } = req.params;
    await client.query("BEGIN");
    // Liberar lote si tenía uno
    await client.query("UPDATE lotes SET estado='disponible', usuario_id=NULL, fecha_reserva=NULL WHERE usuario_id=$1", [usuarioId]);
    // Eliminar pagos, cuotas, membresías, beneficiarios, solicitudes y usuario
    await client.query("DELETE FROM pagos WHERE usuario_id=$1", [usuarioId]);
    await client.query("DELETE FROM solicitudes_cuotas WHERE usuario_id=$1", [usuarioId]);
    const mems = await client.query("SELECT id FROM membresias WHERE usuario_id=$1", [usuarioId]);
    for (const m of mems.rows) {
      await client.query("DELETE FROM beneficiarios WHERE membresia_id=$1", [m.id]);
      await client.query("DELETE FROM cuotas WHERE membresia_id=$1", [m.id]);
    }
    await client.query("DELETE FROM membresias WHERE usuario_id=$1", [usuarioId]);
    const lotes = await client.query("SELECT id FROM lotes WHERE usuario_id IS NULL");
    await client.query("DELETE FROM cuotas WHERE lote_id IN (SELECT id FROM lotes WHERE usuario_id IS NULL AND id IN (SELECT lote_id FROM cuotas WHERE lote_id IS NOT NULL))");
    await client.query("DELETE FROM usuarios WHERE id=$1", [usuarioId]);
    await client.query("COMMIT");
    res.json({ mensaje: "Usuario eliminado exitosamente" });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("❌ eliminarUsuario:", err.message);
    res.status(500).json({ error: err.message });
  } finally { client.release(); }
};
