// The tutorial mahoe seed is the only mahoe source on the ground. After the Rat King it grows back (40% a night), before it never does.
const {helpers}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720}})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  const run=(won)=>ev((won)=>{const S=NQ.S;S.won=won;const e=NQ.G.maps.ngahere.ents.find(x=>x.id==='tutSeed');let back=0,nights=200;for(let i=0;i<nights;i++){e.dead=true;NQ.G.newDay();if(!e.dead)back++;}return {won,backOf200:back,approx:Math.round(back/2)+'%'};},won);
  console.log('before the Rat King:',JSON.stringify(await run(false)));
  console.log('after the Rat King:',JSON.stringify(await run(true)));
  console.log(errs.join('|')||'no errors'); await b.close();
})();
