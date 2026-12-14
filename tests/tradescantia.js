const {helpers,OUT}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720},deviceScaleFactor:1})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{if(['error','warning'].includes(m.type()))errs.push(m.text())}); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  console.log('enemies:',await ev(()=>['tradescantia','blackberry','barberry'].map(k=>k+':'+(NQ.ENEMIES[k]?NQ.ENEMIES[k].name+'/'+NQ.ENEMIES[k].sprite:'none')).join(' ')));
  console.log('sprites loaded:',await ev(()=>['weeds/tradescantia','weeds/tradescantia_small','weeds/blackberry'].map(k=>!!NQ.IMG[k]).join(',')));
  console.log('ngahere weeds:',await ev(()=>{const m=NQ.G.maps.ngahere;const c={};m.ents.filter(e=>e.type==='weed').forEach(e=>c[e.enemy]=(c[e.enemy]||0)+1);return JSON.stringify(c)}));
  console.log('foes total (want 19):',await ev(()=>NQ.kingProgress().foesTotal));
  await ev(()=>{NQ.S.tools.hand=true; NQ.S.stage=8; NQ.S.potsOut=true; NQ.G.go&&0;});
  console.log(errs.join('|')||'no errors'); await b.close();
})();
