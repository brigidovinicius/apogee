import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { inspectContent } from "../make-it-fly-current/scripts/security-artifacts.mjs";

// Only the synthetic standalone runtime started by security-smoke.mjs may be used.
export async function browserCheck(url,markers) {
  assert.match(url,/^http:\/\/127\.0\.0\.1:[0-9]+$/);
  const {chromium}=createRequire(import.meta.url)(process.env.APOGEE_BROWSER_TEST_MODULE);
  const browser=await chromium.launch({channel:"chrome",headless:true});
  let checked=0;
  try {
    for (const width of [390,1440]) {
      const context=await browser.newContext({serviceWorkers:"block",viewport:{width,height:900}});
      const failures=new Set();
      const pending=[];
      const inspect=value=>{
        try { inspectContent(value,markers); }
        catch { failures.add(markers.some(m=>value.includes(m))?"marker":"pattern"); }
      };
      await context.route("**/*",async route=>{
        const req=route.request();
        inspect(JSON.stringify([req.url(),req.headers(),req.postData()]));
        if (new URL(req.url()).origin!==url) return route.abort();
        return route.continue();
      });
      context.on("response",res=>{
        inspect(JSON.stringify(res.headers()));
        if([204,304].includes(res.status())||res.status()>=300&&res.status()<400)return;
        if(!/javascript|text|json|xml/.test(res.headers()["content-type"]??""))return;
        pending.push(res.body().then(buffer=>{inspect(buffer.toString());checked++;},()=>{
          failures.add("unreadable "+res.request().resourceType()+" HTTP "+res.status()+
            (res.request().failure()?" network error":" no network error"));
        }));
      });
      const page=await context.newPage();
      const nonces=new Set();
      for (const path of ["/","/membros/entrar","/membros/cadastro","/admin/seguranca"]) {
        const response=await page.goto(url+path,{waitUntil:"load",timeout:25000});
        assert.equal(response.status(),200);
        if(path.startsWith("/admin/"))assert.equal(new URL(page.url()).pathname,"/membros/entrar");
        if(path!=="/"){
          const policy=response.headers()["content-security-policy-report-only"]??"";
          const nonce=policy.match(/'nonce-([^']+)'/)?.[1];
          assert.ok(nonce&&!nonces.has(nonce),"each protected page needs a new nonce");
          nonces.add(nonce);
        }
        inspect(await page.content());
        inspect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.cookie])));
        await page.keyboard.press("Tab");
        await page.waitForLoadState("networkidle",{timeout:10000});
        await Promise.all(pending);
        assert.deepEqual([...failures],[],"browser coverage "+path+" "+[...failures].join(","));
      }
      inspect(JSON.stringify(await context.storageState()));
      await Promise.all(pending);
      assert.deepEqual([...failures],[]);
      await context.close();
    }
    assert.ok(checked>8);
    console.log("Browser check completed",checked);
  } finally { await browser.close(); }
}
