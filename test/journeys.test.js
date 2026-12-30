import test from "node:test";
import assert from "node:assert";
import crypto from "node:crypto";
import { db, sms, txn } from "./mock.js";
import { CATALOG } from "../lib/catalog.js";
import { POST as checkout } from "../api/checkout.js";
import { GET as verify } from "../api/verify.js";
import { POST as webhook } from "../api/webhook.js";
import { POST as enquire } from "../api/enquiry.js";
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

test("catalogue prices and pack checkout", async () => {
  const want = { "Cakes": 300, "Meat pies": 10, "Fish pies": 10, "Muffins": 80, "Cupcakes": 150, "Cake loaf": 50, "Velvet cake": 60, "Rock buns": 10, "Sausage rolls": 10, "Egg rolls": 7, "Cake parfait": 70, "Chips": 20, "Chinchin": 15, "Shortbread": 5, "Spring rolls": 6, "Samosa": 5, "Coconut bread": 50, "Banana bread": 50, "Puff puff": 6, "Kilishi / Beef jerky": 30, "Beef kebabs": 20, "Party chips": 20, "Croissants": 20, "Doughnuts": 10, "Milky doughnuts": 35, "Sugar cookies": 10, "Chocolate swiss roll": 80, "Marble cake": 80, "Mille-feuille": 50, "Cinnamon rolls": 60 };
  pie.price = 10;
  const all = CATALOG.flatMap(c => c.items);
  for (const [n, v] of Object.entries(want)) assert.equal(all.find(p => p.name === n)?.price, v, n);
  const res = await checkout(post({ ...order, items: { Muffins: 2, Cupcakes: 1, "Egg rolls": 3 } }));
  const ref = new URL((await res.json()).url, "http://x").searchParams.get("reference");
  assert.equal(txn[ref].amount, 33100);
});

test("bulk enquiry is saved, alerts the business and takes no payment", async () => {
  const q = { name: "Ama Mensah", phone: "024 000 0000", date: "2099-01-01", lines: [{ name: "Muffins", qty: 60, pack: "boxes of 6" }, { name: "Waffles", qty: 20 }] };
  const payments = Object.keys(txn).length, texts = sms.length;
  assert.equal((await enquire(post(q))).status, 200);
  assert.equal((await enquire(post({ ...q, lines: [] }))).status, 400);
  assert.equal(Object.keys(txn).length, payments);
  assert.deepEqual(sms[texts].recipients, ["233243049866"]);
  const d = await (await list(new Request("http://x", { headers: admin }))).json();
  assert.equal(d.enquiries[0].lines.length, 2);
});
