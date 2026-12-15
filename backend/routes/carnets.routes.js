import express from "express";
import { comprarCarnet } from "../controllers/carnets.controller.js";

const router = express.Router();

router.post("/comprar", comprarCarnet);

export default router;