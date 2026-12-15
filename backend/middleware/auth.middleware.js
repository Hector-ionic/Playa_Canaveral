import jwt from "jsonwebtoken";
import dotenv from "dotenv";
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || "playa_canaveral_secret_2024";

export const authUsuario = (req, res, next) => {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) return res.status(401).json({ error: "No autorizado" });
  try {
    req.usuario = jwt.verify(h.split(" ")[1], JWT_SECRET);
    next();
  } catch { res.status(401).json({ error: "Token inválido o expirado" }); }
};

export const authAdmin = (req, res, next) => {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) return res.status(401).json({ error: "No autorizado" });
  try {
    const payload = jwt.verify(h.split(" ")[1], JWT_SECRET);
    if (payload.rol !== "admin") return res.status(403).json({ error: "Acceso solo para administradores" });
    req.admin = payload;
    next();
  } catch { res.status(401).json({ error: "Token inválido o expirado" }); }
};
