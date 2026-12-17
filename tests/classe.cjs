// Lancer depuis la racine, uniquement avec une instance locale isolée de Wrangler.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:8787";
const pin = "prof:test";
const all = (items,fn) => Promise.all(items.map(fn));

async function api(operation,body,status=200){
  const res = await fetch(base+"/api/eval/"+operation,{method:"POST",body:JSON.stringify(body)});
  assert.equal(res.status,status,operation);
  return res.json();
}

async function testEvaluation(){
  const allow = Array.from({length:25},(_,i)=>"TEST"+(10000000+i));
  const host = await api("new",{pin,quiz:"essai",mins:10,allow});
  const users = await all(allow,async(sid,i)=>{
    const data = {code:host.code,sid,first:"Test",last:"Groupe"+i};
    return {...data,tok:(await api("join",data)).tok};
  });
  assert.equal((await api("start",host)).list.length,25);
  const copies = await all(users,async u=>{
    const {qs} = await api("poll",{...u,full:true});
    return qs.map(q=>q.type==="clic"?{lat:46,lon:-72}:q.type==="num"?3:q.opts[0]);
  });
  // Une copie invalide ne doit ni écraser les réponses ni fermer le quiz.
  await api("submit",{...users[0],answers:[]},400);
  await all(users,async(u,i)=>{
    const answers = copies[i];
    for (let qi=0;qi<answers.length-1;qi++)await api("answer",{...u,qi,v:answers[qi]});
    const r = await api("submit",{...u,answers});
    assert(r.done && r.confirmed);
    assert.equal(r.nans,8);
    await api("answer",{...u,qi:0,v:null});
    await api("submit",{...u,answers:answers.map(()=>null)});
  });
  await api("close",host);
  const {rows} = await api("export",host);
  assert.equal(rows.filter(r=>r.done && r.nans===8).length,25);
  console.log("25 copies complètes, remises répétées sans écrasement");
}

async function testClass(){
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  const errors = [];
  async function page(host=false){
    const viewport = host?{width:1280,height:720}:{width:390,height:844};
    const p = await browser.newPage({viewport,hasTouch:!host,isMobile:!host});
    p.setDefaultTimeout(26000);
    p.on("pageerror",e=>errors.push(e.message));
    const assets = {"d3@":"d3/dist/d3.min.js","topojson-client":"topojson-client/dist/topojson-client.min.js",
      "qrcode-generator":"qrcode-generator/dist/qrcode.js","world-atlas":"world-atlas/countries-50m.json"};
    await p.route("**/*",r=>{
      const url=r.request().url();
      if(url.startsWith(base+"/"))return r.continue();
      const f=assets[Object.keys(assets).find(k=>url.includes(k))];
      return f?r.fulfill({path:"node_modules/"+f,contentType:f.endsWith(".json")?"application/json":"text/javascript"}):r.abort();
    });
    return p;
  }
  try {
    const host = await api("new",{pin,quiz:"essai",mins:10});
    await api("start",host);
    const p = await page();
    await p.goto(base+"/e?c="+host.code);
    await p.fill("#first","Test");await p.fill("#last","Retard");await p.fill("#sid","TEST10000001");
    await p.click("#f button");await p.waitForSelector(".dots");
    const idx = await p.evaluate(()=>QS.findIndex(q=>q.opts));
    await p.click('[data-go="'+idx+'"]');
    let release;
    const blocked=new Promise(resolve=>{release=resolve});
    await p.route("**/api/eval/answer",async r=>{await blocked;await r.continue()});
    const done=p.waitForResponse(r=>r.url().endsWith("/answer"));
    await p.locator(".opt").first().click();
    await p.click("#rm2");await p.click("#yes");await p.waitForSelector("text=Quiz remis");
    release();await done;
    assert.equal((await api("export",host)).rows[0].nans,1);
    await p.close();
    console.log("Remise avant la fin de la sauvegarde réussie");

    const h=await page(true);
    await h.goto(base+"/host");await h.fill("#user","prof");await h.fill("#pin","test");
    await h.click("#f button");await h.click('[data-q="bases"]');
    const code=(await h.innerText(".code")).trim();
    const ps=await all(Array.from({length:25}),async(_,i)=>{
      const phone=await page();
      await phone.goto(base+"/?c="+code);
      await phone.fill("#name","Cartographes "+(i+1));
      return phone;
    });
    await all(ps,t=>t.click("#f button"));await all(ps,t=>t.waitForSelector(".pulse"));
    await h.waitForFunction(()=>ST.players.length===25);
    const box=await h.locator("#go").boundingBox();
    assert(box.y+box.height<=720);
    const totals={},ids=await all(ps,t=>t.evaluate(()=>pid));
    assert.equal(new Set(ids).size,25);
    await h.click("#go");
    for(let i=0;i<10;i++){
      await h.waitForSelector("#tm");await all(ps,t=>t.waitForSelector(".play h2"));
      if(i===0){
        await ps[0].tap(".enlarge");await ps[0].tap("#map");await ps[0].tap(".tools button:last-child");
        await ps[0].waitForSelector("#ok:enabled");
      }
      if(i===2){
        await all(ps.slice(0,5),t=>t.reload());await all(ps.slice(0,5),t=>t.waitForSelector("#rep"));
        assert.deepEqual(await all(ps,t=>t.evaluate(()=>pid)),ids);
      }
      await all(ps,async(t,j)=>{
        if([0,1,4,8].includes(i)){await t.tap("#map");await t.tap("#ok")}
        else if([2,6].includes(i)){await t.fill("#rep",i===2?"3":"250 000");await t.tap("#f button")}
        else await t.locator(".opt").nth(j%4).tap();
      });
      await h.waitForSelector(".sol");await all(ps,t=>t.waitForSelector(".res"));
      const players=await h.evaluate(()=>ST.players);
      assert.equal(players.length,25);
      for(const pl of players){
        assert(pl.answered && pl.last);
        totals[pl.pid]=(totals[pl.pid]||0)+pl.last.pts;
        assert.equal(totals[pl.pid],pl.score);
      }
      await h.click("#nx");await h.waitForSelector(".board");await h.click("#nx");
    }
    await h.waitForSelector(".podium");await all(ps,t=>t.waitForSelector(".rank"));
    const final=await h.evaluate(()=>ST.players);
    await all(ps,async(t,i)=>assert.equal(parseInt(await t.innerText(".rank")),final.findIndex(pl=>pl.pid===ids[i])+1));
    await h.reload();await h.click("#stats");
    assert.equal(await h.locator(".report details").count(),10);
    assert.equal(await h.evaluate(()=>ST.summary.reduce((n,r)=>n+r.answered,0)),250);
    await h.click(".report button");await h.click("#ranks");
    assert.equal(await h.locator(".report li").count(),25);
    assert.deepEqual(errors,[]);
    console.log("25 appareils, 250 réponses, zoom, 5 reconnexions, rangs et bilan vérifiés");
  } finally { await browser.close() }
}
testEvaluation().then(testClass).catch(e=>{console.error(e);process.exitCode=1});
