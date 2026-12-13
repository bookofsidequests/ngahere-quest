const {helpers,OUT}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720}})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  await ev(()=>{const S=NQ.S;S.stage=8;S.potsOut=true;S.won=true;S.day=5;S.money=1000;S.energy=12;S.maxEnergy=12;Object.keys(S.tools).length;S.tools.spray_bottle=S.tools.weed_eater=S.tools.loppers=S.tools.silky_saw=S.tools.baking_soda=S.tools.gel=true;
    S.irr={tank:true,pipes:true,every:{dry:3,wet:1,shade:2},cnt:{dry:0,wet:0,shade:0},last:{}};
    S.pots.forEach((q,i)=>{if(i<12){q.seed='manuka';q.prob=(i%2?'powdery_mildew':'sciarid_fly');}});});
  const run=async(enemy,actions)=>{ await ev((e)=>{window.__res=null;NQ.startBattle(e,{bg:'tiles/mulch_floor'}).then(r=>window.__res=r);},enemy);
    for(let i=0;i<80;i++){ await p.waitForTimeout(150); const done=await ev(()=>window.__res); if(done) return done;
      const st=await ev(()=>({menu:document.getElementById('b-menu').children.length}));
      if(st.menu===0){await p.click('#b-msg',{force:true}).catch(()=>{});continue;}
      let clicked=false; for(const a of actions){const loc=p.locator('#b-menu .row',{hasText:a}).first(); if(await loc.count() && await loc.isEnabled()){await loc.click();clicked=true;break;}}
      if(!clicked) await p.locator('#b-menu .row').first().click();
    } return 'timeout'; };
  const cnt=()=>ev(()=>JSON.stringify([NQ.tix(),NQ.S.stats.cnt]));
  let r=await run('moss',['by hand']); await ev((r)=>{NQ.G.countWeeds(r);},r); console.log('by hand ->',JSON.stringify(r.uses),await cnt());
  r=await run('moss',['Baking soda']); await ev((r)=>{NQ.G.countWeeds(r);},r); console.log('baking soda ->',JSON.stringify(r.uses),await cnt());
  r=await run('moss',['Loppers']); await ev((r)=>{NQ.G.countWeeds(r);},r); console.log('loppers ->',JSON.stringify(r.uses),await cnt());
  // plot clear
  await ev(()=>{NQ.G.bumpTicket('wet',1);}); console.log('plot clear counts 1 ->',await cnt());
  // one short each, then earn
  await ev(()=>{const c=NQ.S.stats.cnt;c.dry=29;c.wet=49;c.shade=79;});
  await ev(()=>{NQ.G.countWeeds({hand:true,uses:{hand:1,loppers:1,baking_soda:1}});}); for(let i=0;i<4;i++){await p.waitForTimeout(300);await H.settle();}
  console.log('earned:',await cnt());
  // controller: spray rows state
  await ev(()=>{NQ.S.tickets.wet=false;}); await ev(()=>NQ.G.approach(NQ.G.maps.nursery.byId('tank'))); await H.settle();
  console.log('dry row disabled:',await p.locator('.row',{hasText:'Dry zone: 6 sick'}).first().isDisabled(),'wet row disabled:',await p.locator('.row',{hasText:'Wet zone: 6 sick'}).first().isDisabled());
  console.log((await p.locator('.row',{hasText:'Wet zone: 6 sick'}).first().innerText()).replace(/\n/g,' | '));
  console.log(errs.join('|')||'no errors'); await b.close();
})();
