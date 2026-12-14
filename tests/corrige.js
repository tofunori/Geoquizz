const {chromium}=require('playwright');const fs=require('fs');const NM=require('path').join(__dirname,'..','node_modules')+'/';
const B='http://127.0.0.1:8787';
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:1400,height:900}});
await c.route('**/*',r=>{const u=r.request().url();
  if(u.startsWith(B)||u.includes('fonts.g')||u.includes('amazonaws.com'))return r.continue();
  const f=u.includes('d3@')?'d3/dist/d3.min.js':u.includes('topojson-client')?'topojson-client/dist/topojson-client.min.js':u.includes('world-atlas')?'world-atlas/countries-50m.json':u.includes('geotiff')?'geotiff/dist-browser/geotiff.js':null;
  if(f)return r.fulfill({body:fs.readFileSync(NM+f),contentType:f.endsWith('json')?'application/json':'text/javascript'});r.abort();});
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errs.push(m.text())});
await p.goto(B+'/corrige');await p.fill('#user','prof');await p.fill('#pin','faux');await p.click('#f button');await p.waitForSelector('.err:not(:empty)');console.log('refus',await p.textContent('.err'));
await p.fill('#user','prof');await p.fill('#pin','test');await p.click('#f button');await p.waitForSelector('ol.qs',{timeout:120000});
for(const id of (process.env.TABS||'projections,semio,topo,sat,graph,enviro').split(',')){
  await p.click(`.tabs button[data-id=${id}]`);await p.waitForSelector(`.tabs button[data-id=${id}][aria-pressed=true]`,{timeout:300000});await p.waitForTimeout(1500);
  await p.screenshot({path:`tests/captures/corrige-${id}.png`,fullPage:true});console.log(id,await p.$$eval('ol.qs>li .fig',x=>x.length));}
const r=await p.evaluate(async()=>{const x=await fetch('/api/corrige',{method:'POST',body:JSON.stringify({pin:'mauvais'})});return x.status});console.log('api sans pin',r);
const m=await c.newPage();await m.setViewportSize({width:390,height:844});await m.goto(B+'/corrige#enviro');await m.waitForSelector('ol.qs');await m.waitForTimeout(800);await m.screenshot({path:'tests/captures/corrige-tel.png'});
console.log('w',await m.evaluate(()=>document.documentElement.scrollWidth),'errs',errs);await b.close()})();
