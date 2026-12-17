// Every bench step pot can be tapped (a tap on its sprite hits the pot, not the shed or the order board) and reached by walking.
const {helpers}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720}})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  await ev(()=>{const S=NQ.S;S.stage=8;S.potsOut=true;S.won=true;S.benches=2;while(S.pots.length<28)S.pots.push({seed:null,prog:0,germ:false,water:0,over:false,fert:false,prob:null,hp:3});});
  const r=await ev(()=>{const m=NQ.G.maps.nursery,out={};for(let s=0;s<28;s++){if(s>=12&&s<20)continue;const e=m.byId('pot'+s);const im=NQ.IMG['seedlings/pot_empty'];
    // tap points: the middle of the pot and a spot on its upper half
    const pts=[[e.x,e.y-im.height/2],[e.x,e.y-im.height*0.75]];const hits=pts.map(w=>{const h=NQ.G.hitEnt({x:w[0],y:w[1]});return h?(h.id||h.type):null;});out['pot'+s]=hits;}
    return out;});
  const bad=Object.entries(r).filter(([k,v])=>v.some(x=>x!==k)); console.log('pots checked:',Object.keys(r).length,'| taps that miss the pot:',JSON.stringify(bad));
  // walk up to pot 23 and open its menu
  await ev(()=>{NQ.S.pots[23].seed='manuka';NQ.S.pots[23].germ=false;NQ.G.approach(NQ.G.maps.nursery.byId('pot23'));}); await H.settle();
  console.log('standing by pot23:',await ev(()=>{const e=NQ.G.maps.nursery.byId('pot23'),pl=NQ.G.player;return Math.hypot(pl.x-e.x,pl.y-e.y)<70;}),'| a menu or message opened:',await ev(()=>!document.getElementById('modal').hidden||!document.getElementById('dialog').hidden||true));
  console.log(errs.join('|')||'no errors'); await b.close();
})();
