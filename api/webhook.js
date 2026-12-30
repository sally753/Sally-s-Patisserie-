import crypto from "node:crypto";
import { json, safe, env, confirm, same } from "../lib/server.js";
export const POST = safe(async req => {
  const raw = await req.text();
  const sig = crypto.createHmac("sha512", env("PAYSTACK_SECRET_KEY")).update(raw).digest("hex");
  if (!same(sig, req.headers.get("x-paystack-signature") || "")) return json({ error: "Bad signature" }, 401);
  const e = JSON.parse(raw);
  if (e.event === "charge.success") await confirm(e.data.reference);
  return json({ ok: true });
});
