const P=require('../js/puzzle.js');
const L=[
// round 1: the reed maze. Stoats start bottom right, the tunnel is top left. P is you.
[
"################",
"#T.....#.......#",
"#.####.#.#####.#",
"#.#....#.#...#.#",
"#.#.####.#.#.#.#",
"#.#......#.#...#",
"#.########.#####",
"#..........#.SS#",
"#.######.###...#",
"#P.....R.......#",
"################"],
// round 2: two tunnels, a fence gap, and the cat
[
"################",
"#T..R......R..T#",
"#.#.####.##.#..#",
"#.#......#..#..#",
"#.####.#.#.##.##",
"#......#...S...#",
"#.####.##.####.#",
"#.#..#..C..#S..#",
"#.#..####.##.#.#",
"#P.............#",
"################"],
// round 3: the Queen
[
"################",
"#T.R....R.....T#",
"#..#.####.###..#",
"#.##.#..#.#....#",
"#....#.##.#.##.#",
"#.####.#..#.#..#",
"#......#.##.#.##",
"#.####.#.Q#.S..#",
"#.#..#...##.S#.#",
"#P.....R.......#",
"################"]
];
function parse(rows){const h=rows.length,w=rows[0].length,info={stoats:[],queen:null,cat:null,traps:[],start:null};
 const blocked=(x,y)=>{if(x<0||y<0||x>=w||y>=h)return true;const c=rows[y][x];return c==='#'||c==='R'||c==='~';};
 rows.forEach((r,y)=>[...r].forEach((c,x)=>{if(c==='S')info.stoats.push([x,y]);if(c==='Q')info.queen=[x,y];if(c==='C')info.cat=[x,y];if(c==='T')info.traps.push([x,y]);if(c==='P')info.start=[x,y];}));
 return {w,h,blocked,info};}
function bot(i,inv){const {w,h,blocked,info}=parse(L[i]);P.rng=()=>0.99;
 let s=P.init({w,h,blocked,traps:info.traps,stoats:info.stoats,queen:info.queen,cat:info.cat,inv});
 function path(from,to){const key=(x,y)=>x+','+y,q=[from.slice()],prev={};prev[key(...from)]=null;for(let k=0;k<q.length;k++){const [x,y]=q[k];if(x===to[0]&&y===to[1])break;for(const d of [[0,-1],[1,0],[0,1],[-1,0]]){const nx=x+d[0],ny=y+d[1];if(blocked(nx,ny)||prev[key(nx,ny)]!==undefined)continue;prev[key(nx,ny)]=[x,y];q.push([nx,ny]);}}
  const out=[];let c=to;if(prev[key(...to)]===undefined)return null;while(c){out.unshift(c);c=prev[key(c[0],c[1])];}return out;}
 let used=0,turns=0;
 while(P.status(s)==='play'&&!s.lost&&turns<300){
  const alive=s.units.filter(u=>u.alive); if(!alive.length)break;
  // choose the unit closest (by path) to a trap, lead it
  let best=null;for(const u of alive){for(const t of s.traps){const pth=path([u.x,u.y],t);if(pth&&(!best||pth.length<best.p.length))best={u,p:pth};}}
  if(!best){return {i,err:'unreachable'};}
  const lead=best.u,pth=best.p;
  const has=s.lures.some(l=>Math.abs(l[0]-lead.x)+Math.abs(l[1]-lead.y)<=5);
  if(!has){let tgt=null;for(let k=Math.min(5,pth.length-1);k>=1;k--){if(Math.abs(pth[k][0]-lead.x)+Math.abs(pth[k][1]-lead.y)<=5){tgt=pth[k];break;}}
    const ns=tgt&&P.act(s,{t:'lure',x:tgt[0],y:tgt[1]}); if(ns){s=ns;used++;}else{const w2=P.act(s,{t:'wait'});if(!w2)break;s=w2;}}
  else{const w2=P.act(s,{t:'wait'});if(!w2)break;s=w2;}
  turns++;}
 return {i,status:P.status(s),lures:used,turns,units:s.units.map(u=>u.kind[0]+u.x+','+u.y+(u.alive?'':'X')).join(' ')};}
for(let i=0;i<3;i++)console.log(JSON.stringify(bot(i,{lure:30,fence:0,tunnel:0,bark:0})));
