const {helpers}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const p=await (await b.newContext({viewport:{width:480,height:720}})).newPage();p.on('pageerror',e=>errs.push(e.message));const H=helpers(p);const ev=(f)=>p.evaluate(f);
await p.goto('http://localhost:8123/index.html?debug');await p.waitForTimeout(900);await p.fill('#name-input','T');await p.click('#start-btn');await H.settle();
const out=await ev(()=>{const S=NQ.S;S.stage=8;S.potsOut=true;S.day=5;S.irr={tank:true,pipes:true,every:{dry:3,wet:1,shade:2},cnt:{dry:0,wet:0,shade:0},last:{}};
 S.pots.forEach((q,i)=>{if(i<6){q.seed='manuka';q.prob=(i%2?'powdery_mildew':'sciarid_fly');}});
 const r1=NQ.G.processNight().filter(x=>/pressure/i.test(x));
 NQ.tix();NQ.S.tickets.dry=true;S.pots.forEach((q,i)=>{if(i<6){q.seed='manuka';q.prob=(i%2?'powdery_mildew':'sciarid_fly');}});
 const r2=NQ.G.processNight().filter(x=>/pressure/i.test(x));return {locked:r1,unlocked:r2};});
console.log(JSON.stringify(out,null,1));console.log(errs.join('|')||'no errors');await b.close();})();
