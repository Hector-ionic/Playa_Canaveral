import pkg from "pg";
import dotenv from "dotenv";
dotenv.config();

const { Pool } = pkg;

export const pool = new Pool({
  user:     process.env.DB_USER,
  password: String(process.env.DB_PASSWORD),
  host:     process.env.DB_HOST,
  port:     Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME,
});

// Verificar conexión al iniciar y mostrar error detallado
pool.connect((err, client, release) => {
  if (err) {
    console.error("❌ ERROR DE CONEXIÓN A POSTGRESQL:");
    console.error("   Mensaje:", err.message);
    console.error("   Código:", err.code);
    console.error("   Config:", {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
    });
  } else {
    console.log("✅ PostgreSQL conectado →", process.env.DB_NAME);
    release();
  }
});
