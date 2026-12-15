import express from "express";
import { recibirPagoMercadoPago } from "../controllers/mercadoPago.controller.js";

const router = express.Router();

router.post("/mercadopago", recibirPagoMercadoPago);

export default router;