// Browser-level test: fetch() with an explicit Origin would hide browser policy errors.
import { chromium } from "playwright";
import assert from "node:assert/strict";
export async function verifyConsent(base, params, redirect) {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    const callback = page.waitForRequest(r => r.url().startsWith(redirect+"?"));
    await page.goto(base+"/authorize?"+params);
    await page.fill('[name=user]',"prof");
    await page.fill('[name=pin]',"test");
    const posted = page.waitForResponse(r => r.url()===base+"/authorize" && r.request().method()==="POST");
    await page.getByRole("button",{name:"Autoriser"}).click();
    const response=await posted;
    assert.equal(await response.request().headerValue("origin"),base);
    assert.equal(response.status(),303);
    const target = await callback;
    assert.equal(new URL(target.url()).searchParams.get("state"),"xyz");
    console.log("Chromium — consentement OAuth et retour au client OK");
  } finally { await browser.close(); }
}
