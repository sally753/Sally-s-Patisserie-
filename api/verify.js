import { json, safe, confirm } from "../lib/server.js";
export const GET = safe(async req => {
  const ref = new URL(req.url).searchParams.get("reference") || "";
  const o = /^SP-[a-f0-9]{24}$/.test(ref) && await confirm(ref);
  if (!o) return json({ error: "Order not found." }, 404);
  return json({ paid: o.status !== "pending", total: (o.amount / 100).toFixed(2) });
});
