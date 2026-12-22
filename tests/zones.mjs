// Barème des questions dont la réponse est une zone, et marge serrée de la conversion en degrés.
// Uniquement avec une instance locale isolée de Wrangler (HOST_USER=prof, HOST_PIN=test).
import assert from "node:assert/strict";
const base = process.env.BASE || "http://127.0.0.1:8787";
const pin = "prof:test";
const at = (lat, lon) => ({ lat, lon });
// quiz, numéro, puis [réponse, part minimale, part maximale des points]
const CASES = [
  ["projections", 4, [at(14.7, -17.4), 1, 1], [at(-33.9, 18.4), 1, 1], [at(-18.9, 47.5), 1, 1], [at(0, 0), 0, 0], [at(72, -40), 0, 0]],
  ["semio", 8, [at(-0.2, -78.5), 1, 1], [at(-2.2, -79.9), 1, 1], [at(4.7, -74), 0, 0], [at(-9, -75), 0, 0]],
  ["topo", 4, [at(45.5503, -73.1724), 1, 1], [at(45.5567, -73.164), 1, 1], [at(45.5619, -73.1665), 1, 1], [at(45.5499, -73.1398), 0, 0]],
  ["sat", 7, [at(46.502, 8.0356), 1, 1], [at(46.45, 8.07), 0, 0.2]],
  ["gps", 3, [46.5, 1, 1], [46.3, 0, 0], [46.4, 0, 0]],
  ["enviro", 4, [at(51.6, 104), 1, 1], [at(55.7, 109.7), 1, 1], [at(51, 100.5), 0, 0.4], [at(46, 75), 0, 0]],
  ["enviro", 9, [at(-10.7, 144), 1, 1], [at(-24.1, 152.7), 1, 1], [at(-16.9, 145.8), 1, 1], [at(-33.9, 151.2), 0, 0]]
];

function socket(params) {
  const ws = new WebSocket(base.replace("http", "ws") + "/ws?" + new URLSearchParams(params)), seen = [];
  ws.addEventListener("message", e => seen.push(JSON.parse(e.data)));
  const until = async (test, ms = 8000) => {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise(ok => setTimeout(ok, 20))) { const m = seen.findLast(test); if (m) return m; }
    throw new Error("Message attendu non reçu : " + test);
  };
  return new Promise(ok => { ws.onopen = () => ok({ until, send: m => ws.send(JSON.stringify(m)), close: () => ws.close() }); });
}

async function play([quiz, number, ...answers]) {
  const { code, key } = await (await fetch(base + "/api/new", { method: "POST", body: JSON.stringify({ pin, quiz }) })).json();
  const host = await socket({ code, key, role: "host" });
  const teams = await Promise.all(answers.map(() => socket({ code, role: "player" })));
  const pids = [];
  for (const [i, t] of teams.entries()) { t.send({ t: "join", name: "Équipe " + i }); pids.push((await t.until(m => m.t === "you")).pid); }
  host.send({ t: "start" });
  for (let qi = 0; qi < number - 1; qi++) {
    await host.until(m => m.phase === "question" && m.qi === qi);
    host.send({ t: "reveal" });
    await host.until(m => m.phase === "reveal" && m.qi === qi);
    host.send({ t: "next" });
  }
  const asked = await teams[0].until(m => m.phase === "question" && m.qi === number - 1);
  assert(!("zone" in asked.q) && !asked.sol, "La zone ne sort pas avant la réponse");
  teams.forEach((t, i) => t.send({ t: "answer", v: answers[i][0] }));
  const { players, sol } = await host.until(m => m.phase === "reveal" && m.qi === number - 1);
  answers.forEach(([v, low, high], i) => {
    const { p } = players.find(x => x.pid === pids[i]).last;
    assert(p >= low && p <= high, `${quiz} ${number}, réponse ${JSON.stringify(v)} : ${Math.round(100 * p)} %`);
  });
  if (["projections", "semio", "topo", "enviro"].includes(quiz)) assert(Array.isArray(sol.zone));
  [host, ...teams].forEach(s => s.close());
  console.log(`${quiz} ${number} : ${answers.length} réponses, points attendus`);
}

const results = await Promise.allSettled(CASES.map(play));
for (const r of results) if (r.status === "rejected") { console.error(r.reason.message); process.exitCode = 1; }
process.exit();
