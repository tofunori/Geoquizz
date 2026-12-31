// Carte projetée du portrait de classe (/classe/prof) : moteur graphique, zoom, points et repli en SVG.
// Uniquement avec une instance locale de Wrangler. Les tuiles externes sont bloquées : le test ne dépend pas du réseau.
const assert=require('node:assert/strict'),zlib=require('node:zlib'),{chromium}=require('playwright');
const base=process.env.BASE||'http://127.0.0.1:8787';
const land=[['Limousin',1.4,46],['Chicago',-88.5,41],['Brésil',-52,-10],['Sahara',5,24],['Sibérie',95,62],['Australie',134,-25]];
const sea=[['Gascogne',-5,45.3],['Atlantique',-40,35],['Pacifique',-140,5],['Indien',80,-25],['Baffin',-66,73]];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const open=async query=>{
  const p=await browser.newPage({viewport:{width:1100,height:700}});p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
  await p.route(/openfreemap\.org|maps\.eox\.at|\/classe\/relief\//,r=>r.abort());
  await p.goto(base+'/classe/prof'+query+'#demo');await p.waitForSelector('#screen .point');return p
 };
 // Projection de référence : D3, avec l’échelle et le décalage affichés.
 const expected=(p,places)=>p.evaluate(places=>{
  const box=document.querySelector('#screen'),W=box.clientWidth,H=box.clientHeight,r=box.getBoundingClientRect(),t=box.querySelector('svg>g').getAttribute('transform').match(/-?\d[\d.]*(?:e-?\d+)?/g).map(Number);
  const to=d3.geoEqualEarth().fitExtent([[8,6],[W-8,H-6]],{type:'Sphere'});
  return places.map(([name,x,y])=>{const q=to([x,y]);return [name,r.left+q[0]*t[2]+t[0],r.top+q[1]*t[2]+t[1],r.left,r.top,W,H]})
 },places);
 const colours=async(p,places)=>{
  const at=await expected(p,places),png=(await p.screenshot()).toString('base64');
  return p.evaluate(async([at,png])=>{
   const i=await createImageBitmap(new Blob([Uint8Array.from(atob(png),c=>c.charCodeAt(0))],{type:'image/png'})),c=new OffscreenCanvas(i.width,i.height).getContext('2d');c.drawImage(i,0,0);
   return at.filter(([,x,y,l,t,W,H])=>x>l+4&&y>t+4&&x<l+W-60&&y<t+H-24).map(([name,x,y])=>[name,...c.getImageData(Math.round(x),Math.round(y),1,1).data.slice(0,3)])
  },[at,png])
 };
 const still=p=>p.waitForFunction(()=>{const t=document.querySelector('#screen svg>g').getAttribute('transform'),same=window.__t===t;window.__t=t;return same},null,{polling:250});
 const zoomTo=async(p,[name,x,y],notches)=>{const [[,X,Y]]=await expected(p,[[name,x,y]]);await p.mouse.move(X,Y);for(let i=0;i<notches;i++){await p.mouse.wheel(0,-120);await p.waitForTimeout(40)}await still(p);await p.waitForTimeout(400)};
 // Écart, en pixels, entre chaque point affiché et le lieu qu’il représente.
 const drift=p=>p.evaluate(()=>{
  const box=document.querySelector('#screen'),svg=box.querySelector('svg'),W=box.clientWidth,H=box.clientHeight,r=svg.getBoundingClientRect(),t=svg.querySelector('g').getAttribute('transform').match(/-?\d[\d.]*(?:e-?\d+)?/g).map(Number);
  const to=d3.geoEqualEarth().fitExtent([[8,6],[W-8,H-6]],{type:'Sphere'});
  const dots=[...svg.querySelectorAll('.point.de circle')].map(c=>{const b=c.getBoundingClientRect();return [b.x+b.width/2-r.x,b.y+b.height/2-r.y]});
  const all=rows.map(a=>{const q=to([a.record.from.x,a.record.from.y]);return [q[0]*t[2]+t[0],q[1]*t[2]+t[1]]}).filter(([x,y])=>x>12&&y>12&&x<W-12&&y<H-12);
  return {n:all.length,dots:dots.length,worst:Math.max(0,...all.map(a=>Math.min(1e6,...dots.map(d=>Math.hypot(d[0]-a[0],d[1]-a[1])))))}
 });
 const world=async(p,style)=>{if(style){await p.click('.opts summary');await p.selectOption('#prof-style',style);await p.keyboard.press('Escape')}await p.waitForTimeout(900)};
 // Altitudes : une tuile connue, écrite avec les cinq filtres du format PNG, doit revenir au mètre près.
 const altitudes=async()=>{
  const code=await(await fetch(base+'/classe/tuiles.js')).text();
  assert.ok(!code.includes('getImageData'),'un navigateur protégé contre le pistage brouille la lecture d’un canevas');
  const heights=new Function('self',code+';return heights')({}),W=768,rgb=Buffer.alloc(256*W),raw=Buffer.alloc(256*(W+1));
  const height=(i,j)=>-9000+((i*131+j*977)%4800)*3.75;
  for(let j=0;j<256;j++)for(let i=0;i<256;i++){const v=(height(i,j)+32768)*256;rgb.set([v>>16,v>>8&255,v&255],j*W+3*i)}
  for(let j=0;j<256;j++){const f=raw[j*(W+1)]=j%5;for(let i=0;i<W;i++){
   const at=(x,y)=>x<0||y<0?0:rgb[y*W+x],a=at(i-3,j),b=at(i,j-1),c=at(i-3,j-1),q=a+b-c,near=[a,b,c].sort((m,n)=>Math.abs(q-m)-Math.abs(q-n))[0];
   raw[j*(W+1)+1+i]=rgb[j*W+i]-[0,a,b,a+b>>1,near][f]}}
  const chunk=(type,data)=>{const b=Buffer.alloc(12+data.length);b.writeUInt32BE(data.length);b.write(type,4);data.copy(b,8);return b};
  const head=Buffer.from([0,0,1,0,0,0,1,0,8,2,0,0,0]),z=zlib.deflateSync(raw),png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',z.subarray(0,5000)),chunk('IDAT',z.subarray(5000)),chunk('IEND',Buffer.alloc(0))]);
  const h=await heights(new Uint8Array(png).buffer);
  for(let j=0;j<256;j++)for(let i=0;i<256;i++)assert.equal(h[j*256+i],height(i,j),`altitude en ${i}, ${j}`);
  console.log('Altitudes : exactes')
 };
 // Lieu au centre de la carte, et agrandissement.
 const middle=p=>p.evaluate(()=>{
  const box=document.querySelector('#screen'),W=box.clientWidth,H=box.clientHeight,t=box.querySelector('svg>g').getAttribute('transform').match(/-?\d[\d.]*(?:e-?\d+)?/g).map(Number);
  return {W,k:t[2],at:d3.geoEqualEarth().fitExtent([[8,6],[W-8,H-6]],{type:'Sphere'}).invert([(W/2-t[0])/t[2],(H/2-t[1])/t[2]])}
 });
 const engine=async()=>{
  const p=await open('?rendu=gpu');await world(p,'outline');
  assert.equal(await p.locator('#screen .fond-gl').count(),1,'le moteur graphique est actif');
  // Sur un ordinateur occupé, le dessin peut prendre plus d’une seconde : relire jusqu’à dix secondes, sans rien tolérer à la fin.
  const check=async when=>{for(let left=20;;left--)try{return await colorsOk(when)}catch(e){if(!left)throw e;await p.waitForTimeout(500)}};
  const isLand=([,r,,b])=>r>b,colorsOk=async when=>{
   const l=await colours(p,land),s=await colours(p,sea);
   for(const c of l)assert.ok(isLand(c),`${when} : ${c} devrait être une terre`);for(const c of s)assert.ok(!isLand(c),`${when} : ${c} devrait être une mer`);return l.length+s.length
  };
  assert.ok(await check('vue d’ensemble')>=8);
  await zoomTo(p,land[0],4);assert.ok(await check('France agrandie')>=1);
  let d=await drift(p);assert.ok(d.worst<1.5,`points décalés de ${d.worst} px après le zoom`);
  // Plein écran : la carte grandit, le lieu et l’agrandissement restent.
  const seen=await middle(p);await p.setViewportSize({width:1440,height:860});await p.waitForFunction(w=>document.querySelector('#screen').clientWidth!==w,seen.W);await p.waitForTimeout(400);
  const kept=await middle(p);assert.ok(seen.k>1.5&&Math.abs(kept.k-seen.k)<.01&&Math.hypot(kept.at[0]-seen.at[0],kept.at[1]-seen.at[1])<.1,`vue perdue : ${JSON.stringify([seen,kept])}`);
  d=await drift(p);assert.ok(d.worst<1.5,`points décalés de ${d.worst} px après le changement de taille`);
  await p.click('#resetMap');await still(p);
  // Pendant le geste : les points suivent sans être refaits, et le fond SVG reste vide.
  const [[,X,Y]]=await expected(p,[['Québec',-71.2,46.8]]);await p.mouse.move(X,Y);await p.mouse.down();
  let during=0;for(let i=1;i<=10;i++){await p.mouse.move(X+i*9,Y+i*5);d=await drift(p);during=Math.max(during,d.worst)}await p.mouse.up();
  assert.ok(d.n>3&&during<1.5,`points décalés de ${during} px pendant le geste`);
  assert.equal(await p.locator('#screen svg image').count(),0,'aucune image SVG sous le moteur');
  // Carte graphique perdue en cours de séance : la carte SVG prend le relais.
  await p.evaluate(()=>document.querySelector('.fond-gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await p.waitForFunction(()=>!document.querySelector('#screen .fond-gl')&&document.querySelector('#screen svg path'),null,{timeout:8000});
  assert.deepEqual(p.errors,[]);await p.close();console.log('Moteur : terres et mers en place, points sur leurs lieux, panne de la carte graphique OK')
 };
 const fallback=async()=>{
  const p=await open('');await world(p);
  assert.equal(await p.locator('#screen .fond-gl').count(),0);assert.equal(await p.locator('#screen svg image.earth').count(),1);
  await zoomTo(p,['Québec',-71.2,46.8],3);const d=await drift(p);assert.ok(d.worst<1.5,`points décalés de ${d.worst} px en SVG`);
  assert.deepEqual(p.errors,[]);await p.close();console.log('Sans carte graphique : carte SVG, zoom et points OK')
 };
 try{await Promise.all([altitudes(),engine(),fallback()])}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
