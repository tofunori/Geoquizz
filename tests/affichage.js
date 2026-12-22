// Affichage : rejoue chaque quiz et refuse un texte trop petit, un choix hors de l'écran ou un texte coupé.
// Serveur local requis (npm run dev). Tous les quiz : npm run test:affichage. Un seul : npm run test:affichage -- topo
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const NM = path.join(__dirname, '..', 'node_modules') + '/';
const B = 'http://127.0.0.1:8787';
const LOCAL = {
  'd3@': 'd3/dist/d3.min.js',
  'topojson-client': 'topojson-client/dist/topojson-client.min.js',
  'qrcode-generator': 'qrcode-generator/dist/qrcode.js',
  'world-atlas': 'world-atlas/countries-50m.json',
};
const TEL = { width: 390, height: 664 };      // iPhone, barre d'adresse visible
const TABLEAU = { width: 1920, height: 1080 };
const PORTABLE = { width: 1366, height: 768 };
const MIN_TEL = 10, MIN_TABLEAU = 20;         // taille minimale du texte des figures, en pixels
const ENSEMBLE = 4;                           // quiz joués en même temps

async function page(navigateur, options, erreurs) {
  const c = await navigateur.newContext(options);
  await c.route(u => u.hostname === 'cdn.jsdelivr.net', r => {
    const k = Object.keys(LOCAL).find(k => r.request().url().includes(k));
    if (!k) return r.abort();
    const f = LOCAL[k];
    return r.fulfill({ body: fs.readFileSync(NM + f), contentType: f.endsWith('json') ? 'application/json' : 'text/javascript' });
  });
  const p = await c.newPage();
  p.on('pageerror', e => erreurs.push('erreur JavaScript : ' + e.message));
  p.on('dialog', d => d.accept());
  return p;
}

// Dans la page : liste les défauts visibles.
function controle(min) {
  const defauts = [], W = innerWidth, H = innerHeight, T = 1.5;
  const visible = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const court = e => '« ' + e.textContent.trim().slice(0, 40) + ' »';
  if (document.documentElement.scrollWidth > W) defauts.push('la page déborde en largeur');

  const svg = document.querySelector('.fig svg');
  if (svg) {
    const cadre = svg.getBoundingClientRect();
    for (const e of [...svg.querySelectorAll('text')].filter(visible)) {
      const m = e.getScreenCTM(), px = parseFloat(getComputedStyle(e).fontSize) * Math.hypot(m.a, m.b);
      if (px < min - 0.05) defauts.push(`${court(e)} fait ${px.toFixed(1)} px, minimum ${min}`);
      const r = e.getBoundingClientRect();
      if (r.left < cadre.left - T || r.right > cadre.right + T || r.top < cadre.top - T || r.bottom > cadre.bottom + T)
        defauts.push(court(e) + ' sort de la figure');
    }
  }

  for (const e of document.querySelectorAll('.opt span')) if (e.scrollWidth > e.clientWidth + 1) defauts.push(court(e) + ' est coupé');

  if (document.querySelector('.host')) {
    const liste = document.querySelector('.opts'), pied = document.querySelector('.host .foot');
    if (liste && liste.scrollHeight > liste.clientHeight + 1) defauts.push('il faut faire défiler les choix');
    if (pied && pied.getBoundingClientRect().bottom > H + T) defauts.push("le bas de l'écran est coupé");
    const a = document.querySelector('#home').getBoundingClientRect();
    for (const e of document.querySelectorAll('.host > .top > span')) {
      const r = e.getBoundingClientRect();
      if (a.width && a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top) defauts.push('« Accueil » couvre ' + court(e));
    }
  } else {
    const fin = document.querySelector('#ok') || [...document.querySelectorAll('.play .opt')].pop() || document.querySelector('.play form .btn');
    const trop = fin ? Math.ceil(fin.getBoundingClientRect().bottom + scrollY - H) : 0;
    if (trop > 0) defauts.push(`${court(fin)} est ${trop} px sous l'écran`);
  }
  return defauts;
}

async function joue(navigateur, quiz) {
  const defauts = [], erreurs = [];
  const prof = await page(navigateur, { viewport: TABLEAU }, erreurs);
  await prof.goto(B + '/host');
  await prof.fill('#user', 'prof');
  await prof.fill('#pin', 'test');
  await prof.click('#f button');
  await prof.click(`.tile[data-q="${quiz}"]`);
  await prof.waitForSelector('.code', { timeout: 120000 });   // la première fois, les images satellitaires et topo se préparent
  const code = (await prof.textContent('.code')).trim();

  const tel = await page(navigateur, { viewport: TEL, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, erreurs);
  await tel.goto(B + '/?c=' + code);
  await tel.fill('#name', 'Affichage');
  await tel.click('#f button');
  await prof.waitForSelector('.chip');
  await prof.click('#go');

  let n = 0;
  for (let encore = true; encore;) {
    n++;
    await Promise.all([prof.waitForSelector('#tm'), tel.waitForSelector('#tm')]);
    const note = (ecran, l) => defauts.push(...l.map(d => `${quiz} nº ${n}, ${ecran} : ${d}`));
    const tableau = async moment => {
      note('tableau' + moment, await prof.evaluate(controle, MIN_TABLEAU));
      await prof.setViewportSize(PORTABLE);
      await prof.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));   // laisse la page se replacer
      note('portable' + moment, await prof.evaluate(controle, 0));
      await prof.setViewportSize(TABLEAU);
    };
    note('téléphone', await tel.evaluate(controle, MIN_TEL));
    await tableau('');
    await prof.click('#nx');                                   // Révéler
    await prof.waitForSelector('.sol');
    await tel.waitForSelector('#tm', { state: 'detached' });
    await tableau(' (réponse)');
    await prof.click('#nx');                                   // Classement
    await prof.waitForSelector('.board');
    await prof.click('#nx');                                   // Question suivante ou podium
    encore = await prof.waitForSelector('#tm, .podium').then(e => e.evaluate(x => x.id === 'tm'));
  }
  await Promise.all([prof.context().close(), tel.context().close()]);
  return { quiz, n, defauts: [...defauts, ...new Set(erreurs)].map(d => d.startsWith(quiz) ? d : `${quiz}, ${d}`) };
}

(async () => {
  const navigateur = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  let choisis = process.argv.slice(2);
  if (!choisis.length) {
    const p = await page(navigateur, { viewport: TABLEAU }, []);
    await p.goto(B + '/host');
    await p.fill('#user', 'prof');
    await p.fill('#pin', 'test');
    await p.click('#f button');
    await p.waitForSelector('.tile');
    choisis = await p.$$eval('.tile[data-q]', l => l.map(e => e.dataset.q));
    await p.context().close();
  }
  const file = [...choisis], resultats = [];
  await Promise.all(Array.from({ length: ENSEMBLE }, async () => {
    while (file.length) {
      const r = await joue(navigateur, file.shift());
      resultats.push(r);
      console.log(r.defauts.length ? 'ÉCHEC' : 'ok', r.quiz, r.n + ' questions');
    }
  }));
  await navigateur.close();
  const defauts = resultats.flatMap(r => r.defauts);
  defauts.forEach(d => console.log('  ' + d));
  console.log(`${resultats.reduce((s, r) => s + r.n, 0)} questions, ${defauts.length} défaut(s)`);
  if (defauts.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
