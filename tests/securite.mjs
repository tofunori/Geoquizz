// Identité des équipes, limite des essais de mot de passe et chrono tenu par le serveur.
// Uniquement avec une instance locale isolée de Wrangler (HOST_USER=prof, HOST_PIN=test).
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
const base = process.env.BASE || "http://127.0.0.1:8787";
const pin = "prof:test";
const post = (url, body, headers = {}) => fetch(base + url, { method: "POST", headers, body: JSON.stringify(body) });
const wait = ms => new Promise(ok => setTimeout(ok, ms));

function socket(params) {
  const ws = new WebSocket(base.replace("http", "ws") + "/ws?" + new URLSearchParams(params)), seen = [];
  ws.addEventListener("message", e => seen.push(JSON.parse(e.data)));
  const until = async (test, ms = 4000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(25)) { const m = seen.findLast(test); if (m) return m; }
    throw new Error("Message attendu non reçu : " + test);
  };
  return new Promise(ok => { ws.onopen = () => ok({ seen, until, send: m => ws.send(JSON.stringify(m)), close: () => ws.close() }); });
}
async function game() {
  const { code, key } = await (await post("/api/new", { pin, quiz: "gps" })).json();
  const host = await socket({ code, key, role: "host" });
  return { code, host, player: () => socket({ code, role: "player" }) };
}

async function identity() {
  const { host, player } = await game();
  const team = await player(), thief = await player();
  team.send({ t: "join", name: "Azimut" });
  const mine = await team.until(m => m.t === "you");
  const shown = await thief.until(m => m.players?.length === 1);
  assert.equal(shown.players[0].pid, mine.pid);
  assert(mine.tok, "L'équipe reçoit une clé privée");
  // La clé ne sort que vers l'appareil de l'équipe.
  assert(![...host.seen, ...thief.seen].some(m => JSON.stringify(m).includes(mine.tok)));

  for (const guess of [{}, { tok: "" }, { tok: null }, { tok: "FAUX" }, { tok: mine.pid }])
    thief.send({ t: "join", pid: mine.pid, ...guess });
  thief.send({ t: "join", pid: "constructor" });
  await wait(300);
  assert(!thief.seen.some(m => m.t === "you"), "Un inconnu ne prend pas la place d'une équipe");
  host.send({ t: "start" });
  const { q } = await thief.until(m => m.phase === "question");
  thief.send({ t: "answer", v: q.opts[0] });
  await wait(300);
  assert.equal(host.seen.at(-1).players[0].answered, false);

  // La vraie équipe se rebranche avec sa clé et garde sa place.
  team.close();
  const back = await player();
  back.send({ t: "join", pid: mine.pid, tok: mine.tok });
  assert.deepEqual(await back.until(m => m.t === "you"), mine);
  back.send({ t: "answer", v: q.opts[0] });
  const { players } = await host.until(m => m.phase === "reveal");
  assert.equal(players.length, 1);
  assert(players[0].answered && players[0].last);
  [host, back, thief].forEach(s => s.close());
  console.log("Identité des équipes : clé privée, usurpation refusée, reconnexion OK");
}

async function passwords() {
  // Adresses fictives : Cloudflare remplace toujours cet en-tête en production.
  const net = `2001:db8:${randomInt(1, 65535).toString(16)}:${randomInt(1, 65535).toString(16)}`;
  const from = (ip, headers = {}) => ({ "CF-Connecting-IP": ip, ...headers });
  const login = (pin, headers) => post("/api/eval/quizzes", { pin }, headers);
  const known = await login(pin, from(net + "::1"));
  assert.equal(known.status, 200);
  const cookie = known.headers.get("set-cookie");
  assert.match(cookie || "", /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  const device = from(net + "::1", { Cookie: cookie.split(";")[0] });
  // Une page ouverte sans mot de passe n'est pas un essai.
  for (const empty of [undefined, "", ":", "prof:"]) assert.equal((await login(empty, from(net + "::1"))).status, 403);

  const tries = await Promise.all(Array.from({ length: 40 }, (_, i) => login("prof:essai" + i, from(`${net}::${i + 1}`))));
  assert.equal(tries.filter(r => r.status === 403).length, 10);
  const blocked = tries.find(r => r.status === 429);
  assert.equal(tries.filter(r => r.status === 429).length, 30);
  assert(Number(blocked.headers.get("retry-after")) > 0 && (await blocked.json()).wait <= 300);
  // Pendant l'attente, même le bon mot de passe est refusé, sur toutes les entrées du prof.
  for (const [url, body] of [["/api/eval/quizzes"], ["/api/corrige"], ["/api/new", { quiz: "gps" }], ["/api/eval/new", { quiz: "essai" }],
    ["/api/eval/recover", { code: "BCDF" }], ["/api/bank/get", { quiz: "quiz1" }]])
    assert.equal((await post(url, { pin, ...body }, from(net + "::1"))).status, 429, url);
  // Une classe partage souvent une seule adresse : l'appareil déjà reconnu du prof passe quand même.
  assert.equal((await login(pin, device)).status, 200);
  assert.equal((await login(pin, from(net + "::1", { Cookie: "geoquizz_prof=" + "B".repeat(24) }))).status, 429);
  assert.equal((await login(pin, from("198.51.100." + randomInt(1, 255)))).status, 200);
  // L'appareil reconnu a aussi sa limite.
  const own = await Promise.all(Array.from({ length: 12 }, () => login("prof:faux", device)));
  assert.equal(own.filter(r => r.status === 429).length, 2);
  console.log("Mot de passe : 10 essais, attente, réseau partagé et appareil reconnu OK");
}

async function clock() {
  const { code, host, player } = await game();
  const team = await player();
  team.send({ t: "join", name: "Talweg" });
  await team.until(m => m.t === "you");
  host.send({ t: "start" });
  const { ends, now, q } = await team.until(m => m.phase === "question");
  host.close(); // L'onglet du prof est fermé : personne n'envoie « reveal ».
  await wait(ends - now - 300);
  assert.equal(team.seen.at(-1).phase, "question");
  const { sol, players, now: at } = await team.until(m => m.phase === "reveal", 5000);
  assert(sol && !players[0].answered);
  assert(at >= ends && at < ends + 4000, `Révélée ${at - ends} ms après la fin`);
  // La salle survit à l'alarme de la question.
  await wait(500);
  const again = await player();
  again.send({ t: "ping" });
  assert.equal((await again.until(m => m.t === "state")).phase, "reveal");
  assert.equal((await (await fetch(base + "/ws?code=" + code)).json()).error, "ws");
  [team, again].forEach(s => s.close());
  console.log(`Chrono : question de ${q.dur} s révélée par le serveur, sans onglet du prof, OK`);
}

const parts = { identity, passwords, clock };
const results = await Promise.allSettled(Object.values(parts).map(run => run()));
results.forEach((r, i) => { if (r.status === "rejected") { console.error(Object.keys(parts)[i], r.reason.message); process.exitCode = 1; } });
process.exit();
