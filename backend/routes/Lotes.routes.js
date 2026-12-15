import express from "express";
import { pool } from "../database.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT codigo_lote as id, manzana as zona, superficie, precio, estado FROM lotes ORDER BY codigo_lote"
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
