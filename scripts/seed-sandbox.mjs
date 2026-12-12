// Sandbox test data for settlement: four groups of 5–10 people (your two examples, a debt loop
// with a partial payment, a copy of a real 7-person trip, and a 10-person group with 80 bills).
// Run from the project folder:  MONGODB_DB=tab_dev node scripts/seed-sandbox.mjs
// Refuses to run against production ("tab").
import { MongoClient, ObjectId } from "mongodb";
import fs from "node:fs";
import { randomUUID, randomBytes } from "node:crypto";
const env = Object.fromEntries(fs.readFileSync(".env.local","utf8").split("\n").filter(l=>l.includes("=")).map(l=>{const i=l.indexOf("=");return [l.slice(0,i).trim(), l.slice(i+1).trim().replace(/^["']|["']$/g,"")]}));
const DB = process.env.MONGODB_DB ?? "tab_dev";
if (DB === "tab") throw new Error("Refusing to seed the production database");
let c; for (let i=0;i<5;i++){ try { c = await new MongoClient(env.MONGODB_URI).connect(); break; } catch(e){ await new Promise(r=>setTimeout(r,1500)); } }
const db = c.db(DB);
const colors = ["#2c46d6","#8A4B2E","#1f8a5b","#b4479a","#c2581b","#4a5bd4","#0f7c8c","#7a4fd6","#b03a48","#5a7d1a"];
const names = ["Omkar Pawar","Vinay Rao","Rohit Kulkarni","Aryan Mehta","Kalpesh Patil","Shubham Joshi","Xavier D'Souza","Neha Iyer","Priya Nair","Kabir Shah"];
// "Me" is the first sandbox user (or a new one); the rest are created once and reused.
let me = await db.collection("users").findOne({ email: "sb.omkar@example.com" }) ?? await db.collection("users").findOne({ _id: new ObjectId("6b1a675686eaa64d236c51e5") });
if (!me) { me = { _id: new ObjectId(), name: names[0], color: colors[0], loginKey: randomBytes(16).toString("hex"), sessionVersion: 0, createdAt: new Date(), email: "sb.omkar@example.com" }; await db.collection("users").insertOne(me); }
const users = [me];
for (const [i, n] of names.slice(1).entries()) {
  let u = await db.collection("users").findOne({ name: n, email: `sb.${n.split(" ")[0].toLowerCase()}@example.com` });
  if (!u) { u = { _id: new ObjectId(), name: n, color: colors[i + 1], loginKey: randomBytes(16).toString("hex"), sessionVersion: 0, createdAt: new Date(), email: `sb.${n.split(" ")[0].toLowerCase()}@example.com` }; await db.collection("users").insertOne(u); }
  users.push(u);
}
const mid = () => randomBytes(8).toString("base64url").slice(0, 11);
async function group(name, people) {
  const members = people.map((u) => ({ id: mid(), userId: u._id, name: u.name, color: u.color, joinedAt: new Date() }));
  const g = { _id: new ObjectId(), name, inviteToken: randomBytes(16).toString("hex"), createdBy: me._id, createdAt: new Date(), members };
  await db.collection("groups").insertOne(g);
  const M = Object.fromEntries(members.map((m) => [m.name.split(" ")[0].toLowerCase(), m.id]));
  return { g, M, ids: members.map((m) => m.id) };
}
let day = 0;
const equal = (amount, who) => { const base = Math.floor(amount / who.length); let r = amount - base * who.length; return who.map((m) => ({ memberId: m, amount: base + (r-- > 0 ? 1 : 0) })); };
async function bill(g, desc, paidBy, amount, who, exact) {
  const splits = exact ? who.map((m, i) => ({ memberId: m, amount: exact[i] })) : equal(amount, who);
  await db.collection("expenses").insertOne({ _id: new ObjectId(), groupId: g._id, clientId: randomUUID(), description: desc, amount, paidBy, category: "other", splitMode: exact ? "exact" : "equal", splits, date: `2026-12-${String(1 + (day++ % 11)).padStart(2, "0")}`, createdBy: paidBy, createdAt: new Date(Date.now() + day * 1000), version: 1 });
}
async function payment(g, from, to, amount) {
  await db.collection("settlements").insertOne({ _id: new ObjectId(), groupId: g._id, clientId: randomUUID(), from, to, amount, method: "upi", date: "2026-12-11", createdBy: from, createdAt: new Date() });
}
const out = {};

// A. Your two examples: I pay ₹5,000 for 5; Vinay pays ₹10,000 for 5.
{ const { g, M, ids } = await group("SB · Examples", users.slice(0, 5));
  await bill(g, "Group dinner", M.omkar, 500000, ids);
  await bill(g, "Homestay", M.vinay, 1000000, ids);
  out.examples = g._id.toHexString(); }

// B. Loop: Omkar owes Vinay 300, Vinay owes Rohit 100, Rohit owes Omkar 200, plus a partial payment and a chain.
{ const { g, M } = await group("SB · Loop", users.slice(0, 6));
  await bill(g, "Cab", M.vinay, 60000, [M.omkar, M.vinay]);
  await bill(g, "Snacks", M.rohit, 20000, [M.vinay, M.rohit]);
  await bill(g, "Tickets", M.omkar, 40000, [M.rohit, M.omkar]);
  await bill(g, "Petrol", M.aryan, 90000, [M.kalpesh, M.aryan, M.shubham]);
  await payment(g, M.kalpesh, M.aryan, 10000);
  out.loop = g._id.toHexString(); }

// C. Rohit's real trip, same amounts, 7 people.
{ const { g, M, ids } = await group("SB · Uttarakhand replica", users.slice(0, 7));
  const [o, r, s, v, a, k, x] = [M.omkar, M.rohit, M.shubham, M.vinay, M.aryan, M.kalpesh, M.xavier];
  await bill(g, "Dmart", r, 315000, ids);
  await bill(g, "Medicine", o, 76000, ids);
  await bill(g, "Nag Tiba Trek Advance", x, 315000, ids);
  await bill(g, "Shoe bags", a, 25200, [o, r, a, k, x]);
  await bill(g, "Kanjur to bandra", r, 29800, [r, o, k]);
  await bill(g, "Uttarkashi Highlight Stay", v, 50000, ids);
  await bill(g, "Harshil Shambhala Stay", v, 50000, ids);
  await bill(g, "Fleece Gloves Warmer Decath", v, 109200, ids);
  await bill(g, "Water Bottle + Dark Fantasy Biscuit", k, 27000, ids);
  out.replica = g._id.toHexString(); }

// D. Big group: 10 people, 80 bills (equal and uneven), 12 partial payments.
{ const { g, ids } = await group("SB · Big trip (10)", users);
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let i = 0; i < 80; i++) {
    const who = ids.filter(() => rnd() < 0.6); if (who.length < 2) who.push(ids[0], ids[1]);
    const uniq = [...new Set(who)];
    const amount = 10000 + Math.floor(rnd() * 900000);
    const payer = ids[Math.floor(rnd() * ids.length)];
    if (rnd() < 0.3) { const parts = uniq.map(() => 1 + Math.floor(rnd() * 5)); const t = parts.reduce((a, b) => a + b); const ex = parts.map((p) => Math.floor((p / t) * amount)); ex[0] += amount - ex.reduce((a, b) => a + b); await bill(g, `Bill ${i + 1} (uneven)`, payer, amount, uniq, ex); }
    else await bill(g, `Bill ${i + 1}`, payer, amount, uniq);
  }
  for (let i = 0; i < 12; i++) { const a = ids[Math.floor(rnd() * 10)], b = ids[Math.floor(rnd() * 10)]; if (a !== b) await payment(g, a, b, 5000 + Math.floor(rnd() * 20000)); }
  out.big = g._id.toHexString(); }

out.users = Object.fromEntries(users.map((u) => [u.name.split(" ")[0], u._id.toHexString()]));
console.log(JSON.stringify(out, null, 1));
await c.close();
