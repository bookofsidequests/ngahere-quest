// Grown forest (the transformed restoration plot): one planted species at a time grows into a seed tree, and those trees can be shaken again every day.
const {helpers}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720}})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  await p.click('text=Debug'); await p.waitForTimeout(250); await p.locator('.row',{hasText:'fill and finish the plot'}).first().click(); await p.waitForTimeout(1200); await H.settle();
  const r=await ev(()=>{const S=NQ.S;S.won=true;const c=S.c2;if(!c.transformed)NQ.G.applyTransform();c.grove=c.grove||[];const trees=()=>NQ.G.maps.plot.ents.filter(e=>e.type==='tree'&&e.grove);
    const out={transformed:c.transformed,speciesPlanted:[...new Set(c.cells.filter(x=>x.st==='planted').map(x=>x.sp))].length};
    // days until every planted species has a tree (random: 70% a day, one species per day, never twice)
    let days=0;while(c.grove.length<out.speciesPlanted&&days<60){NQ.G.newDay();days++;}
    out.daysToAllTrees=days;out.groveTrees=c.grove.length;
    // shake every grove tree, then a new day: are they shakeable again?
    trees().forEach(e=>{e.shaken=true;});NQ.G.newDay();
    const t=trees();out.afterNewDayShakeable=t.filter(e=>!e.shaken).length+' of '+t.length;return out;});
  console.log(JSON.stringify(r));
  console.log(errs.join('|')||'no errors'); await b.close();
})();
