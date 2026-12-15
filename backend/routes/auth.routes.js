import express from "express";
import { registrar, loginUsuario, loginAdmin, verificarToken } from "../controllers/auth.controller.js";
import { authUsuario, authAdmin } from "../middleware/auth.middleware.js";

const router = express.Router();
router.post("/registro",      registrar);
router.post("/login",         loginUsuario);
router.post("/admin/login",   loginAdmin);
router.get("/verificar",      authUsuario, verificarToken);
router.get("/admin/verificar", authAdmin, verificarToken);
export default router;
