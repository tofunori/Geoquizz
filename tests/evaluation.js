// Test du mode évaluation : prof dans le navigateur, 3 étudiants dans le navigateur, 21 étudiants par l'API.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const NM=path.join(__dirname,'..','node_modules')+'/';
const B='http://127.0.0.1:8787',CAP='tests/captures/',DL=path.join(__dirname,'captures','dl');fs.mkdirSync(DL,{recursive:true});
const post=(u,b)=>fetch(B+u,{method:'POST',body:JSON.stringify(b)}).then(async r=>({status:r.status,j:await r.json()}));
(async()=>{
const b=await chromium.launch();const errs=[];
async function mk(vp){const c=await b.newContext({viewport:vp,acceptDownloads:true});
  await c.route('**/*',r=>{const u=r.request().url();
    if(u.startsWith(B)||u.includes('fonts.g')||u.includes('amazonaws.com'))return r.continue();
    const f=u.includes('d3@')?'d3/dist/d3.min.js':u.includes('topojson-client')?'topojson-client/dist/topojson-client.min.js':u.includes('qrcode-generator')?'qrcode-generator/dist/qrcode.js':u.includes('world-atlas')?'world-atlas/countries-50m.json':u.includes('geotiff')?'geotiff/dist-browser/geotiff.js':null;
    if(f)return r.fulfill({body:fs.readFileSync(NM+f),contentType:f.endsWith('json')?'application/json':'text/javascript'});
    r.abort();});
  const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|404|403|409|401/.test(m.text()))errs.push(m.text())});p.on('dialog',d=>d.accept(d.type()==='prompt'?'24':undefined));return p;}
// Prof
const h=await mk({width:1440,height:900});
await h.goto(B+'/evaluation');await h.fill('#user','prof');await h.fill('#pin','test');await h.click('#f button');await h.waitForSelector('[data-go]');await h.click('details summary');
// Codes permanents fictifs (4 lettres et 8 chiffres), collés comme une liste de classe
const codes=Array.from({length:24},(_,i)=>'TEST'+String(10000000+i*37).slice(0,8));await h.fill('#allow',codes.join('\n'));console.log('codes',codes.length,codes.slice(0,2).join(','));
await h.screenshot({path:CAP+'e-setup.png',fullPage:true});
await h.click('[data-go=essai]');await h.waitForSelector('.big',{timeout:120000});const code=(await h.textContent('.big')).trim();console.log('quiz',code);
// Étudiants navigateur
const ps=[];for(let i=0;i<3;i++){const p=await mk({width:390,height:844});await p.goto(B+'/e?c='+code);await p.fill('#first','Prénom'+i);await p.fill('#last','Nom'+i);await p.fill('#sid',i===1?codes[i].toLowerCase().replace(/(....)/,'$1 '):codes[i]);await p.click('#f button');await p.waitForSelector('.pulse');ps.push(p)}
// Mauvais code et deuxième appareil
const bad=await mk({width:390,height:844});await bad.goto(B+'/e?c='+code);await bad.fill('#sid','abcd 9999 9999');await bad.click('#f button');await bad.waitForTimeout(300);console.log('sans nom :',await bad.textContent('.err'));await bad.fill('#first','Autre');await bad.fill('#last','Appareil');await bad.click('#f button');await bad.waitForTimeout(500);console.log('code hors liste :',await bad.textContent('.err'));
await bad.fill('#sid','12');await bad.click('#f button');await bad.waitForTimeout(300);console.log('code mal formé :',await bad.textContent('.err'));
await bad.fill('#sid',codes[0]);await bad.click('#f button');await bad.waitForTimeout(500);console.log('2e appareil :',await bad.textContent('.err'));
// Corrigé pour un étudiant parfait
const cor=(await post('/api/corrige',{pin:'prof:test'})).j;const byQ={};for(const z of cor)for(const q of z.questions)byQ[q.q+(q.clim?q.clim.t[0]:"")]=q;
const api=[];for(let i=3;i<24;i++){const r=await post('/api/eval/join',{code,sid:codes[i],first:'Prénom'+i,last:'Nom'+i});api.push({sid:codes[i],tok:r.j.tok})}
await h.waitForTimeout(2500);await h.screenshot({path:CAP+'e-lobby.png'});
await h.click('[data-o=start]');await ps[0].waitForSelector('.dots',{timeout:30000});
// Étudiants API : le premier répond parfaitement, les autres au hasard
for(let k=0;k<api.length;k++){const s=api[k];const r=(await post('/api/eval/poll',{code,sid:s.sid,tok:s.tok,full:true})).j;
  for(let i=0;i<r.qs.length;i++){const q=r.qs[i],c=byQ[q.q+(q.clim?q.clim.t[0]:"")];let v;
    if(k===0)v=q.type==='clic'?{lat:c.lat,lon:c.lon}:q.type==='num'?c.ans:q.type==='qcm'?c.choices[c.ans]:c.ville;
    else if(k===1&&i>3)continue;
    else v=q.type==='clic'?{lat:c.lat+(k%5)*0.5,lon:c.lon+(k%3)*2}:q.type==='num'?(k%2?c.ans:c.ans*1.5):q.opts[k%q.opts.length];
    await post('/api/eval/answer',{code,sid:s.sid,tok:s.tok,qi:i,v})}
  if(k<15)await post('/api/eval/submit',{code,sid:s.sid,tok:s.tok})}
// Étudiants navigateur
const p0=ps[0];let shot={};
for(let i=0;i<8;i++){
  for(const [n,p] of ps.entries()){
    if(await p.$('#map.live')){const bx=await (await p.$('.fig')).boundingBox();await p.mouse.click(bx.x+bx.width*(0.4+0.05*n),bx.y+bx.height*0.45);if(n===0&&!shot.c){await p.waitForTimeout(400);await p.screenshot({path:CAP+'e-p-clic.png'});shot.c=1}}
    else if(await p.$('.opt')){const o=await p.$$('.opt');await o[n%o.length].click();if(n===0&&!shot.o){await p.waitForTimeout(400);await p.screenshot({path:CAP+'e-p-qcm.png',fullPage:true});shot.o=1}}
    else if(await p.$('#rep')){await p.fill('#rep','424,6');await p.press('#rep','Enter');if(n===0&&!shot.n){await p.waitForTimeout(400);await p.screenshot({path:CAP+'e-p-num.png'});shot.n=1}}
    await p.waitForTimeout(250);
    if(i<7)await p.click('#nx');
  }
}
// Rechargement : l'étudiant 1 retrouve ses réponses
await ps[1].reload();await ps[1].waitForSelector('.dots');console.log('après rechargement, pastilles remplies :',(await ps[1].$$('.dots .ok')).length,'sur 8');
// Retour à la question 1 de l'étudiant 0, puis remise
await p0.click('[data-go="0"]');await p0.waitForTimeout(300);console.log('réponse gardée à la question 1 :',await p0.textContent('#sv'));
await p0.click('#rm2');await p0.waitForSelector('#yes');await p0.screenshot({path:CAP+'e-p-confirm.png'});await p0.click('#yes');await p0.waitForSelector('text=Quiz remis');await p0.screenshot({path:CAP+'e-p-fin.png'});
await h.waitForTimeout(2500);await h.screenshot({path:CAP+'e-live.png',fullPage:true});
// Débloquer, puis le deuxième appareil se connecte
await h.click(`[data-u="${codes[2]}"]`);await h.waitForTimeout(500);await bad.fill('#sid',codes[2]);await bad.click('#f button');await bad.waitForSelector('.dots');console.log('après déblocage, 2e appareil voit',(await bad.$$('.dots .ok')).length,'réponses');
await h.click('[data-o=more]');
await h.click('[data-o=close]');await h.waitForSelector('[data-o=dl]');
await ps[1].waitForSelector('text=Quiz remis',{timeout:20000});console.log('étudiant 1 après Terminer : Quiz remis');
const reqs=[];
const [dl2]=await Promise.all([h.waitForEvent('download'),h.click('[data-o=dl]')]);const fres=path.join(DL,'resultats.csv');await dl2.saveAs(fres);
console.log('noms envoyés au serveur ?',reqs.some(x=>x.includes('Étudiant'))?'OUI (problème)':'non');
const csv=fs.readFileSync(fres,'utf8');console.log(csv.split('\n').slice(0,5).join('\n'));
const perfect=csv.split('\n').find(l=>l.startsWith(codes[3]+';'));console.log('étudiant parfait :',perfect);
await h.screenshot({path:CAP+'e-closed.png',fullPage:true});
await h.click('[data-o=wipe]');await h.waitForSelector('[data-go]');
const after=await post('/api/eval/poll',{code,sid:codes[0],tok:'x'});console.log('après effacement, statut serveur :',after.status);
console.log('erreurs',JSON.stringify(errs));await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
