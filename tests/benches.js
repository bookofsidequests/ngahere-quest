const {helpers,OUT}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720},deviceScaleFactor:1})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  await ev(()=>{const S=NQ.S;S.stage=8;S.potsOut=true;S.won=true;S.day=5;S.money=2000;});
  const vis=()=>ev(()=>NQ.G.maps.nursery.ents.filter(e=>e.type==='pot'&&!(e.hidden&&e.hidden())).length);
  const board=async()=>{await ev(()=>NQ.G.approach(NQ.G.maps.nursery.byId('orderboard'))); await H.settle();};
  console.log('pots visible at start',await vis(),'(want 12)');
  await board(); console.log('bench rows disabled before irrigation:',await p.locator('.row.disabled,.row[disabled]',{hasText:'Bench step'}).count()); await p.keyboard.press('Escape'); await H.settle();
  await ev(()=>{NQ.S.irr={tank:true,pipes:true,every:{dry:3,wet:1,shade:2},cnt:{dry:0,wet:0,shade:0},last:{}};});
  await board(); await p.locator('.row',{hasText:'Bench step 2'}).first().click({force:true}).catch(()=>{}); await H.settle();
  console.log('step 2 before step 1 bought?',await ev(()=>NQ.S.benches|0),'(want 0)');
  await board(); await p.locator('.row',{hasText:'Bench step 1'}).first().click(); await H.settle();
  console.log('after step 1: benches',await ev(()=>NQ.S.benches),'money',await ev(()=>NQ.S.money),'pots visible',await vis(),'(want 16)','pots length',await ev(()=>NQ.S.pots.length));
  await board(); await p.locator('.row',{hasText:'Bench step 2'}).first().click(); await H.settle();
  console.log('after step 2: benches',await ev(()=>NQ.S.benches),'money',await ev(()=>NQ.S.money),'pots visible',await vis(),'(want 20)');
  // plant in a new pot, run nights, check moisture follows its zone
  await ev(()=>{const S=NQ.S; S.seeds=['manuka','harakeke']; S.pots[20].seed='manuka';S.pots[20].hp=3; S.pots[22].seed='harakeke';S.pots[22].hp=3;});
  await ev(()=>NQ.G.processNight()); await H.settle();
  console.log('moist 20 (dry),22 (wet):',await ev(()=>[NQ.S.pots[20].moist,NQ.S.pots[22].moist,NQ.S.pots[20].prog,NQ.S.pots[22].prog].join(',')));
  await ev(()=>{NQ.S.pots[24].seed='kowhai';NQ.S.pots[24].germ=true;}); await ev(()=>{NQ.G.cam.x=0;NQ.G.cam.y=0;});
  await p.screenshot({path:OUT+'benches.png'});
  // old-save safety: 12 pots, no benches
  const ok=await ev(()=>{const S=NQ.S; const keep=S.pots.slice(); S.pots=S.pots.slice(0,12); S.benches=0; try{NQ.G.processNight();return 'night ok, visible '+NQ.G.maps.nursery.ents.filter(e=>e.type==='pot'&&!(e.hidden&&e.hidden())).length;}catch(e){return 'ERR '+e.message;}});
  console.log('old save style:',ok);
  console.log(errs.join('|')||'no errors'); await b.close();
})();
