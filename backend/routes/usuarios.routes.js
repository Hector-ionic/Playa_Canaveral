import express from "express";
import { obtenerUsuarios, buscarPorCodigo } from "../controllers/usuarios.controller.js";

const router = express.Router();

router.get("/", obtenerUsuarios);
router.get("/:codigo", buscarPorCodigo);

export default router;
