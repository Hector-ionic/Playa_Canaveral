import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import { pool } from "./database.js";

import authRoutes        from "./routes/auth.routes.js";
import compraRoutes      from "./routes/compra.routes.js";
import usuariosRoutes    from "./routes/usuarios.routes.js";
import lotesRoutes       from "./routes/lotes.routes.js";
import pagosRoutes       from "./routes/pagos.routes.js";
import adminRoutes       from "./routes/admin.routes.js";
import solicitudesRoutes from "./routes/solicitudes.routes.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

pool.query("SELECT NOW()").then(() => console.log("✅ PostgreSQL conectado →", process.env.DB_NAME))
  .catch(err => console.error("❌ Error DB:", err.message));

app.use("/api/auth",        authRoutes);
app.use("/api/compras",     compraRoutes);
app.use("/api/usuarios",    usuariosRoutes);
app.use("/api/lotes",       lotesRoutes);
app.use("/api/pagos",       pagosRoutes);
app.use("/api/admin",       adminRoutes);
app.use("/api/solicitudes", solicitudesRoutes);

app.get("/", (req, res) => res.json({ mensaje: "API Playa Cañaveral ✅" }));
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`🚀 Puerto ${PORT}`));
