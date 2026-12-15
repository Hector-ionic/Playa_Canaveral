import express from "express";
import { subirComprobanteQR, iniciarPagoMP, webhookMercadoPago, verificarPagoMP } from "../controllers/pagos.controller.js";

const router = express.Router();
router.post("/qr/subir",       subirComprobanteQR);
router.post("/mp/iniciar",     iniciarPagoMP);
router.post("/mp/webhook",     webhookMercadoPago);
router.get("/mp/verificar",    verificarPagoMP);
export default router;
