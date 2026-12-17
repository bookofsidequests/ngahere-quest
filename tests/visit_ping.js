// The anonymous visit log: off while N.VISIT_URL is empty, and when on it sends one POST per visit with a random device id (same id on later visits), the version and touch or mouse.
const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[]; const URL='https://visit.test/log';
  async function page(ctx, {url, set}) {
    const p=await ctx.newPage(); const hits=[]; p.on('pageerror',e=>errs.push(e.message));
    if(set) await p.route('**/js/game.js*', async r=>{ const res=await r.fetch(); let t=await res.text(); t=t.replace(/N\.VISIT_URL = '[^']*'/,"N.VISIT_URL = '"+(set==='empty'?'':URL)+"'"); r.fulfill({response:res,body:t}); });
    await p.route('https://visit.test/**', r=>{ hits.push(r.request().postData()); r.fulfill({status:200,body:'ok'}); });
    await p.goto(url||'http://localhost:8123/index.html'); await p.waitForTimeout(1200); return {p,hits};
  }
  // 1. off by default
  let ctx=await b.newContext({viewport:{width:420,height:800}}); let r=await page(ctx,{set:'empty'}); console.log('default (no URL): pings',r.hits.length,'| note shown:',await r.p.evaluate(()=>!document.getElementById('visit-note').hidden)); await ctx.close();
  // 2. on: one ping, then a reload in the same tab does not ping again, a new visit (new tab) reuses the same id
  ctx=await b.newContext({viewport:{width:420,height:800}}); r=await page(ctx,{set:true});
  console.log('with URL: pings',r.hits.length,'| body:',r.hits[0]); const id1=(new URLSearchParams(r.hits[0])).get('id');
  console.log('note shown:',await r.p.evaluate(()=>!document.getElementById('visit-note').hidden),'| id looks right:',/^[0-9a-f]{16}$/.test(id1));
  await r.p.reload(); await r.p.waitForTimeout(1200); console.log('after reload in same tab: pings now',r.hits.length);
  await r.p.close(); const r2=await page(ctx,{set:true}); const id2=r2.hits[0]&&(new URLSearchParams(r2.hits[0])).get('id'); console.log('new visit (new tab): pings',r2.hits.length,'same id:',id1===id2); await ctx.close();
  // 2b. ?visitcheck shows what the log is doing on the title screen
  ctx=await b.newContext({viewport:{width:420,height:800}}); r=await page(ctx,{set:true,url:'http://localhost:8123/index.html?visitcheck'}); console.log('visitcheck text:',await r.p.evaluate(()=>document.getElementById('visit-note').textContent),'| pings',r.hits.length); await ctx.close();
  ctx=await b.newContext({viewport:{width:420,height:800}}); r=await page(ctx,{set:'empty',url:'http://localhost:8123/index.html?visitcheck'}); console.log('visitcheck with no address:',await r.p.evaluate(()=>document.getElementById('visit-note').textContent)); await ctx.close();
  // 3. debug mode never pings
  ctx=await b.newContext(); r=await page(ctx,{set:true,url:'http://localhost:8123/index.html?debug'}); console.log('debug: pings',r.hits.length); await ctx.close();
  // 4. Do Not Track
  ctx=await b.newContext({extraHTTPHeaders:{}}); const p4=await ctx.newPage(); await p4.addInitScript(()=>{Object.defineProperty(navigator,'doNotTrack',{get:()=>'1'});}); const h4=[]; await p4.route('**/js/game.js*', async rt=>{const res=await rt.fetch();let t=await res.text();t=t.replace(/N\.VISIT_URL = '[^']*'/,"N.VISIT_URL = '"+URL+"'");rt.fulfill({response:res,body:t});}); await p4.route('https://visit.test/**',rt=>{h4.push(1);rt.fulfill({status:200,body:'ok'});}); await p4.goto('http://localhost:8123/index.html'); await p4.waitForTimeout(1000); console.log('Do Not Track: pings',h4.length); await ctx.close();
  console.log(errs.join('|')||'no errors'); await b.close();
})();
