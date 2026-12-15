import { pool } from "../database.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { generarCodigoUsuario } from "../utils/generarCodigoUsuario.js";
import dotenv from "dotenv";
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || "playa_canaveral_secret_2024";
const SALT = 10;

// ── REGISTRO ─────────────────────────────────────────────────
export const registrar = async (req, res) => {
  try {
    const { nombre, telefono, ci, fechaNacimiento, email, password } = req.body;
    if (!nombre || !telefono || !ci || !fechaNacimiento || !password)
      return res.status(400).json({ error: "Faltan campos obligatorios" });

    const existe = await pool.query("SELECT id FROM usuarios WHERE ci = $1 OR email = $2", [ci, email || ""]);
    if (existe.rows.length > 0)
      return res.status(409).json({ error: "Ya existe una cuenta con ese CI o email" });

    const codigoUsuario = generarCodigoUsuario(fechaNacimiento, ci);
    const hash = await bcrypt.hash(password, SALT);

    const result = await pool.query(
      `INSERT INTO usuarios (nombre, telefono, ci, fecha_nacimiento, email, codigo_usuario, password_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, nombre, codigo_usuario, email`,
      [nombre, telefono, ci, fechaNacimiento, email || null, codigoUsuario, hash]
    );
    const usuario = result.rows[0];
    const token = jwt.sign({ id: usuario.id, codigoUsuario: usuario.codigo_usuario }, JWT_SECRET, { expiresIn: "30d" });

    res.status(201).json({ token, codigoUsuario: usuario.codigo_usuario, nombre: usuario.nombre });
  } catch (err) {
    console.error("❌ registrar:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── LOGIN USUARIO ────────────────────────────────────────────
export const loginUsuario = async (req, res) => {
  try {
    const { codigoUsuario, password, ci } = req.body;
    // Aceptar login por código O por CI
    const campo = codigoUsuario ? "codigo_usuario" : "ci";
    const valor = codigoUsuario || ci;
    if (!valor || !password) return res.status(400).json({ error: "Faltan credenciales" });

    const result = await pool.query(`SELECT * FROM usuarios WHERE ${campo} = $1`, [valor.toUpperCase()]);
    if (result.rows.length === 0) return res.status(401).json({ error: "Credenciales incorrectas" });

    const usuario = result.rows[0];
    if (!usuario.password_hash)
      return res.status(401).json({ error: "Esta cuenta no tiene contraseña. Contacta al administrador." });

    const ok = await bcrypt.compare(password, usuario.password_hash);
    if (!ok) return res.status(401).json({ error: "Credenciales incorrectas" });

    const token = jwt.sign({ id: usuario.id, codigoUsuario: usuario.codigo_usuario }, JWT_SECRET, { expiresIn: "30d" });
    res.json({ token, codigoUsuario: usuario.codigo_usuario, nombre: usuario.nombre });
  } catch (err) {
    console.error("❌ loginUsuario:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── LOGIN ADMIN ──────────────────────────────────────────────
export const loginAdmin = async (req, res) => {
  try {
    const { usuario, password } = req.body;
    if (!usuario || !password) return res.status(400).json({ error: "Faltan credenciales" });

    const result = await pool.query("SELECT * FROM admins WHERE usuario = $1", [usuario]);
    if (result.rows.length === 0) return res.status(401).json({ error: "Credenciales incorrectas" });

    const admin = result.rows[0];
    const ok = await bcrypt.compare(password, admin.password);
    if (!ok) return res.status(401).json({ error: "Credenciales incorrectas" });

    const token = jwt.sign({ id: admin.id, usuario: admin.usuario, rol: "admin" }, JWT_SECRET, { expiresIn: "8h" });
    res.json({ token, nombre: admin.nombre, usuario: admin.usuario, rol: "admin" });
  } catch (err) {
    console.error("❌ loginAdmin:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── VERIFICAR TOKEN ──────────────────────────────────────────
export const verificarToken = (req, res) => {
  res.json({ valido: true, usuario: req.usuario || req.admin });
};
