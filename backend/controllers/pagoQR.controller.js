export const confirmarPagoQR = async (req, res) => {
  try {
    console.log("Pago QR confirmado");

    res.json({
      mensaje: "Pago confirmado manualmente"
    });

  } catch (error) {
    res.status(500).json({ error: "Error confirmando pago" });
  }
};