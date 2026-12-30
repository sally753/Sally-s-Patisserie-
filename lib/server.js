import crypto from "node:crypto";
export const json = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });
export function env(name, alt) {
  const v = process.env[name] || (alt && process.env[alt]);
  if (!v) throw new Error("Missing environment variable " + name);
  return v;
}
export async function redis(...cmd) {
  const r = await fetch(env("UPSTASH_REDIS_REST_URL", "KV_REST_API_URL"), {
    method: "POST", headers: { authorization: "Bearer " + env("UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN") }, body: JSON.stringify(cmd) });
  const d = await r.json();
  if (!r.ok || d.error) throw new Error("Database error");
  return d.result;
}
export const getOrder = async ref => JSON.parse((await redis("GET", "order:" + ref)) || "null");
export const saveOrder = o => redis("SET", "order:" + o.ref, JSON.stringify(o));
export async function paystack(path, body) {
  const r = await fetch("https://api.paystack.co" + path, { method: body ? "POST" : "GET",
    headers: { authorization: "Bearer " + env("PAYSTACK_SECRET_KEY"), "content-type": "application/json" }, body: body && JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok || !d.status) throw new Error("Paystack: " + d.message);
  return d.data;
}
// Marks an order paid only when Paystack's own record matches it.
export async function confirm(ref) {
  const order = await getOrder(ref);
  if (!order) return null;
  if (order.status === "pending") {
    const t = await paystack("/transaction/verify/" + encodeURIComponent(ref));
    if (t.status !== "success" || t.amount !== order.amount || t.currency !== "GHS") return order;
    order.status = "paid";
    await saveOrder(order);
  }
  await redis("ZADD", "orders", order.created, ref);
  return order;
}
export function ghanaPhone(p) {
  const d = String(p).replace(/[\s()+-]/g, "");
  if (/^0\d{9}$/.test(d)) return "233" + d.slice(1);
  return /^233\d{9}$/.test(d) ? d : null;
}
export function same(a, b) {
  const h = s => crypto.createHash("sha256").update(String(s)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
}
export const safe = fn => async req => {
  try { return await fn(req); }
  catch (e) { console.error(e); return json({ error: "Something went wrong on our side. Please try again or contact us on WhatsApp." }, 500); }
};
