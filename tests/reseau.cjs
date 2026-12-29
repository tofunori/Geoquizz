// Quiz noté sur un Wi-Fi lent ou instable. Serveur local requis (npm run dev), identités fictives.
// 1. Les questions s'affichent sans attendre le fond de carte. 2. Une réponse d'entrée perdue ne bloque pas l'étudiant.
const { chromium } = require("playwright"), assert = require("node:assert/strict"), path = require("node:path");
const base = "http://127.0.0.1:8787", pin = "prof:test", NM = path.join(__dirname, "..", "node_modules") + "/";
const lib = { "d3@": "d3/dist/d3.min.js", "topojson-client": "topojson-client/dist/topojson-client.min.js", "world-atlas": "world-atlas/countries-50m.json" };
const api = async (op, b) => (await fetch(base + "/api/eval/" + op, { method: "POST", body: JSON.stringify(b) })).json();

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const errors = [];
    // « carte » : promesse à attendre avant de livrer le fond de carte.
    const etudiant = async (carte) => {
      const p = await (await browser.newContext({ viewport: { width: 390, height: 664 } })).newPage();
      p.setDefaultTimeout(6000);
      p.on("pageerror", e => errors.push(e.message));
      await p.route(u => !u.href.startsWith(base + "/"), async r => {
        const k = Object.keys(lib).find(k => r.request().url().includes(k));
        if (!k) return r.abort();
        if (k === "world-atlas") await carte;
        return r.fulfill({ path: NM + lib[k], contentType: lib[k].endsWith(".json") ? "application/json" : "text/javascript" }).catch(() => {});
      });
      return p;
    };
    const entrer = async (p, code, sid) => {
      await p.goto(base + "/e?c=" + code, { waitUntil: "domcontentloaded" });
      await p.fill("#first", "Test"); await p.fill("#last", "Réseau"); await p.fill("#sid", sid);
      await p.click("#f button[type=submit]");
    };
    const aller = async (p, test) => {
      for (let k = 0; k < await p.locator("[data-go]").count(); k++) { await p.click(`[data-go="${k}"]`); if (await p.evaluate(test)) return; }
      throw new Error("Question introuvable : " + test);
    };

    const salle = await api("new", { pin, quiz: "essai", mins: 10 });
    let livrer; const carte = new Promise(ok => { livrer = ok; });
    const p = await etudiant(carte);
    await entrer(p, salle.code, "TEST00000001");
    await p.waitForSelector(".pulse");
    await api("start", salle);
    await p.waitForSelector(".dots");
    console.log("Questions visibles pendant que le fond de carte charge encore");

    // Une question sans carte se répond tout de suite. Une question à clic montre l'attente, puis la carte.
    await aller(p, () => !!document.querySelector(".opt") && !document.querySelector(".attente"));
    await p.locator(".opt").first().click();
    await p.waitForFunction(() => document.querySelector("#sv").textContent === "Réponse enregistrée");
    await aller(p, () => QS[cur].type === "clic");
    assert.equal(await p.textContent(".attente"), "Chargement de la carte…");
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/attente.png" });
    await p.click("#rm2"); // la confirmation ouverte survit à l'arrivée de la carte
    livrer();
    await p.waitForSelector("#map.live path.land", { state: "attached" });
    assert.equal(await p.locator(".attente").count(), 0);
    assert.equal(await p.locator("#yes").count(), 1);
    await p.click("#no");
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/carte.png" });
    await p.locator("#map").click({ position: { x: 150, y: 90 } });
    await p.waitForFunction(() => document.querySelector("#sv").textContent === "Réponse enregistrée");
    assert.equal(await p.locator("#marks > *").count() > 0, true);
    assert.equal(await p.locator(".enlarge").count(), 1);
    await p.reload(); await p.waitForSelector(".dots");
    assert.equal(await p.locator(".dots .ok").count(), 2);
    console.log("Carte arrivée ensuite : clic, agrandissement et confirmation OK, 2 réponses gardées au rechargement");

    // Le serveur accepte l'entrée, mais sa réponse n'arrive jamais.
    for (const [sid, retour] of [["TEST00000002", "clic"], ["TEST00000003", "rechargement"]]) {
      const q = await etudiant(); let perdue = false;
      await q.route("**/api/eval/join", async r => { if (perdue) return r.continue(); perdue = true; await r.fetch(); await r.abort(); });
      await entrer(q, salle.code, sid);
      await q.waitForFunction(() => /connexion est lente/.test(document.querySelector(".err")?.textContent));
      retour === "clic" ? await q.click("#f button[type=submit]") : await q.reload();
      await q.waitForSelector(".dots");
      const autre = await etudiant();
      await entrer(autre, salle.code, sid);
      await autre.waitForFunction(() => /autre appareil/.test(document.querySelector(".err")?.textContent));
      await api("unlock", { ...salle, sid });
      await autre.click("#f button[type=submit]");
      await autre.waitForSelector(".dots");
      assert.equal((await api("poll", { code: salle.code, sid, tok: await q.evaluate(() => S.tok) })).error, "relog");
      console.log("Réponse d'entrée perdue, retour par " + retour + " : entré sans aide. Deuxième appareil refusé, puis accepté après déblocage");
    }
    await api("wipe", salle);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
