// Test local uniquement, sans identité réelle. Chromium via Playwright.
const { chromium }=require("playwright"),assert=require("node:assert/strict");
const base="http://127.0.0.1:8787";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const errors=[];
    const page=async width=>{
      const p=await browser.newPage({viewport:{width,height:880}});
      p.setDefaultTimeout(9000);
      p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
      const lib={"d3@":"d3/dist/d3.min.js","topojson-client":"topojson-client/dist/topojson-client.min.js","qrcode-generator":"qrcode-generator/dist/qrcode.js","world-atlas":"world-atlas/countries-50m.json"};
      await p.route("**/*",route=>{
        const u=route.request().url();
        if(u.startsWith(base+"/"))return route.continue();
        const f=lib[Object.keys(lib).find(key=>u.includes(key))];
        return f?route.fulfill({path:"node_modules/"+f,contentType:f.endsWith(".json")?"application/json":"text/javascript"}):route.abort();
      });
      return p;
    };
    const h=await page(1280),s=await page(390);
    const shot=async name=>{if(process.env.SHOTS)await h.screenshot({path:process.env.SHOTS+"/"+name+".png",fullPage:true})};
    const clickSave=async(p,sel)=>{
      const [file]=await Promise.all([p.waitForEvent("download"),p.click(sel)]);
      return file.path();
    };
    await h.goto(base+"/evaluation");
    await h.fill("#user","prof");await h.fill("#pin","test");await h.click("#f button");
    await h.waitForSelector("#weight");
    assert.equal(await h.inputValue("#weight"),"2");await shot("accueil");
    await h.click('[data-go="essai"]');await h.waitForSelector("#lv");
    const code=await h.evaluate(()=>ST.code);
    await s.goto(base+"/e?c="+code);await s.fill("#first","Test");await s.fill("#last","Essai");await s.fill("#sid","DEMO12345678");await s.click("#f button");
    await h.selectOption("select[data-time]","25");
    await h.waitForFunction(()=>ST.list[0]?.extra===25);
    await h.click('[data-o="start"]');await s.waitForSelector(".dots");
    await s.click('[data-go="'+await s.evaluate(()=>QS.findIndex(q=>q.opts))+'"]');
    await s.context().setOffline(true);
    await s.locator(".opt").first().click();await s.waitForSelector("#network:visible");
    await s.context().setOffline(false);
    await s.waitForFunction(()=>document.querySelector("#sv")?.textContent==="Réponse enregistrée");
    await s.reload();await s.waitForSelector(".dots");
    assert.equal(await s.evaluate(()=>ANS.filter(a=>a!=null).length),1);
    await s.click("#rm2");await s.click("#yes");await s.waitForSelector(".proof");
    const receipt=await s.innerText(".proof code");
    await clickSave(s,"#receipt");
    h.on("dialog",d=>d.accept());
    await h.click('[data-o="close"]');await h.waitForSelector("#excel");
    await shot("bilan");
    assert((await h.evaluate(()=>currentReport.rows[0].receipt))===receipt);
    await h.locator("details.item summary").first().click();await h.locator(".omit").first().check();
    await h.fill("#reason","Test de neutralisation");await h.click("#revise");await h.waitForFunction(()=>currentReport.version===1);
    assert.equal(await h.evaluate(()=>currentReport.n),7);
    const xlsx=await clickSave(h,"#excel");await clickSave(h,"#csv");
    if(process.env.SHOTS)require('node:fs').copyFileSync(xlsx,process.env.SHOTS+"/rapport.xlsx");
    await h.click(".vault summary");
    const pw=require("crypto").randomUUID();
    await h.fill("#pass",pw);await h.fill("#repeat",pw);
    const encrypted=await clickSave(h,"#seal");
    assert(!require("node:fs").readFileSync(encrypted).includes("DEMO12345678"));
    await h.click('[data-o="wipe"]');
    await h.click('summary:has-text("Consulter une archive")');
    await h.setInputFiles("#archiveFile",encrypted);
    await h.fill("#readPassword","incorrect");await h.click("#readArchive");
    await h.waitForSelector("text=Fichier ou phrase secrète incorrecte.");
    await h.fill("#readPassword",pw);await h.click("#readArchive");await h.waitForSelector("#return");
    assert((await h.textContent("#report")).includes(receipt));
    await h.setViewportSize({width:390,height:844});
    await shot("mobile");
    assert.equal(await h.evaluate(()=>document.body.scrollWidth),390);
    assert.deepEqual(errors,[]);
    console.log("Portail, reconnexion, reçu, barème, Excel, archive et relecture OK");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
