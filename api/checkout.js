import crypto from "node:crypto";
import { CATALOG } from "../lib/catalog.js";
import { json, safe, env, paystack, saveOrder, ghanaPhone } from "../lib/server.js";
export const POST = safe(async req => {
  const b = await req.json().catch(() => null);
  if (!b) return json({ error: "Invalid request." }, 400);
  const text = (v, n = 200) => String(v ?? "").trim().slice(0, n);
  const name = text(b.name, 80), email = text(b.email), address = text(b.address), date = text(b.date, 10), phone = ghanaPhone(b.phone);
  const fulfilment = b.fulfilment === "delivery" ? "delivery" : "pickup";
  if (name.length < 2) return json({ error: "Enter your name." }, 400);
  if (!phone) return json({ error: "Enter a Ghana mobile number, e.g. 024 000 0000." }, 400);
  if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || date < new Date().toISOString().slice(0, 10)) return json({ error: "Choose today or a later date." }, 400);
  if (fulfilment === "delivery" && address.length < 5) return json({ error: "Enter your delivery address." }, 400);
  // Prices always come from the server catalogue, never from the browser.
  const products = CATALOG.flatMap(c => c.items), lines = [];
  for (const [item, qty] of Object.entries(b.items || {})) {
    const p = products.find(x => x.name === item);
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > 500) return json({ error: "Check the items and quantities in your basket." }, 400);
    if (!(p.price > 0)) return json({ error: `${p.name} has no online price yet. Order it on WhatsApp.` }, 400);
    lines.push({ name: p.pack ? `${p.name} (pack of ${p.pack})` : p.name, qty, unit: Math.round(p.price * 100) });
  }
  if (!lines.length) return json({ error: "Your basket is empty." }, 400);
  const amount = lines.reduce((s, l) => s + l.unit * l.qty, 0);
  const ref = "SP-" + crypto.randomBytes(12).toString("hex");
  const site = env("SITE_URL").replace(/\/$/, "");
  await saveOrder({ ref, name, phone, email, fulfilment, address, date, notes: text(b.notes, 500), lines, amount, status: "pending", sms: {}, created: Date.now() });
  const t = await paystack("/transaction/initialize", { email, amount, currency: "GHS", reference: ref, callback_url: site + "/order.html" });
  return json({ url: t.authorization_url });
});
