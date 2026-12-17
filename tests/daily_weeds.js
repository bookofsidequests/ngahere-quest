// After the Rat King new weeds grow every day (4 in the ngahere, cap 12; 3 in the awa, cap 8). They avoid paths and doorways, and they survive a save and reload.
const {helpers}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({viewport:{width:480,height:720}}); const p=await ctx.newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  const count=(m)=>ev((m)=>NQ.G.maps[m].ents.filter(e=>e.type==='weed'&&!e.dead&&/^sp0\./.test(e.id||'')).length,m);
  console.log('before won, newDay adds:',await ev(()=>{NQ.G.spawnDaily(false);return NQ.G.maps.ngahere.ents.filter(e=>e.type==='weed'&&/^sp0\./.test(e.id||'')).length;}));
  await ev(()=>{NQ.S.won=true;NQ.S.c2.unlocked=true;});
  const r=[];for(let i=0;i<5;i++){await ev(()=>NQ.G.spawnDaily(false));r.push(await count('ngahere'));} console.log('ngahere alive after 5 days (cap 12):',r.join(','));
  // none on paths, doorways or water
  const bad=await ev(()=>{const m=NQ.G.maps.ngahere;return m.ents.filter(e=>e.type==='weed'&&/^sp0\./.test(e.id||'')&&(m.t(e.tx,e.ty)===3||m.t(e.tx,e.ty)===4||m.t(e.tx,e.ty)===NQ.TILE_WATER)).length;}); console.log('on water or gravel:',bad);
  console.log('species:',await ev(()=>JSON.stringify([...new Set(NQ.G.maps.ngahere.ents.filter(e=>e.type==='weed'&&/^sp0\./.test(e.id||'')).map(e=>e.enemy))])));
  // awa
  await ev(()=>{NQ.S.c2.transformed=true;});
  const ra=[];for(let i=0;i<4;i++){await ev(()=>NQ.G.spawnDaily(false));ra.push(await count('awa'));} console.log('awa alive after 4 days (cap 8):',ra.join(','));
  // save and reload
  const n1=await count('ngahere'),n2=await count('awa'); await ev(()=>NQ.save()); await p.reload(); await p.waitForTimeout(1200);
  await p.locator('#cont-btn, #continue-btn, button:has-text("Continue")').first().click(); await H.settle();
  console.log('saved',n1,n2,'after reload',await count('ngahere'),await count('awa'));
  console.log(errs.join('|')||'no errors'); await b.close();
})();
