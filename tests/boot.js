const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:420,height:760}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('http://localhost:8123/?debug');await p.waitForTimeout(2500);
const t=await p.evaluate(()=>[Object.keys(NQ.IMG).filter(k=>k.includes('ranger/')).length, document.title]);console.log(t);
await p.screenshot({path:'shots/ranger0.png'});
await p.evaluate(()=>{});console.log(errs.join('|')||'no errors');await b.close()})()
