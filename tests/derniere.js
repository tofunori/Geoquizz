const {chromium,devices}=require('playwright');const fs=require('fs');const NM=require('path').join(__dirname,'..','node_modules')+'/';
const B='http://127.0.0.1:8787',QZ=(process.env.QZ||'noel').split(','),sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const b=await chromium.launch();
for(const quiz of QZ){
  const r=await fetch(B+'/api/new',{method:'POST',body:JSON.stringify({pin:'prof:test',quiz})});const s=await r.json();
  let ST=null;const ws=new WebSocket(B.replace('http','ws')+'/ws?'+new URLSearchParams({code:s.code,role:'host',key:s.key}));
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==='state')ST=m};await sleep(500);
  const send=t=>ws.send(JSON.stringify({t}));
  const errs=[],ps=[];
  for(let i=0;i<3;i++){const c=await b.newContext({...devices['iPhone 13']});
    await c.route('**/*',r=>{const u=r.request().url();if(u.startsWith(B)||u.includes('fonts.g'))return r.continue();
      const f=u.includes('d3@')?'d3/dist/d3.min.js':u.includes('topojson-client')?'topojson-client/dist/topojson-client.min.js':u.includes('world-atlas')?'world-atlas/'+u.split('world-atlas@')[1].split('/').slice(1).join('/'):null;
      if(f)return r.fulfill({body:fs.readFileSync(NM+f),contentType:f.endsWith('json')?'application/json':'text/javascript'});r.abort();});
    const p=await c.newPage();p.on('pageerror',e=>errs.push('p'+i+': '+e.message));
    await p.goto(B+'/?c='+s.code);await p.fill('#name','Equipe'+i);await p.click('#f button');await p.waitForSelector('.pulse');ps.push(p);}
  send('start');
  const n=ST.n;const res=[];
  for(let qi=0;qi<n;qi++){
    await sleep(1500);
    const shown=[];for(const p of ps){const t=await p.$('.tag');shown.push((await p.$('.opt,#ok,#rep'))?'Q':'-'+(t?await t.textContent():''))}
    res.push((qi+1)+':'+shown.join(','));if(qi>=n-2)await ps[0].screenshot({path:'/tmp/claude-0/-home-claude/eba50d8e-007c-55c2-b001-b8cee1fcbf27/scratchpad/last-'+quiz+'-'+(qi+1)+'.png',fullPage:true});
    for(let i=0;i<2;i++){const p=ps[i];const o=await p.$$('.opt');if(o.length)await o[0].click();else if(await p.$('#ok')){const bx=await (await p.$('.fig')).boundingBox();await p.mouse.click(bx.x+bx.width/2,bx.y+bx.height/2);await p.click('#ok')}else if(await p.$('#rep')){await p.fill('#rep','5');await p.click('#f button')}}
    await sleep(300);if(ST.phase==='question')send('reveal');if(process.env.OFF&&qi===n-2){await ps[2].context().setOffline(true);}await sleep(800);send('scores');await sleep(500);send('next');if(process.env.OFF&&qi===n-2){await sleep(25000);await ps[2].context().setOffline(false);await sleep(6000);}
  }
  await sleep(1000);
  console.log(quiz,'n='+n,'final='+ST.phase,res.join(' '),'errs',errs);
  for(const p of ps)await p.context().close();ws.close();
}
await b.close();})().catch(e=>{console.error(e);process.exit(1)});
