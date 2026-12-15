import { pool } from "../database.js";

export const obtenerUsuarios = async (req, res) => {
  try {
    const data = await pool.query(
      "SELECT id, codigo_usuario, nombre, telefono, ci, email, created_at FROM usuarios ORDER BY created_at DESC"
    );
    res.json(data.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const buscarPorCodigo = async (req, res) => {
  try {
    const { codigo } = req.params;
    const result = await pool.query(
      "SELECT id, codigo_usuario, nombre, telefono, ci, email FROM usuarios WHERE codigo_usuario = $1",
      [codigo.toUpperCase()]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
