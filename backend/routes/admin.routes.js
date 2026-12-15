import express from "express";
import { getDashboard, getPagosPendientes, getTodosPagos, confirmarPago, rechazarPago, getUsuarios, editarUsuario, eliminarUsuario } from "../controllers/admin.controller.js";
import { authAdmin } from "../middleware/auth.middleware.js";

const router = express.Router();
router.get("/dashboard",                   authAdmin, getDashboard);
router.get("/pagos/pendientes",            authAdmin, getPagosPendientes);
router.get("/pagos",                       authAdmin, getTodosPagos);
router.post("/pagos/:pagoId/confirmar",    authAdmin, confirmarPago);
router.post("/pagos/:pagoId/rechazar",     authAdmin, rechazarPago);
router.get("/usuarios",                    authAdmin, getUsuarios);
router.put("/usuarios/:usuarioId",         authAdmin, editarUsuario);
router.delete("/usuarios/:usuarioId",      authAdmin, eliminarUsuario);
export default router;
