// Digging a planted plant out of a restoration zone: the patch clears, the seed comes back, and the stages already opened stay open.
const {helpers}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720}})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  await p.click('text=Debug'); await p.waitForTimeout(250); await p.locator('.row',{hasText:'go to the restoration plot'}).first().click(); await p.waitForTimeout(800); await H.settle();
  await ev(()=>{const S=NQ.S;S.energy=12;S.won=true;S.ride='ute';const c=S.c2;c.unlocked=true;c.prepped=true;c.transformed=false;
    c.cells.forEach(x=>{x.st='planted';x.sp='manuka';x.nights=5;x.weed=0;x.hp=3;});});
  const info=()=>ev(()=>({open:NQ.plotInfo('dry').open,maxOpen:NQ.S.c2.maxOpen,planted:NQ.S.c2.cells.filter(x=>x.st==='planted').length,seeds:NQ.S.seeds.length,st0:NQ.S.c2.cells[0].st}));
  console.log('before',JSON.stringify(await info()));
  await ev(()=>NQ.G.approach(NQ.G.maps.plot.byId('cell0'))); await H.settle();
  await p.locator('.row',{hasText:'Dig it out'}).first().click(); await p.waitForTimeout(300);
  await p.locator('button',{hasText:'Dig it out'}).last().click(); await p.waitForTimeout(500);
  console.log('after dig',JSON.stringify(await info()));
  // wipe all stage 1 plants: stage 2 must stay open
  await ev(()=>{NQ.S.c2.cells.forEach(x=>{x.st='cleared';x.sp=null;});});
  console.log('all dug out',JSON.stringify(await info()));
  console.log(errs.join('|')||'no errors'); await b.close();
})();
