import mercadopago from "mercadopago";
import dotenv from "dotenv";

dotenv.config();

mercadopago.configure({
  access_token: process.env.MP_TOKEN
});

export const crearPagoMP = async (precio) => {
  const pago = await mercadopago.preferences.create({
    items: [
      {
        title: "Membresía Playa Cañaveral",
        quantity: 1,
        currency_id: "BOB",
        unit_price: precio
      }
    ]
  });

  return pago.body.init_point;
};