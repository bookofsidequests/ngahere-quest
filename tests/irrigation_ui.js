const {helpers,OUT}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720},deviceScaleFactor:2})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  await ev(()=>{const S=NQ.S;S.stage=8;S.potsOut=true;S.won=true;S.day=5;S.money=1000;
    const ids=['mahoe','manuka','kanuka','kowhai','harakeke','hukihuki','kauri','miro','pukatea','tanekaha','titoki','mangeao'];
    S.pots.forEach((q,i)=>{ if(i<12){q.seed=ids[i];q.prog=0;q.germ=false;q.prob=null;q.water=0;q.moist=0;q.hp=3;}}); });
  const money=()=>ev(()=>NQ.S.money);
  // buy tank
  await ev(()=>NQ.G.approach(NQ.G.maps.nursery.byId('orderboard'))); await H.settle();
  await p.locator('.row',{hasText:'Water tank'}).first().click(); await H.settle(); console.log('after tank money',await money(), await ev(()=>JSON.stringify([NQ.S.irr.tank,NQ.S.irr.pipes])));
  await ev(()=>NQ.G.approach(NQ.G.maps.nursery.byId('orderboard'))); await H.settle();
  await p.screenshot({path:OUT+'irr_board.png'});
  await p.locator('.row',{hasText:'Irrigation ($250)'}).first().click(); await H.settle(); console.log('after pipes money',await money(), await ev(()=>JSON.stringify([NQ.S.irr.tank,NQ.S.irr.pipes])));
  // controller
  await ev(()=>NQ.G.approach(NQ.G.maps.nursery.byId('tank'))); await H.settle();
  await p.screenshot({path:OUT+'irr_panel.png'});
  await p.locator('.row',{hasText:'Dry zone'}).first().click(); await p.waitForTimeout(200);
  await p.locator('.row',{hasText:'Every 3 days'}).first().click(); await p.waitForTimeout(300);
  await ev(()=>{NQ.G.maps.nursery.byId('tank')}); console.log('dial',await ev(()=>JSON.stringify(NQ.S.irr.every)));
  // sick pots then spray
  await ev(()=>{NQ.S.pots.forEach((q,i)=>{if(i<12) q.prob=(i%2?'powdery_mildew':'sciarid_fly');});});
  await ev(()=>NQ.G.approach(NQ.G.maps.nursery.byId('tank'))); await H.settle();
  await p.screenshot({path:OUT+'irr_panel2.png'});
  await p.locator('.row',{hasText:'Dry zone: 6 sick'}).first().click();
  await p.waitForTimeout(700); await p.screenshot({path:OUT+'irr_spray1.png'});
  await p.waitForTimeout(900); await p.screenshot({path:OUT+'irr_spray2.png'});
  await H.settle();
  console.log('after spray: sick dry',await ev(()=>NQ.S.pots.slice(0,6).filter(q=>q.prob).length),'sick wet',await ev(()=>NQ.S.pots.slice(6,12).filter(q=>q.prob).length),'safe',await ev(()=>NQ.S.pots.slice(0,6).map(q=>q.safe).join(',')),'money',await money());
  console.log(errs.join('|')||'no errors'); await b.close();
})();
