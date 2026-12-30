import crypto from "node:crypto";
import { CATALOG } from "../lib/catalog.js";
import { json, safe, env, redis } from "../lib/server.js";

// Bulk & Special Orders: saved for review in /admin.html. No prices, no payment.
const BUSINESS_PHONE = "233243049866";

async function alertBusiness(q) {
  try {
    const r = await fetch("https://sms.arkesel.com/api/v2/sms/send", { method: "POST",
      headers: { "api-key": env("ARKESEL_API_KEY"), "content-type": "application/json" },
      body: JSON.stringify({ sender: env("SMS_SENDER_ID"), recipients: [BUSINESS_PHONE],
        message: `New bulk enquiry ${q.ref} from ${q.name} (${q.phone}), needed ${q.date}. See your admin page.` }) });
    const d = await r.json();
    return r.ok && d.status === "success" ? "sent" : "failed";
  } catch (e) { console.error(e); return "failed"; }
}

export const POST = safe(async req => {
  const b = await req.json().catch(() => null);
  if (!b) return json({ error: "Invalid request." }, 400);
  const text = (v, n = 200) => String(v ?? "").trim().slice(0, n);
  const name = text(b.name, 80), phone = text(b.phone, 25), email = text(b.email), date = text(b.date, 10);
  if (name.length < 2) return json({ error: "Enter your full name." }, 400);
  if (!/^\+?\d{9,15}$/.test(phone.replace(/[\s()-]/g, ""))) return json({ error: "Enter a WhatsApp or phone number with 9 to 15 digits." }, 400);
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return json({ error: "Enter a valid email address, or leave it empty." }, 400);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || date < new Date().toISOString().slice(0, 10)) return json({ error: "Choose today or a later date." }, 400);
  const names = new Set(CATALOG.flatMap(c => c.items).map(p => p.name));
  const rows = Array.isArray(b.lines) ? b.lines : [];
  if (!rows.length || rows.length > 40 || !rows.every(l => l && names.has(l.name) && Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= 100000))
    return json({ error: "Choose a product and a whole-number quantity on every line." }, 400);
  const key = "enq:" + (req.headers.get("x-forwarded-for") || "local").split(",")[0];
  const count = Number(await redis("INCR", key));
  if (count === 1) await redis("EXPIRE", key, 3600);
  if (count > 5) return json({ error: "Too many enquiries. Please try again later or contact us on WhatsApp." }, 429);
  const q = { ref: "BK-" + crypto.randomBytes(4).toString("hex"), name, phone, email, date,
    fulfilment: b.fulfilment === "delivery" ? "delivery" : "collection",
    lines: rows.map(l => ({ name: l.name, qty: l.qty, pack: text(l.pack, 100) })),
    notes: text(b.notes, 1000), created: Date.now() };
  await redis("SET", "enquiry:" + q.ref, JSON.stringify(q));
  await redis("ZADD", "enquiries", q.created, q.ref);
  q.sms = await alertBusiness(q);
  await redis("SET", "enquiry:" + q.ref, JSON.stringify(q));
  return json({ ref: q.ref });
});
