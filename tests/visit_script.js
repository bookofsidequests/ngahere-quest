// Runs docs/visit-log/apps_script.gs in node with fake Google services: repeat visits inside 20 minutes are skipped, bad ids are refused, and the daily cap stops new rows.
const vm=require('vm'), fs=require('fs'), path=require('path');
let src=fs.readFileSync(path.join(__dirname,'../docs/visit-log/apps_script.gs'),'utf8').replace('DAILY_CAP = 2000','DAILY_CAP = 3');
const rows=[]; const cache={}, props={}; let day='2026-12-17';
const ctx={ console, String, Number, Date, Math, 
  CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v;}})},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperties:o=>Object.assign(props,o)})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheets:()=>[{getLastRow:()=>rows.length,appendRow:r=>rows.push(r)}]})},
  Utilities:{formatDate:(d,tz,f)=>f==='yyyy-MM-dd'?day:'12:00'},
  ContentService:{createTextOutput:s=>s} };
vm.createContext(ctx); vm.runInContext(src,ctx);
const post=(o)=>ctx.doPost({parameter:o});
const res=[];
res.push(post({id:'aaaaaaaaaaaaaaaa',v:'2612170319',m:'touch'}));      // ok
res.push(post({id:'aaaaaaaaaaaaaaaa',v:'2612170319',m:'touch'}));      // repeat
res.push(post({id:'zz',v:'1'}));                                        // bad
res.push(post({id:'bbbbbbbbbbbbbbbb',m:'mouse'}));                      // ok
res.push(post({id:'cccccccccccccccc'}));                                // ok (3rd row)
res.push(post({id:'dddddddddddddddd'}));                                // cap reached
console.log('results:',res.join(','),'| rows (incl header):',rows.length,'| last row:',JSON.stringify(rows[1]));
day='2026-12-18'; for(const k in cache) delete cache[k];
console.log('next day:',post({id:'dddddddddddddddd'}),'| rows:',rows.length);
const ok=res.join(',')==='ok,repeat,bad,ok,ok,full'&&rows.length===5; console.log(ok?'PASS':'FAIL'); process.exit(ok?0:1);
