// The title screen "new version" banner: hidden when up to date or offline, shown when version.json is newer, and Update now reloads with a fresh address.
const { chromium } = require('playwright');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const open=async(handler)=>{const ctx=await b.newContext({viewport:{width:420,height:800},deviceScaleFactor:2});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    if(handler) await p.route('**/version.json*',handler); await p.goto('http://localhost:8123/index.html');await p.waitForTimeout(1300);return p;};
  const vis=async(p)=>p.evaluate(()=>!document.getElementById('update-banner').hidden);
  let p=await open(null); console.log('same version, banner shown:',await vis(p)); await p.context().close();
  p=await open(r=>r.fulfill({json:{v:'9999999999'}})); console.log('newer version, banner shown:',await vis(p));
  await p.screenshot({path:'shots/update_banner.png'});
  await p.click('#update-btn'); await p.waitForTimeout(1200); console.log('after Update now url:',p.url().replace('http://localhost:8123',''),'banner shown:',await vis(p)); await p.context().close();
  p=await open(r=>r.abort()); console.log('offline, banner shown:',await vis(p)); await p.context().close();
  p=await open(r=>r.fulfill({json:{v:'1000000000'}})); console.log('older version file, banner shown:',await vis(p)); await p.context().close();
  console.log(errs.join('|')||'no errors'); await b.close();
})();
