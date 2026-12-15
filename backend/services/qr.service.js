export const generarQR = async (monto) => {
  return {
    monto,
    qr: "QR_BANCO_GENERADO",
    mensaje: "Escanea para pagar"
  };
};