-- ════════════════════════════════════════════════
-- PLAYA CAÑAVERAL — Schema PostgreSQL
-- ════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS usuarios (
  id               SERIAL PRIMARY KEY,
  codigo_usuario   VARCHAR(8) UNIQUE NOT NULL,  -- DDMMAA + 4 dígitos CI
  nombre           VARCHAR(150) NOT NULL,
  telefono         VARCHAR(20)  NOT NULL,
  ci               VARCHAR(20)  UNIQUE NOT NULL,
  fecha_nacimiento DATE         NOT NULL,
  email            VARCHAR(150),
  created_at       TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membresias (
  id           SERIAL PRIMARY KEY,
  usuario_id   INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
  plan         VARCHAR(50) NOT NULL,          -- 'Membresía Básica' | 'Familiar' | 'Premium'
  precio_total NUMERIC(10,2) NOT NULL,
  num_cuotas   INTEGER DEFAULT 1,
  monto_cuota  NUMERIC(10,2),
  estado       VARCHAR(20) DEFAULT 'pendiente', -- pendiente | activa | completada
  created_at   TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cuotas (
  id               SERIAL PRIMARY KEY,
  membresia_id     INTEGER REFERENCES membresias(id) ON DELETE CASCADE,
  numero_cuota     INTEGER NOT NULL,
  monto            NUMERIC(10,2) NOT NULL,
  fecha_vencimiento DATE,
  fecha_pago       DATE,
  estado           VARCHAR(20) DEFAULT 'pendiente' -- pendiente | pagado
);

CREATE TABLE IF NOT EXISTS beneficiarios (
  id               SERIAL PRIMARY KEY,
  membresia_id     INTEGER REFERENCES membresias(id) ON DELETE CASCADE,
  nombre           VARCHAR(150) NOT NULL,
  ci               VARCHAR(20)  NOT NULL,
  fecha_nacimiento DATE         NOT NULL,
  codigo_usuario   VARCHAR(8)   NOT NULL,
  carnet_url       TEXT,                         -- URL del PDF del carnet (futuro)
  created_at       TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lotes (
  id           SERIAL PRIMARY KEY,
  codigo_lote  VARCHAR(10) UNIQUE NOT NULL,   -- ej: A-01
  manzana      VARCHAR(5) NOT NULL,
  superficie   NUMERIC(8,2) DEFAULT 250,
  precio       NUMERIC(10,2) DEFAULT 12500,
  estado       VARCHAR(20) DEFAULT 'disponible', -- disponible | reservado | vendido
  usuario_id   INTEGER REFERENCES usuarios(id),
  fecha_reserva TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pagos (
  id            SERIAL PRIMARY KEY,
  usuario_id    INTEGER REFERENCES usuarios(id),
  tipo          VARCHAR(20) NOT NULL,           -- 'lote' | 'membresia'
  referencia_id INTEGER NOT NULL,               -- id del lote o membresía
  monto         NUMERIC(10,2) NOT NULL,
  metodo        VARCHAR(30) DEFAULT 'QR',       -- QR | transferencia | efectivo
  estado        VARCHAR(20) DEFAULT 'pendiente',-- pendiente | confirmado | rechazado
  comprobante_url TEXT,                         -- foto del comprobante (futuro)
  referencia_qr TEXT,
  created_at    TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS carnets (
  id               SERIAL PRIMARY KEY,
  beneficiario_id  INTEGER REFERENCES beneficiarios(id),
  url_pdf          TEXT,
  created_at       TIMESTAMP DEFAULT NOW()
);
