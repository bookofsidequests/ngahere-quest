// Digging a planted plant out of a restoration zone: pot it up (worth more the longer it was in the ground, up to x1.5) or keep the seed.
// The patch clears, and the stages already opened stay open.
const {helpers}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720}})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  await p.click('text=Debug'); await p.waitForTimeout(250); await p.locator('.row',{hasText:'go to the restoration plot'}).first().click(); await p.waitForTimeout(800); await H.settle();
  await ev(()=>{const S=NQ.S;S.energy=12;S.won=true;S.ride='ute';S.potsOut=true;S.stage=8;S.pots.forEach((q,i)=>{if(i<12){q.seed=null;q.germ=false;q.prob=null;}});
    const c=S.c2;c.unlocked=true;c.prepped=true;c.transformed=false;c.cells.forEach((x,i)=>{x.st='planted';x.sp='manuka';x.nights=[0,1,3,5,8][i%5]>=0?[0,1,3,5,8][i%5]:0;x.weed=0;x.hp=3;});});
  const info=()=>ev(()=>({open:NQ.plotInfo('dry').open,maxOpen:NQ.S.c2.maxOpen,planted:NQ.S.c2.cells.filter(x=>x.st==='planted').length,seeds:NQ.S.seeds.length,pot0:NQ.S.pots[0].seed?[NQ.S.pots[0].seed,NQ.S.pots[0].germ,NQ.S.pots[0].bonus]:null}));
  console.log('before',JSON.stringify(await info()));
  // cell 4 has 8 nights (a grown plant): pot it up
  await ev(()=>NQ.G.approach(NQ.G.maps.plot.byId('cell4'))); await H.settle();
  await p.locator('.row',{hasText:'Dig it out'}).first().click(); await p.waitForTimeout(300);
  console.log('menu:',(await p.locator('.row',{hasText:'pot it up'}).first().innerText()).replace(/\n/g,' | '));
  await p.locator('.row',{hasText:'pot it up'}).first().click(); await p.waitForTimeout(500);
  console.log('after pot up',JSON.stringify(await info()));
  // cell 0 has 0 nights (a seedling): keep the seed
  await ev(()=>NQ.G.approach(NQ.G.maps.plot.byId('cell0'))); await H.settle();
  await p.locator('.row',{hasText:'Dig it out'}).first().click(); await p.waitForTimeout(300);
  await p.locator('.row',{hasText:'keep the seed'}).first().click(); await p.waitForTimeout(500);
  console.log('after keep seed',JSON.stringify(await info()));
  // sell the potted plant: $6 x 1.5 = $9
  await ev(()=>{NQ.G.map=NQ.G.maps.nursery;NQ.S.map='nursery';NQ.S.money=0;});
  await ev(()=>NQ.G.approach(NQ.G.maps.nursery.byId('pot0'))); await H.settle();
  const sell=await p.locator('.row',{hasText:'Sell for'}).first().innerText(); console.log('sell row:',sell.replace(/\n/g,' | '));
  await p.locator('.row',{hasText:'Sell for'}).first().click(); await p.waitForTimeout(500); await H.settle();
  console.log('money after sale',await ev(()=>NQ.S.money),'pot0',await ev(()=>JSON.stringify([NQ.S.pots[0].seed,NQ.S.pots[0].bonus])));
  // every stage 1 plant gone: stage 2 stays open
  await ev(()=>{NQ.S.c2.cells.forEach(x=>{x.st='cleared';x.sp=null;});});
  console.log('all dug out',JSON.stringify(await info()));
  console.log(errs.join('|')||'no errors'); await b.close();
})();
