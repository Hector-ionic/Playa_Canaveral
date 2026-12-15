export function generarCodigoUsuario(fechaNacimiento, ci) {
  // Parsear sin problema de zona horaria: "1990-05-23" → partes directas
  const partes = String(fechaNacimiento).split("-");
  const anio = partes[0].slice(-2); // últimos 2 dígitos del año
  const mes  = partes[1].padStart(2, "0");
  const dia  = partes[2].padStart(2, "0");

  const ultimosCI = String(ci).replace(/\D/g, "").slice(-4); // solo dígitos, últimos 4

  return `${dia}${mes}${anio}${ultimosCI}`; // 8 caracteres: DDMMAA + 4CI
}
