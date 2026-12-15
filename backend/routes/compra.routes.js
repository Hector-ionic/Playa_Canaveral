import express from "express";
import { crearCompra, obtenerCompra, reservarLote } from "../controllers/compra.controller.js";

const router = express.Router();

router.post("/membresia", crearCompra);
router.get("/membresia/:codigoUsuario", obtenerCompra);
router.post("/lote", reservarLote);

export default router;
