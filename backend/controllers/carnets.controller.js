import { pool } from "../database.js";

export const comprarCarnet = async (req, res) => {
  try {
    const { beneficiarioId } = req.body;

    await pool.query(
      `INSERT INTO carnets(beneficiario_id)
      VALUES($1)`,
      [beneficiarioId]
    );

    res.json({
      mensaje: "Carnet comprado"
    });

  } catch (error) {
    res.status(500).json({
      error: "Error comprando carnet"
    });
  }
};