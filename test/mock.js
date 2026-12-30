// Test doubles for Paystack, Upstash and Arkesel. Never used in production.
Object.assign(process.env, { PAYSTACK_SECRET_KEY: "test-secret", ADMIN_PASSWORD: "pw", ARKESEL_API_KEY: "k", SMS_SENDER_ID: "Sallys",
  UPSTASH_REDIS_REST_URL: "http://redis.test", UPSTASH_REDIS_REST_TOKEN: "t", SITE_URL: "http://localhost:3000" });
export const db = new Map(), sms = [], txn = {};
const zsets = {};
globalThis.fetch = async (url, o = {}) => {
  url = String(url); const b = o.body && JSON.parse(o.body);
  if (url.startsWith("http://redis.test")) {
    const [c, k, ...a] = b; let result = "OK";
    if (c === "GET") result = db.get(k) ?? null;
    if (c === "SET") { if (a.includes("NX") && db.has(k)) result = null; else db.set(k, String(a[0])); }
    if (c === "INCR") db.set(k, Number(db.get(k) || 0) + 1);
    if (c === "ZADD") (zsets[k] ??= new Map()).set(a[1], a[0]);
    if (c === "ZREVRANGE") result = [...(zsets[k] ?? [])].sort((x, y) => y[1] - x[1]).map(x => x[0]);
    return Response.json({ result });
  }
  if (url.endsWith("/transaction/initialize")) {
    txn[b.reference] = { status: "success", amount: b.amount, currency: b.currency };
    return Response.json({ status: true, data: { authorization_url: "/order.html?reference=" + b.reference } });
  }
  if (url.includes("/transaction/verify/")) return Response.json({ status: true, data: txn[url.split("/").pop()] });
  if (url.includes("arkesel")) { sms.push(b); return Response.json({ status: "success" }); }
  throw new Error("Unexpected request " + url);
};
