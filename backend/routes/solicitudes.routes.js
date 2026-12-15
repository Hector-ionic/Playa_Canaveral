import express from "express";
import { crearSolicitud, miSolicitud, getSolicitudes, aprobarSolicitud, rechazarSolicitud } from "../controllers/solicitudes.controller.js";
import { authUsuario, authAdmin } from "../middleware/auth.middleware.js";

const router = express.Router();
// Usuario
router.post("/",      authUsuario, crearSolicitud);
router.get("/mia",    authUsuario, miSolicitud);
// Admin
router.get("/admin",                        authAdmin, getSolicitudes);
router.post("/admin/:solicitudId/aprobar",  authAdmin, aprobarSolicitud);
router.post("/admin/:solicitudId/rechazar", authAdmin, rechazarSolicitud);
export default router;
