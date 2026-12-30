import test from "node:test";
import assert from "node:assert";
import crypto from "node:crypto";
import { db, sms, txn } from "./mock.js";
import { CATALOG } from "../lib/catalog.js";
import { POST as checkout } from "../api/checkout.js";
import { GET as verify } from "../api/verify.js";
import { POST as webhook } from "../api/webhook.js";
import { POST as update, GET as list } from "../api/admin.js";
const post = (body, headers = {}) => new Request("http://x/api", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
const admin = { "x-admin-password": "pw" };
const pie = CATALOG.flatMap(c => c.items).find(p => p.name === "Meat pies");
const order = { name: "Ama", phone: "024 000 0000", email: "a@b.com", date: "2099-01-01", fulfilment: "delivery", address: "Adum, Kumasi", items: { "Meat pies": 2 } };
const start = async () => new URL((await (await checkout(post(order))).json()).url, "http://x").searchParams.get("reference");

test("unpriced items cannot be paid for", async () => { pie.price = null; assert.equal((await checkout(post(order))).status, 400); });

test("checkout, verify, admin update and SMS", async () => {
  pie.price = 12.5;
  const ref = await start();
  assert.equal(txn[ref].amount, 2500);
  assert.equal((await update(post({ ref, status: "ready" }, admin))).status, 404);
  assert.equal((await (await verify(new Request("http://x/api?reference=" + ref))).json()).paid, true);
  for (const status of ["ready", "ready", "out_for_delivery"]) await update(post({ ref, status }, admin));
  assert.equal(sms.length, 2);
  assert.deepEqual(sms[0].recipients, ["233240000000"]);
  assert.equal((await (await list(new Request("http://x", { headers: admin }))).json()).orders.length, 1);
});

test("wrong amount is not accepted", async () => {
  pie.price = 12.5;
  const ref = await start(); txn[ref].amount = 100;
  assert.equal((await (await verify(new Request("http://x/api?reference=" + ref))).json()).paid, false);
});

test("webhook checks signature; admin checks password", async () => {
  const ref = await start(), raw = JSON.stringify({ event: "charge.success", data: { reference: ref } });
  assert.equal((await webhook(post(raw, { "x-paystack-signature": "bad" }))).status, 401);
  const sig = crypto.createHmac("sha512", "test-secret").update(raw).digest("hex");
  assert.equal((await webhook(post(raw, { "x-paystack-signature": sig }))).status, 200);
  assert.equal(JSON.parse(db.get("order:" + ref)).status, "paid");
  assert.equal((await list(new Request("http://x", { headers: { "x-admin-password": "no" } }))).status, 401);
});
