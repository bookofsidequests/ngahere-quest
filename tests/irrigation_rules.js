const {helpers}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:700}})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  const out=await ev(()=>{const S=NQ.S;S.stage=8;S.potsOut=true;S.day=5;
    Object.keys(NQ.TIER).forEach(k=>NQ.TIER[k].germ=99);
    const ids=['mahoe','manuka','kanuka','kowhai','harakeke','hukihuki','kauri','miro','pukatea','tanekaha','titoki','mangeao'];
    S.pots.forEach((q,i)=>{ if(i<12){q.seed=ids[i];q.prog=0;q.germ=false;q.prob=null;q.water=0;q.moist=0;q.hp=3;}});
    S.irr={tank:true,pipes:true,every:{dry:3,wet:1,shade:2},cnt:{dry:0,wet:0,shade:0},last:{}};
    const res={};
    function run(label,every,n){S.irr.every=every;S.irr.cnt={dry:0,wet:0,shade:0};S.pots.forEach(q=>{q.prog=0;q.moist=0;q.prob=null;q.hp=3;});const msgs=[];
      for(let i=0;i<n;i++){S.traps=[true,true,true,true];const r=NQ.G.processNight();S.pots.forEach(q=>{q.prob=null;});r.forEach(x=>{if(/Dry zone|Wet zone|Shade house/.test(x))msgs.push(x.slice(0,70));});}
      res[label]={prog:S.pots.slice(0,12).map(q=>q.prog).join(','),last:JSON.stringify(S.irr.last),msgs:msgs.slice(0,4)};}
    run('best d3 w1',{dry:3,wet:1,shade:2},8);
    run('d4 w2 (thirsty)',{dry:4,wet:2,shade:2},8);
    run('d1 w1 (soggy)',{dry:1,wet:1,shade:2},6);
    run('off',{dry:0,wet:0,shade:0},3);
    return res;});
  console.log(JSON.stringify(out,null,1)); console.log(errs.join('|')||'no errors'); await b.close();
})();
