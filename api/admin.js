import { json, safe, env, redis, getOrder, saveOrder, same } from "../lib/server.js";
async function denied(req) {
  const key = "fail:" + (req.headers.get("x-forwarded-for") || "local").split(",")[0];
  if (Number(await redis("GET", key)) >= 10) return json({ error: "Too many attempts. Wait 15 minutes." }, 429);
  if (same(req.headers.get("x-admin-password") || "", env("ADMIN_PASSWORD"))) return null;
  await redis("INCR", key); await redis("EXPIRE", key, 900);
  return json({ error: "Wrong password." }, 401);
}
async function sendSms(order, status) {
  const what = status === "ready" ? (order.fulfilment === "delivery" ? "is ready and will be sent out soon" : "is ready for pickup") : "is out for delivery";
  try {
    const r = await fetch("https://sms.arkesel.com/api/v2/sms/send", { method: "POST",
      headers: { "api-key": env("ARKESEL_API_KEY"), "content-type": "application/json" },
      body: JSON.stringify({ sender: env("SMS_SENDER_ID"), recipients: [order.phone],
        message: `Sally's Patisserie: Hi ${order.name}, your order ${order.ref.slice(0, 9)} ${what}. Questions? 0243049866` }) });
    const d = await r.json();
    return r.ok && d.status === "success" ? "sent" : "failed";
  } catch (e) { console.error(e); return "failed"; }
}
export const GET = safe(async req => {
  const no = await denied(req); if (no) return no;
  const refs = await redis("ZREVRANGE", "orders", 0, 199);
  const ids = await redis("ZREVRANGE", "enquiries", 0, 99);
  const enquiries = await Promise.all(ids.map(async id => JSON.parse(await redis("GET", "enquiry:" + id))));
  return json({ orders: (await Promise.all(refs.map(getOrder))).filter(Boolean), enquiries: enquiries.filter(Boolean) });
});
export const POST = safe(async req => {
  const no = await denied(req); if (no) return no;
  const { ref, status } = await req.json();
  const o = await getOrder(ref);
  if (!o || o.status === "pending") return json({ error: "Paid order not found." }, 404);
  if (!["preparing", "ready", "out_for_delivery", "completed"].includes(status) || (status === "out_for_delivery" && o.fulfilment !== "delivery"))
    return json({ error: "That status does not apply to this order." }, 400);
  o.status = status;
  let message = "Status updated.";
  if ((status === "ready" || status === "out_for_delivery") && o.sms[status] !== "sent") {
    if (!(await redis("SET", `lock:${ref}:${status}`, 1, "NX", "EX", 30))) return json({ error: "An SMS is already being sent. Wait a moment." }, 409);
    o.sms[status] = await sendSms(o, status);
    message = o.sms[status] === "sent" ? "Status updated and SMS accepted by Arkesel." : "Status updated, but the SMS FAILED. Wait 30 seconds and press again to retry, or contact the customer.";
  }
  await saveOrder(o);
  return json({ message });
});
