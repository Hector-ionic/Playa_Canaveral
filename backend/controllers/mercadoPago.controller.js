import { pool } from "../database.js";

export const recibirPagoMercadoPago = async (req, res) => {
  try {
    console.log("Webhook MercadoPago:", req.body);

    res.sendStatus(200);

  } catch (error) {
    console.log(error);
    res.sendStatus(500);
  }
};