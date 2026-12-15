# 🔧 Thunder Client — Guía de pruebas

## 1. POST /api/compras/membresia — Crear compra
URL: http://localhost:4000/api/compras/membresia
Method: POST
Headers: Content-Type: application/json

### Body mínimo (plan básica, sin beneficiarios):
{
  "nombre": "Juan Pérez",
  "telefono": "71234567",
  "ci": "12345678",
  "fechaNacimiento": "1990-05-23",
  "email": "juan@gmail.com",
  "plan": "Membresía Básica",
  "cuotas": 6,
  "beneficiarios": []
}

### Body plan familiar (5 beneficiarios):
{
  "nombre": "María García",
  "telefono": "76543210",
  "ci": "87654321",
  "fechaNacimiento": "1985-12-01",
  "email": "maria@gmail.com",
  "plan": "Membresía Familiar",
  "cuotas": 12,
  "beneficiarios": [
    { "nombre": "Pedro García",  "ci": "11111111", "fechaNacimiento": "2010-03-15" },
    { "nombre": "Ana García",    "ci": "22222222", "fechaNacimiento": "2012-07-20" },
    { "nombre": "Luis García",   "ci": "33333333", "fechaNacimiento": "1960-01-10" },
    { "nombre": "Rosa García",   "ci": "44444444", "fechaNacimiento": "1962-09-05" }
  ]
}

### Valores válidos para "plan":
- "Membresía Básica"   → $500, máx 2 beneficiarios
- "Membresía Familiar" → $800, máx 5 beneficiarios
- "Membresía Premium"  → $1200, máx 8 beneficiarios

### Respuesta esperada (201):
{
  "mensaje": "Compra registrada exitosamente",
  "titular": {
    "nombre": "Juan Pérez",
    "codigoUsuario": "230590xxxx",  ← DDMMAA + últimos 4 CI
    "plan": "Membresía Básica",
    "precioTotal": 500,
    "numCuotas": 6,
    "montoCuota": 84
  },
  "beneficiarios": [...],
  "instruccionesPago": { ... }
}

## 2. GET /api/compras/membresia/:codigo — Ver compra
URL: http://localhost:4000/api/compras/membresia/23059012345678
Method: GET

## 3. GET /api/usuarios — Listar todos
URL: http://localhost:4000/api/usuarios
Method: GET

## 4. GET /api/usuarios/:codigo — Buscar por código
URL: http://localhost:4000/api/usuarios/230590xxxx
Method: GET
