const { chromium } = require('playwright');
const path=require('path'), fs=require('fs');
const OUT=path.join(__dirname,'shots')+path.sep; fs.mkdirSync(OUT,{recursive:true});   // screenshots land in tests/shots (not committed)
exports.OUT=OUT;
exports.launch = async (w=390,h=844,dsf=2)=>{
  const b = await chromium.launch();
  const ctx = await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dsf,hasTouch:true,isMobile:true});
  const p = await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{if(['error','warning'].includes(m.type()))errs.push(m.type()+' '+m.text())});
  await p.goto('http://localhost:8123/index.html'); await p.waitForTimeout(1200);
  return {b,p,errs};
};
exports.helpers = (p)=>({
  async settle(max=60){
    for(let i=0;i<max;i++){
      const st = await p.evaluate(()=>{
        const vis=id=>{const e=document.getElementById(id);return e&&!e.hidden};
        return {dlg:vis('dialog'),bat:vis('battle'),menu:document.getElementById('b-menu').children.length,modal:vis('modal'),busy:NQ.G.busy,path:NQ.G.player.path.length, fade:document.getElementById('fade').classList.contains('on')};
      });
      if(st.dlg){await p.click('#dialog',{force:true});await p.waitForTimeout(60);continue;}
      if(st.bat && st.menu===0){await p.click('#b-msg',{force:true});await p.waitForTimeout(60);continue;}
      if(st.bat||st.modal){return st;}
      if(st.busy||st.path||st.fade){await p.waitForTimeout(120);continue;}
      return st;
    }
  },
  async tapWorld(x,y){
    const pt = await p.evaluate(([x,y])=>{const G=NQ.G,r=document.getElementById('game').getBoundingClientRect();const dpr=devicePixelRatio;return {x:(x-G.cam.x)*G.Z/dpr+r.left,y:(y-G.cam.y)*G.Z/dpr+r.top};},[x,y]);
    await p.mouse.click(pt.x,pt.y);
  },
  async go(map,id){ await p.evaluate(([map,id])=>{const e=NQ.G.maps[map].byId(id);NQ.G.approach(e);},[map,id]); },
  async tapEnt(map,id){
    const pos = await p.evaluate(([map,id])=>{const e=NQ.G.maps[map].byId(id);const im=NQ.IMG[e.type==='tree'?'objects/tree_'+e.seed+'_0':(e.img||'objects/log')];const h=im?Math.min(im.height,60):30;return {x:e.x,y:e.y-h/2};},[map,id]);
    await this.tapWorld(pos.x,pos.y);
  },
  async battleBtn(label){ await p.locator('#b-menu .row',{hasText:label}).first().click(); },
  async S(){return p.evaluate(()=>JSON.parse(JSON.stringify({stage:NQ.S.stage,map:NQ.S.map,tools:NQ.S.tools,seeds:NQ.S.seeds,day:NQ.S.day,got:NQ.S.got,stats:NQ.S.stats,spotted:NQ.S.spotted,buffs:NQ.S.buffs})));}
});
