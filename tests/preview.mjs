// Exercise the widget in a simulated MCP host and the actual Geoquizz portal.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export async function verifyUI({html,draft,tool,base}) {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const page=await browser.newPage({viewport:{width:390,height:850}});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on("pageerror", e=>errors.push(e.message));
    await page.exposeFunction("requestTool", (name,args)=>tool(name,args));
    await page.setContent('<iframe width="350" height="780"></iframe>');
    await page.evaluate(({html,draft})=>{
      const frame=document.querySelector("iframe");
      const send=msg=>frame.contentWindow.postMessage({jsonrpc:"2.0",...msg},"*");
      addEventListener("message",async ({data:m})=>{
        if(m.method==="ui/initialize")send({id:m.id,result:{}});
        if(m.method==="ui/notifications/initialized")send({method:"ui/notifications/tool-result",params:{structuredContent:draft}});
        if(m.method==="tools/call")send({id:m.id,result:{structuredContent:await window.requestTool(m.params.name,m.params.arguments)}});
      });
      frame.srcdoc=html;
    },{html,draft});
    const frame=page.frameLocator("iframe");
    await frame.getByText("Capitale du Canada ?").waitFor();
    await frame.locator("#next").click();
    assert.equal(await frame.locator("#count").textContent(),"2 / 5");
    await frame.locator("#prev").click();
    await frame.locator("summary").click();
    assert.equal(await frame.locator("#answer").textContent(),"Ottawa");
    await frame.locator("#edit").click();
    await frame.locator("#promptText").fill("Quelle est la capitale du Canada ?");
    await frame.locator("#save").click();
    await frame.getByText("Brouillon v2",{exact:false}).waitFor();
    await frame.locator("#publish").click();
    await frame.locator("#publish").click();
    await frame.getByText("Prêt à jouer",{exact:false}).waitFor();
    await page.route("**/*",route=>{
      const url=route.request().url();
      if(url.startsWith(base+"/"))return route.continue();
      const file=Object.entries({"d3@":"d3/dist/d3.min.js","topojson-client":"topojson-client/dist/topojson-client.min.js",
        "qrcode-generator":"qrcode-generator/dist/qrcode.js","world-atlas":"world-atlas/countries-50m.json"}).find(([key])=>url.includes(key));
      return file?route.fulfill({body:readFileSync("node_modules/"+file[1]),contentType:file[1].endsWith("json")?"application/json":"text/javascript"}):route.abort();
    });
    await page.setViewportSize({width:1450,height:900});
    await page.goto(base+"/host#"+draft.id);
    await page.fill("#user","prof");await page.fill("#pin","test");await page.click("#f button");
    await page.waitForSelector(".tile:focus");
    assert.equal(await page.getAttribute(".tile:focus","data-q"),draft.id);
    await page.goto(base+"/corrige#"+draft.id);
    await page.getByText("Quelle est la capitale du Canada ?",{exact:false}).first().waitFor();
    assert.equal(await page.locator(".qzh h2").textContent(),draft.title);
    await page.goto(base+"/host#"+draft.id);
    await page.click(".tile:focus");
    await page.waitForSelector(".code");
    assert.deepEqual(errors,[]);
    console.log("Chromium — aperçu, modification, publication, corrigé et lobby OK");
  } finally { await browser.close(); }
}
