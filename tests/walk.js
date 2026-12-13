const {helpers,OUT}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:640},deviceScaleFactor:3})).newPage(); p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); const H=helpers(p);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  const seen=new Set();
  await p.evaluate(()=>{const P=NQ.G.player;NQ.G.approach&&0;});
  const pos=await p.evaluate(()=>({x:NQ.G.player.x,y:NQ.G.player.y}));
  await H.tapWorld(pos.x+110,pos.y);
  for(let i=0;i<8;i++){await p.waitForTimeout(110);seen.add(await p.evaluate(()=>Math.floor(NQ.G.player.anim*2)%8));if(i==3)await p.screenshot({path:OUT+'ranger_walk.png',clip:{x:90,y:200,width:300,height:240}});}
  console.log([...seen].sort().join(','), errs.join('|')||'no errors'); await b.close();
})();
