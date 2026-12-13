const {helpers,OUT}=require('./lib.js'); const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await (await b.newContext({viewport:{width:480,height:720}})).newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); const H=helpers(p); const ev=(f,a)=>p.evaluate(f,a);
  await p.goto('http://localhost:8123/index.html?debug'); await p.waitForTimeout(1000); await p.fill('#name-input','T'); await p.click('#start-btn'); await H.settle();
  await ev(()=>{const S=NQ.S;S.stage=8;S.potsOut=true;S.won=true;S.day=5;S.money=1000;S.energy=12;S.tools.loppers=S.tools.silky_saw=S.tools.spray_bottle=true;});
  const dbg=async(label)=>{await p.click('text=Debug');await p.waitForTimeout(250);await p.locator('.row',{hasText:label}).first().click();await p.waitForTimeout(300);};
  await dbg('buy the tank and irrigation'); console.log('after irr debug tickets:',await ev(()=>JSON.stringify(NQ.tix())));
  await dbg('one weed short'); console.log('29:',await ev(()=>[JSON.stringify(NQ.tix()),JSON.stringify(NQ.S.stats.cnt)]));
  await dbg('put weeds on a few pots'); console.log('weeds on pots:',await ev(()=>NQ.S.pots.slice(0,12).filter(q=>q.prob==='moss').length));
  await dbg('take them all away'); console.log('reset:',await ev(()=>[JSON.stringify(NQ.tix()),JSON.stringify(NQ.S.stats.cnt)]));
  await dbg('give all three'); console.log('give:',await ev(()=>[JSON.stringify(NQ.tix()),JSON.stringify(NQ.S.stats.cnt)]));
  console.log(errs.join('|')||'no errors'); await b.close();
})();
