require('../site/go.js');const fs=require('fs');const G=globalThis.Go,{N,A,NB,group,groups,play,legal,attack,defend,pick,other}=G;
let seed=+process.argv[2]||7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const WANT=+process.argv[3]||26,any=a=>a[(rnd()*a.length)|0];
/* independent proof: the owner of t may answer with ANY legal move */
function proven(b,t,ko,d=44){ // owner to move
  if(d<0)return false;const c=b[t];
  for(const p of legal(b,c,ko)){const r=play(b,p,c,ko);if(group(r.b,t).l.length>2)return false;
    const q=attack(r.b,t,r.ko,36,1);if(q<0)return false;const z=play(r.b,q,other(c),r.ko);if(!z)return false;if(!z.b[t])continue;if(!proven(z.b,t,z.ko,d-2))return false}
  return true}
function line(b,t,p,ko=-1){let n=0;for(;;){const r=play(b,p,1,ko);n++;if(!r.b[t])return n;const q=G.defendMoves?0:0;let best=-1;for(const m of group(r.b,t).l){const z=play(r.b,m,2,r.ko);if(z&&group(z.b,t).l.length>1){best=m;break}}if(best<0)return n+2;const z=play(r.b,best,2,r.ko);n++;b=z.b;ko=z.ko;p=attack(b,t,ko,36,1);if(p<0||n>60)return n}}
const libs=(b,t)=>group(b,t).l;
const T={
 cap(b){const gs=groups(b,2),a=gs.filter(g=>g.l.length===1);if(a.length!==1)return;if(groups(b,1).some(g=>g.l.length===1))return;if(gs.length<3||!play(b,a[0].l[0],1))return;return{ok:[a[0].l[0]],t:a[0].s[0]}},
 esc(b,t){const a=groups(b,1).filter(g=>g.l.length===1);if(a.length!==1)return;if(t!==undefined&&!a[0].s.includes(t))return;t=a[0].s[0];
   if(groups(b,2).filter(g=>g.l.length===1).length>1)return;
   const ok=legal(b,1).filter(p=>{const r=play(b,p,1);const l=group(r.b,t).l.length;return l>=2&&(l>2||attack(r.b,t,r.ko,36,2)<0)});
   if(ok.length!==1)return;return{ok,t}},
 dbl(b){if(groups(b,2).some(g=>g.l.length===1)||groups(b,1).some(g=>g.l.length===1))return;const ok=[];
   for(const p of legal(b,1)){const r=play(b,p,1),h=groups(r.b,2).filter(g=>g.l.length===1);if(h.length<2)continue;
     let good=true;for(const q of legal(r.b,2,r.ko)){const z=play(r.b,q,2,r.ko);if(z.cap.length||!groups(z.b,2).some(g=>g.l.length===1&&play(z.b,g.l[0],1,z.ko))){good=false;break}}if(good)ok.push(p)}
   if(ok.length!==1)return;
   if(groups(b,2).some(g=>g.l.length===2&&attack(b,g.s[0],-1,30,1)>=0&&attack(b,g.s[0],-1,30,1)!==ok[0]))return;return{ok}},
 lad(b,t){return capt(b,t,false)}, net(b,t){return capt(b,t,true)},
 lib(b,t){const c=groups(b,1).filter(g=>t===undefined?g.s.length>1&&g.l.length>2&&g.l.length<8:g.s.includes(t));if(!c.length)return;const g=t===undefined?any(c):c[0];if(g.l.length<3||g.l.length>7||g.s.length<2)return;return{ok:g.l.sort((x,y)=>x-y),t:g.s[0]}}
};
function capt(b,t,net){if(groups(b,1).some(g=>g.l.length===1))return;
  const c=t===undefined?groups(b,2).filter(g=>g.l.length===2).map(g=>g.s[0]):[t];
  if(groups(b,2).some(g=>g.l.length===1))return;
  for(const t of c){if(!b[t]||libs(b,t).length!==2)continue;const L=libs(b,t);
    const direct=L.filter(p=>{const r=play(b,p,1);return r&&defend(r.b,t,r.ko,40,0)<0});
    if(net?direct.length:direct.length!==1)continue;
    const ok=legal(b,1).filter(p=>{const r=play(b,p,1);return defend(r.b,t,r.ko,40,L.includes(p)?1:0)<0});
    if(ok.length!==1||net===L.includes(ok[0]))continue;
    const r=play(b,ok[0],1);if(!proven(r.b,t,r.ko))continue;
    const n=line(b,t,ok[0]);if(!net&&n<7)continue;
    return{ok,t,n}}}
const canon=(b,k)=>{let m=null;for(let f=0;f<8;f++){let s='';for(let y=0;y<N;y++)for(let x=0;x<N;x++){let a=f&1?8-x:x,c=f&2?8-y:y;if(f&4)[a,c]=[c,a];s+=b[c*N+a]}if(m===null||s<m)m=s}return k+m};
const out={};for(const k in T)out[k]=[];const seen=new Set,keep={cap:.8,esc:.3,dbl:.35,lad:.25,net:.25,lib:.6};
let games=0;const t0=Date.now(),full=()=>Object.keys(T).filter(k=>k!=='net').every(k=>out[k].length>=WANT*3);
while(!full()&&Date.now()-t0<+(process.argv[4]||200)*1000){games++;let b=new Uint8Array(A),ko=-1,c=1;const lv=2+(rnd()*4|0);
  for(let i=0;i<44;i++){const p=pick(b,c,lv,ko,rnd);if(p<0)break;const r=play(b,p,c,ko);b=r.b;ko=r.ko;c=3-c;if(i<6)continue;
    const w=c===1?b:b.map(v=>v&&3-v);
    for(const k in T){if(out[k].length>=WANT*3)continue;if((k==='lib'||k==='cap')&&rnd()>(k==='lib'?.03:.5))continue;let f=T[k](w);if(!f)continue;
      let q=w.slice();const st=[];for(let p=0;p<A;p++)if(q[p]&&p!==f.t)st.push([rnd(),p]);st.sort((x,y)=>x[0]-y[0]);
      for(const[,p]of st){if(rnd()<keep[k]&&k==='lib')continue;const z=q.slice();z[p]=0;const g=T[k](z,f.t);if(g&&g.ok.join()===f.ok.join()&&(g.t===undefined||z[f.t])&&rnd()>keep[k]){q=z;f={...g,t:f.t}}}
      if(groups(q).some(g=>!g.l.length))continue;
      const f2=T[k](q,f.t);if(!f2)continue;const stones=q.reduce((s,v)=>s+(v>0),0);if(stones>18)continue;
      const key=canon(q,k);if(seen.has(key))continue;seen.add(key);out[k].push({k,b:[...q].join(''),ok:f2.ok,t:f.t??-1,n:f2.n||0,z:stones})}}}
console.log(games,'games',Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.length])),Date.now()-t0);
/* nets are rare in play, so place small groups at random and keep those the solver proves */
const t1=Date.now();while(out.net.length<WANT*2&&Date.now()-t1<120000){const b=new Uint8Array(A),x=2+(rnd()*5|0),y=2+(rnd()*5|0),t=y*9+x;b[t]=2;if(rnd()<.45)b[any(NB[t])]=2;
  const m=3+(rnd()*4|0);for(let i=0;i<m;i++){const a=x+(rnd()*7|0)-3,c=y+(rnd()*7|0)-3;if(a>=0&&c>=0&&a<9&&c<9&&!b[c*9+a])b[c*9+a]=1}
  for(let i=0;i<2;i++){const p=rnd()*81|0;if(!b[p]&&rnd()<.5)b[p]=2}
  if(libs(b,t).length!==2||groups(b).some(g=>!g.l.length))continue;
  const f=T.net(b,t);if(!f)continue;const key=canon(b,'net');if(seen.has(key))continue;seen.add(key);out.net.push({k:'net',b:[...b].join(''),ok:f.ok,t,n:f.n,z:b.reduce((s,v)=>s+(v>0),0)})}
/* spread over difficulty: sort by size, take evenly */
const all=[];for(const k in out){const v=out[k].sort((a,b)=>(a.n-b.n)||(a.z-b.z)),m=Math.min(WANT,v.length);for(let i=0;i<m;i++){const o=v[Math.floor(i*v.length/m)];all.push({id:k+(i+1),k,b:o.b,t:o.t,ok:o.ok,n:o.n})}}
fs.writeFileSync(__dirname+'/../site/problems.json','[\n'+all.map(o=>JSON.stringify(o)).join(',\n')+'\n]\n');
for(const k in out)for(const o of all.filter(o=>o.k===k).filter((_,i)=>i%9===4).slice(0,2)){console.log(o.id,o.ok.map(G.name)+'',o.t>=0?G.name(o.t):'','n',o.n);for(let y=0;y<9;y++)console.log('  '+[...o.b.slice(y*9,y*9+9)].map((v,x)=>o.ok.includes(y*9+x)?'*':'.XO'[v]).join(' '))}
