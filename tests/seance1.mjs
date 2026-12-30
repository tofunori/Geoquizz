// Activités de la séance 1 : invitation, arrondi des lieux, confidentialité, modération, équipes et mot de passe du prof.
// Uniquement avec une instance locale isolée de Wrangler (HOST_USER=prof, HOST_PIN=test, INVITE_CLASSE et INVITE_ATELIER).
import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
const base = process.env.BASE || "http://127.0.0.1:8787";
const pin = "prof:test";
const call = (activity, body, headers = {}) => fetch(`${base}/${activity}/api`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const ok = async (activity, body) => { const r = await call(activity, body), j = await r.json(); assert.equal(r.status, 200, `${activity} ${body.op} : ${j.error}`); return j; };
const refused = async (status, activity, body, headers) => { const r = await call(activity, body, headers), j = await r.json(); assert.equal(r.status, status, `${activity} ${body.op}`); return j.error; };
const student = () => randomBytes(16).toString("hex");

async function classMap() {
  const { invite, count } = await ok("classe", { op: "count", pin });
  assert.ok(invite);
  await ok("classe", { op: "open", pin });
  const a = { invite, key: student() }, b = { invite, key: student() };
  const answer = { op: "save", alias: "Équipière fictive", why: "Pour voir les volcans.", program: "Programme fictif", vocation: "Transmettre ma passion.", agree: true, groupV1: true,
    from: { name: "Trois-Rivières", x: -72.5477, y: 46.3432 }, to: { name: "Reykjavik", x: -21.9426, y: 64.1466 }, zones: { from: -5, to: 98 } };
  await refused(403, "classe", { ...answer, ...a, invite: "faux" });
  await refused(400, "classe", { ...answer, ...a, agree: false });
  for (const field of ["program", "vocation"]) assert.match(await refused(400, "classe", { ...answer, ...a, [field]: " " }), /recharge la page/);
  await refused(403, "classe", { op: "summary", ...b });
  await ok("classe", { ...answer, ...a });
  await ok("classe", { ...answer, ...b, alias: "Autre fictif" });
  assert.equal((await ok("classe", { op: "count", pin })).count, count + 2);

  const own = (await ok("classe", { op: "own", ...a })).record;
  assert.deepEqual([own.from.x, own.from.y, own.to.x, own.to.y], [-72.5, 46.3, -21.9, 64.1]);
  assert.deepEqual([own.program, own.vocation], ["Programme fictif", "Transmettre ma passion."]);
  const shared = JSON.stringify(await ok("classe", { op: "summary", ...a }));
  for (const secret of ["fictif", "fictive", "volcans", "Programme", "passion", "Trois-Rivières", "46.3"]) assert.ok(!shared.includes(secret), secret);
  await refused(403, "classe", { op: "read", ...a });

  const { rows } = await ok("classe", { op: "read", pin }), mine = rows.find(r => r.record.alias === "Autre fictif");
  assert.ok(!JSON.stringify(rows).includes(a.key));
  const visible = async () => (await ok("classe", { op: "summary", ...a })).count, before = await visible();
  await ok("classe", { op: "hide", pin, id: mine.id });
  assert.equal(await visible(), before - 1);
  await ok("classe", { op: "close", pin });
  await refused(409, "classe", { ...answer, invite, key: student() });
  for (const who of [a, b]) await ok("classe", { op: "withdraw", ...who });
  await ok("classe", { op: "open", pin });
  assert.equal((await ok("classe", { op: "count", pin })).count, count);
  console.log("Portrait de la classe : invitation, arrondi, totaux anonymes, modération, retrait OK");
}

async function gallery() {
  const { invite, revision } = await ok("atelier", { op: "read", pin });
  assert.ok(invite);
  await ok("atelier", { op: "clear", pin, revision });
  const a = { invite, key: student() }, b = { invite, key: student() }, rev = revision + 1;
  const card = { op: "save", team: 3, revision: rev, record: { id: "1234~567", year: 1890, title: "Carte fictive", author: "Autrice fictive", answers: ["un", "deux", "trois", "quatre", "cinq"] } };
  await refused(409, "atelier", { ...card, ...a });
  await ok("atelier", { op: "open", pin });
  await refused(403, "atelier", { ...card, ...a, invite: "faux" });
  await refused(400, "atelier", { ...card, ...a, record: { ...card.record, year: 1950 } });
  await ok("atelier", { ...card, ...a });
  await refused(409, "atelier", { ...card, ...b });
  const seen = await ok("atelier", { op: "status", ...b });
  assert.deepEqual([seen.taken, seen.mine], [[3], undefined]);
  await ok("atelier", { op: "release", pin, team: 3, revision: rev });
  await ok("atelier", { ...card, ...b });
  const read = await ok("atelier", { op: "read", pin });
  assert.equal(read.rows.length, 1);
  assert.ok(read.expires <= Date.now() + 48 * 3600000);
  await ok("atelier", { op: "clear", pin, revision: rev });
  console.log("Cartes historiques : ouverture, équipe réservée, date, libération, effacement OK");
}

async function password() {
  const net = () => ({ "cf-connecting-ip": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` }), room = net();
  const first = await call("classe", { op: "count", pin }, net()), cookie = first.headers.get("set-cookie")?.split(";")[0];
  assert.match(cookie || "", /^geoquizz_prof=/);
  for (let i = 0; i < 10; i++) await refused(403, i % 2 ? "classe" : "atelier", { op: i % 2 ? "count" : "read", pin: "prof:essai" + i }, room);
  for (const [activity, op] of [["classe", "count"], ["atelier", "read"]]) {
    assert.match(await refused(429, activity, { op, pin }, room), /Trop d’essais\. Prochain essai possible dans [1-5] minutes?\./);
    assert.equal((await call(activity, { op, pin }, { ...room, cookie })).status, 200);
  }
  console.log("Mot de passe : 10 essais au total pour les deux activités, appareil reconnu OK");
}

async function files() {
  const get = async path => { const r = await fetch(base + path); assert.equal(r.status, 200, path); return r; };
  const linked = new Set(["/classe/polices-licence"]);
  for (const page of ["/classe", "/atelier"]) for (const [, path] of (await (await get(page)).text()).matchAll(/(?:href|src)="(\/[^"]+)"/g)) linked.add(path);
  for (const sheet of ["/classe/app.css", "/atelier/theme.css"]) {
    assert.ok(linked.has(sheet), sheet);
    for (const [, path] of (await (await get(sheet)).text()).matchAll(/url\(["']?(\/[^"')]+)/g)) linked.add(path);
  }
  const fonts = [...linked].filter(path => path.endsWith(".woff2"));
  assert.equal(fonts.length, 3);
  for (const path of linked) { const r = await get(path); if (fonts.includes(path)) assert.equal(Buffer.from(await r.arrayBuffer()).toString("latin1", 0, 4), "wOF2", path); }
  console.log(`Pages : ${linked.size} fichiers liés présents, dont 3 polices OK`);
}

const parts = { files, classMap, gallery, password };
const results = await Promise.allSettled(Object.values(parts).map(f => f()));
results.forEach((r, i) => { if (r.status === "rejected") { console.error(Object.keys(parts)[i], r.reason.message); process.exitCode = 1; } });
process.exit();
