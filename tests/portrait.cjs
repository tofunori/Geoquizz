// Présentation du portrait de classe (/classe/prof#demo) : une seule page, le groupe d’abord, une personne après un clic.
// Uniquement avec une instance locale de Wrangler. Les réponses sont celles de la démo.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.BASE||'http://127.0.0.1:8787';
const sizes=[[1920,1080],[1366,768],[1180,820],[820,1180],[390,664]];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 const open=async([width,height])=>{
  const p=await browser.newPage({viewport:{width,height}});p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
  await p.route(/openfreemap\.org|maps\.eox\.at|\/classe\/relief\//,r=>r.abort());
  await p.goto(base+'/classe/prof#demo');await p.waitForSelector('#screen .point');return p
 };
 const text=async(p,s)=>(await p.innerText(s)).replace(/\s+/g,' ').trim();
 const names=p=>p.evaluate(()=>samples.map(a=>a.record.alias));
 // Aucun prénom visible, ni dans le texte ni sur la carte ; le menu fermé n’en montre pas non plus.
 const anonymous=async(p,when)=>{
  assert.equal(await p.locator('#screen .tag').count(),0,when+' : aucune étiquette');
  const seen=await p.evaluate(()=>{const c=document.querySelector('main').cloneNode(true);c.querySelector('#select').remove();return c.textContent+' '+[...c.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).join(' ')});
  for(const n of await names(p))assert.ok(!new RegExp('(^|[^\\p{L}])'+n+'([^\\p{L}]|$)','u').test(seen),when+' : '+n+' est affiché');
  assert.equal(await p.evaluate(()=>document.querySelector('#select').selectedOptions[0].textContent),'Choisir un prénom')
 };
 const flow=async size=>{
  const p=await open(size),when=size.join('×');
  await anonymous(p,when);
  assert.equal(await text(p,'#detail'),'25 personnes 12 régions d’origine 6 continents');
  for(const side of ['from','to']){const n=await p.locator('#barres-'+side+' strong').allInnerTexts();assert.equal(n.reduce((s,v)=>s+Number(v),0),25,'le graphique compte tout le monde')}
  // Une barre : les prénoms du lieu choisi, et eux seuls.
  await p.click('#barres-to button:has-text("Asie")');
  assert.match(await text(p,'#detail'),/^Asie 5 personnes/);assert.equal(await p.locator('#detail [data-id]').count(),5);assert.equal(await p.locator('#screen .tag').count(),5);
  // Une personne, puis retour par étapes jusqu’au groupe.
  await p.click('#detail [data-id]:has-text("Rémi")');
  assert.match(await text(p,'#detail'),/^Rémi Val-d’Or → Oulan-Bator ← Asie Enseignement .* Pourquoi là-bas .* Pourquoi enseigner /);assert.equal(await p.locator('#screen .route').count(),1);assert.deepEqual(await p.locator('#screen .tag').allTextContents(),['Rémi']);
  await p.keyboard.press('Escape');assert.match(await text(p,'#detail'),/^Asie/);
  await p.click('.retour');await anonymous(p,when+', après le retour');assert.equal(await p.locator('#screen .route').count(),0);
  // Un point de la carte, puis un clic à côté.
  await p.locator('.point.vers[aria-label*="Buenos Aires"]').click();assert.match(await text(p,'#detail'),/^Olivier Sherbrooke → Buenos Aires/);
  await p.mouse.click(...await p.evaluate(()=>{const r=document.querySelector('#screen').getBoundingClientRect();return [r.left+12,r.bottom-12]}));await anonymous(p,when+', après un clic à côté');
  // Québec : mêmes choix, autre cadre, sans recharger la page.
  await p.click('[data-view=quebec]');await p.waitForSelector('#screen[data-view=sud] .point');await anonymous(p,when+', Québec');
  assert.equal(await text(p,'#projection'),'Québec Lambert · EPSG:32198');
  // Les villes d’où viennent les gens portent leur nom, avant les petites localités. Aucun secteur de recensement.
  const written=()=>p.locator('#screen .repères text').allTextContents();
  if(size[0]>1000)for(const city of ['Trois-Rivières','Shawinigan','Québec','Montréal','Sherbrooke'])assert.ok((await written()).includes(city),when+' : '+city+' est nommée');
  await p.evaluate(()=>activeMap.look({k:3,at:[-72.2,46.4]}));await p.waitForTimeout(700);
  const near=await written();assert.ok((size[0]<1000||near.includes('Trois-Rivières'))&&near.length>3&&near.length<34&&!near.some(n=>/^Ct \d/.test(n)),when+' : '+near.join(', '));
  assert.equal(new Set(near).size,near.length,when+' : aucun nom en double');await p.click('#resetMap');await p.waitForTimeout(500);
  await p.click('#barres-from button:has-text("Mauricie")');assert.match(await text(p,'#detail'),/^Mauricie 8 personnes/);
  await p.keyboard.press('r');await anonymous(p,when+', touche R');
  const over=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]);
  assert.ok(over[0]<=0,when+' : pas de défilement horizontal');if(size[0]>800&&size[0]>size[1])assert.ok(over[1]<=0,when+' : tout tient sur un écran');
  assert.deepEqual(p.errors,[]);await p.close()
 };
 // Régions et continents : zone envoyée avec la réponse, point arrondi, pays à cheval, îles.
 const places=async()=>{
  const p=await open([1366,768]),get=(side,x,y,zones,name='')=>p.evaluate(([side,x,y,zones,name])=>territory({record:{[side]:{x,y,name}},zones},side),[side,x,y,zones,name]);
  assert.equal(await get('from',-72.5,46.3,{from:-4}),'Mauricie','la zone l’emporte sur le point arrondi');
  assert.equal(await get('from',-72.5,46.3,null,'Trois-Rivières'),'Mauricie','sans zone, la localité nommée sert');
  assert.equal(await get('from',-71.2,46.8,null,'Près de Québec'),'Capitale-Nationale');
  for(const [x,y,name] of [[-71.2,46.9,'Capitale-Nationale'],[-68.4,58.1,'Nord-du-Québec'],[-75.7,45.4,'Ailleurs au Canada'],[2.4,48.9,'France']])assert.equal(await get('from',x,y),name);
  for(const [x,y,name] of [[-72.6,46.4,'Amérique du Nord'],[-157.9,21.3,'Océanie'],[29,41,'Europe'],[32.9,39.9,'Asie'],[37.6,55.8,'Europe'],[131.9,43.1,'Asie'],[-61.1,14.6,'Amérique du Nord'],[55.4,-20.9,'Afrique'],[-52.3,4.9,'Amérique du Sud'],[-51.7,64.2,'Amérique du Nord'],[105.9,21,'Asie'],[166.7,-77.8,'Antarctique'],[-149.6,-17.5,'Océanie']])assert.equal(await get('to',x,y),name,name+' '+x+' '+y);
  await p.close()
 };
 try{await Promise.all([...sizes.map(flow),places()])}finally{await browser.close()}
 console.log('Portrait : groupe d’abord, barres, points, personne, Québec et '+sizes.length+' tailles d’écran OK')
})().catch(e=>{console.error(e);process.exitCode=1});
