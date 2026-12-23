/* ========== 3D 虛擬辦公室：節日佈置 ==========
   哪一天佈置哪個節日由 festive.js 的 Fest 決定，這裡只負責把東西擺出來：牆上的掛飾、大樹上的燈與吊飾、大廳兩座落地擺飾、桌上小物、人物的帽子。
   換節日時整組換掉；落地擺飾會登記到找路的格子，人物會自己繞開。 */
import * as T from './three.office.min.js';
import {NAV} from './world.js';
const PI=Math.PI,V=(x,y,z)=>new T.Vector3(x,y,z);

/* 掛飾掛在哪裡：[起點x, z, 終點x, z, 高度]，避開房間螢幕和門口 */
const RUNS=[[-7.8,-10.48,-.15,-10.48,2.66],[.15,-10.48,7.8,-10.48,2.66],[-7.8,-5.12,-4.75,-5.12,1.88],[-3.25,-5.12,3.25,-5.12,1.88],[4.75,-5.12,7.8,-5.12,1.88],
  [-14.9,-4.8,-12.85,-4.8,2.1],[-9.85,-4.8,-7.8,-4.8,2.1],[7.8,-4.8,10.45,-4.8,2.1],[12.75,-4.8,14.9,-4.8,2.1],[-14.9,1.1,-7.8,1.1,1.33],[9.25,3.46,13.55,3.46,1.54],
  [-12.5,7.21,-4.7,7.21,1.38],[-3.05,7.2,3.05,7.2,1.8],[4.95,7.65,7.05,7.65,1.7],[10.35,7.65,12.25,7.65,1.7],[-7.64,-4.8,-7.64,-1.95,1.98],[-7.64,1.05,-7.64,3.85,1.98],[7.64,3.05,7.64,4.15,1.98],[4.3,-2.72,6.9,-2.72,.98]];
/* 桌上小物：[x, 桌面高度, z, 大小] */
const TOPS=[[1.12,.4,1.86,1.15],[-4.42,.73,1.2,1.05],[-11.36,.45,5.02,1],[11.34,.42,-2.3,1],[10.9,.72,1.35,1.1],[.42,1.1,9.36,1.15],[-4.62,.755,-8.2,.9],[4.5,.755,-8.12,.9],[10.2,1.55,3.3,1.1]];
/* 落地擺飾：[x, z] */
const SPOTS=[[4.05,10],[-4.15,10]];
const TREE=[[1.15,2.35,.35],[-1.15,2.3,.25],[.35,2.6,-.95],[-.4,2.55,.9],[.75,2.9,-.3],[-.8,2.85,-.6],[0,3.15,.1]]; // 中央大樹每一團葉子的中心（跟 world.js 一致）

const heart=(n=22)=>Array.from({length:n},(_,i)=>{const t=i/n*2*PI;return[Math.sin(t)**3,(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/16]});
const star=(k=.45,n=5)=>Array.from({length:n*2},(_,i)=>{const r=i%2?k:1,a=i*PI/n;return[Math.sin(a)*r,Math.cos(a)*r]});
const bat=[[0,.25],[.08,.42],[.13,.24],[.35,.5],[.62,.42],[1,.1],[.72,.12],[.6,-.1],[.4,.02],[.2,-.12],[0,-.36]],BAT=[...bat,...bat.slice(1,-1).reverse().map(([x,y])=>[-x,y])];

/* 每個節日的配色與掛飾樣式 */
const THEME={
  xmas:{run:'leaf',cols:['#2f6b3c','#3d7f49','#275a33'],balls:['#c22a30','#e0ac48','#c22a30','#efe6d8'],tree:['ball',['#c22a30','#e0ac48','#efe6d8']],hat:['santa','all']},
  newyear:{run:'star',cols:['#ecb94e','#f3ead8','#2b2f45'],tree:['star',['#e8b84f','#f6eedd']],hat:['party',['org','info','biz']]},
  cny:{run:'lantern',cols:['#c81e1e'],tree:['lantern',['#c81e1e']]},
  valentine:{run:'heart',cols:['#d8435f','#f2a7b5','#f7e3e2'],tree:['heart',['#d8435f','#f2a7b5']]},
  mother:{run:'flower',cols:['#e88aa0','#f4c3cc','#fbf0ec'],tree:['flower',['#e88aa0','#fbe4e4']]},
  dragon:{run:'sachet',cols:['#c0392b','#e0a83a','#3f8f5c','#3c6ea8','#8a5a9e'],tree:['sachet',['#c0392b','#e0a83a','#3c6ea8']]},
  father:{run:'tri',cols:['#27406b','#e0ac48','#f3ead8','#5b7fae'],tree:['star',['#27406b','#e0ac48']]},
  moon:{run:'paper',cols:['#f0b94a','#f6d98a','#e98f3c'],tree:['paper',['#f0b94a','#e98f3c']],hat:['pomelo',['org','info']]},
  halloween:{run:'bat',cols:['#e8792b','#2a2430','#6d4a8c'],tree:['bat',['#2a2430','#6d4a8c']],hat:['witch',['info','org','edu']]}};

/* 收集同材質的零件，最後合成幾個網格 */
function maker(mats,lite){
  const bk={},halo=[],c=new T.Color(),m=(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),V(sx,sy,sz));let M=new T.Matrix4();
  const put=(mat,geo,col,x)=>{const g=geo.index?geo.toNonIndexed():geo.clone();for(const a of Object.keys(g.attributes))if(!['position','normal','uv'].includes(a))g.deleteAttribute(a);g.applyMatrix4(M.clone().multiply(x));c.set(col);const n=g.attributes.position.count,k=new Float32Array(n*3);for(let i=0;i<n;i++)k.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new T.BufferAttribute(k,3));(bk[mat]=bk[mat]||[]).push(g)};
  const memo={},geo=(k,f)=>memo[k]||(memo[k]=f()),q=lite?.7:1;
  const o={m,put,at(x,y,z,ry,s,f){const p=M;M=p.clone().multiply(m(x,y,z,0,ry,0,s,s,s));f();M=p},
    ball:(mat,col,r,x,y,z,sx=1,sy=1,sz=1)=>put(mat,geo('s'+(r>.16?2:r>.045?1:0),()=>{const n=Math.round((r>.16?22:r>.045?12:7)*q);return new T.SphereGeometry(1,n,Math.round(n*.68))}),col,m(x,y,z,0,0,0,r*sx,r*sy,r*sz)),
    cyl:(mat,col,r1,r2,h,x,y,z,n=16,rx=0,rz=0)=>put(mat,new T.CylinderGeometry(r1,r2,h,n),col,m(x,y+h/2,z,rx,0,rz)),
    cone:(mat,col,r,h,x,y,z,n=16,rx=0,rz=0)=>put(mat,new T.ConeGeometry(r,h,n),col,m(x,y+h/2,z,rx,0,rz)),
    box:(mat,col,w,h,d,x,y,z,ry=0,rz=0)=>put(mat,new T.BoxGeometry(w,h,d),col,m(x,y+h/2,z,0,ry,rz)),
    torus:(mat,col,R,r,x,y,z,rx=PI/2,ry=0)=>put(mat,new T.TorusGeometry(R,r,R>.2?6:4,R>.2?26:12),col,m(x,y,z,rx,ry)),
    lathe:(mat,col,P,x,y,z,s=1)=>put(mat,new T.LatheGeometry(P.map(p=>new T.Vector2(...p)),lite?16:26),col,m(x,y,z,0,0,0,s,s,s)),
    tube:(mat,col,P,r,n=12)=>put(mat,new T.TubeGeometry(new T.CatmullRomCurve3(P.map(p=>V(...p))),n,r,r>.03?8:4),col,m(0,0,0)),
    /* 平面剪紙（雙面都看得到） */
    flat:(key,P,col,s,x,y,z,ry=0,rz=0,rx=0,mat='leafd')=>put(mat,geo('f'+key,()=>{const v=[],u=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];v.push(0,0,0,b[0],b[1],0,a[0],a[1],0);u.push(.5,.5,.5,.5,.5,.5)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.computeVertexNormals();return g}),col,m(x,y,z,rx,ry,rz,s,s,s)),
    bulb(x,y,z,r=.022,col='#ffdf9c',h=.22){o.ball('glow',col,r,x,y,z);if(h){const p=V(x,y,z).applyMatrix4(M);halo.push([p.x,p.y,p.z,h])}},
    done(shadow=true){const G=new T.Group();for(const k in bk){const e=new T.Mesh(T.mergeGeometries(bk[k]),mats[k]);bk[k].forEach(g=>g.dispose());e.castShadow=shadow&&k!=='glow';e.receiveShadow=k!=='glow';G.add(e)}return{G,halo}}};
  return o}

/* 單個小吊飾：掛點在 (0,0,0)，往下垂 */
function charm(k,o,col,s=1,i=0){const w=(i*37%17)/17-.5;
  if(k==='lantern'||k==='paper'){const r=.13*s,y=-.1*s-r;o.cyl('satin','#5b2a1a',.004,.004,.1*s,0,-.1*s,0,5);o.ball('glow',k==='paper'?col:'#d8251f',r,0,y,0,1,.84,1);if(k==='lantern')for(let a=0;a<3;a++)o.torus('gold','#e0ac48',r*1.005,.004*s,0,y,0,0,a*PI/3);
    for(const d of[-1,1])o.cyl('gold','#e0ac48',.055*s,.055*s,.022*s,0,y+d*r*.82-.011*s,0,12);o.cyl('satin',k==='paper'?'#c9762a':'#b3161b',.012*s,.02*s,.1*s,0,y-r*.84-.12*s,0,7);return}
  if(k==='ball'){o.cyl('gold','#e0ac48',.012*s,.012*s,.02*s,0,-.03*s,0,8);o.ball('gloss',col,.055*s,0,-.08*s,0);return}
  if(k==='heart')return o.flat('h',heart(),col,.12*s,0,-.13*s,0,w*.7,w*.3);
  if(k==='star')return o.flat('s',star(),col,.12*s,0,-.13*s,0,w*.7,w*.5);
  if(k==='bat')return col==='#e8792b'?(o.ball('satin',col,.075*s,0,-.09*s,0,1,.85,1),o.cyl('matte','#5d6b35',.012*s,.016*s,.04*s,0,-.04*s,0,6)):o.flat('b',BAT,col,.17*s,0,-.12*s,.02,w*.6,w*.4);
  if(k==='tri')return o.flat('t',[[-.52,0],[.52,0],[0,-1.2]].reverse(),col,.2*s,0,0,0,w*.3);
  if(k==='flower'){for(let j=0;j<5;j++){const a=j*1.571,r=j?.036*s:0;o.ball('matte',j%3===2?'#f7d9dc':col,.036*s,Math.cos(a)*r,-.05*s+Math.sin(a)*r,.02+(j?0:.018)*s,1,1,.7)}return}
  if(k==='sachet'){o.tube('satin','#c8a25a',[[0,0,0],[0,-.08*s,0]],.004,2);o.ball('fabric',col,.062*s,0,-.15*s,0,1,1.05,.6);o.cone('fabric',col,.05*s,.07*s,0,-.12*s,0,8);o.torus('gold','#e0ac48',.026*s,.006*s,0,-.09*s,0);for(const d of[-1,0,1])o.cyl('satin','#e0ac48',.004*s,.004*s,.1*s,d*.018*s,-.31*s,0,4)}}

/* 一整條掛飾：每一段約 1.3 公尺，中間自然下垂 */
function run(k,o,t,[ax,az,bx,bz,y]){const L=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(L/1.3)),w=L/n,ry=Math.atan2(-(bz-az),bx-ax);
  o.at((ax+bx)/2,y,(az+bz)/2,ry,1,()=>{for(let i=0;i<n;i++){const x0=-L/2+i*w,sag=k==='leaf'||k==='flower'?.16:.1,Y=u=>-sag*(1-(2*u-1)**2),P=Array.from({length:9},(_,j)=>[x0+w*j/8,Y(j/8),0]);
      o.tube('satin',k==='leaf'?'#274a2d':k==='flower'?'#6c8f5a':k==='lantern'?'#a3161b':'#cbb68d',P,k==='leaf'?.02:.007,8);
      if(k==='leaf'){for(let j=0;j<20;j++){const u=(j+.5)/20,a=j*2.4;o.cone('matte',t.cols[j%3],.026,.15,x0+w*u,Y(u)-.075+Math.sin(a)*.02,Math.cos(a)*.03,5,Math.cos(a)*1.1,Math.sin(a)*1.3)}
        for(let j=0;j<4;j++){const u=(j+.5)/4;o.ball('gloss',t.balls[(i+j)%4],.036,x0+w*u,Y(u)-.07,.045)}for(let j=0;j<5;j++){const u=(j+.1)/5+.02;o.bulb(x0+w*u,Y(u)-.03,.06,.014)}
        o.ball('fabric','#b8232a',.05,x0-.045,-.01,.05,1.1,.75,.5);o.ball('fabric','#b8232a',.05,x0+.045,-.01,.05,1.1,.75,.5);o.ball('gold','#e0ac48',.018,x0,-.01,.075);continue}
      const m=k==='flower'?7:k==='lantern'||k==='paper'?2:k==='sachet'?4:5;for(let j=0;j<m;j++){const u=(j+.5)/m;o.at(x0+w*u,Y(u),0,0,1,()=>charm(k,o,t.cols[(i*m+j)%t.cols.length],k==='flower'?.95:k==='lantern'||k==='paper'?.85:1,i*5+j))}
      if(k==='flower')for(let j=0;j<8;j++){const u=j/8;o.ball('matte','#6f9a58',.032,x0+w*u,Y(u)+.01,-.01,1.5,.6,.7)}}})}

const gift=(o,x,y,z,w,h,d,col,rib,ry=0)=>o.at(x,y,z,ry,1,()=>{o.box('satin',col,w,h,d,0,0,0);o.box('satin',rib,w*.16,h+.006,d+.006,0,0,0);o.box('satin',rib,w+.006,h+.006,d*.16,0,0,0);for(const s of[-1,1])o.ball('satin',rib,w*.17,s*w*.15,h+w*.07,0,1.1,.6,.6)});
const pumpkin=(o,x,y,z,r,face=1,ry=0)=>o.at(x,y,z,ry,1,()=>{for(let i=0;i<9;i++){const a=i/9*2*PI;o.ball('satin',i%2?'#e8792b':'#dd6c20',r*.56,Math.cos(a)*r*.5,r*.72,Math.sin(a)*r*.5,1,1.25,1)}o.cyl('matte','#5d6b35',r*.09,r*.14,r*.34,r*.04,r*1.36,0,7,0,-.2);
  if(face){for(const s of[-1,1])o.flat('e',[[0,.5],[.5,-.4],[-.5,-.4]],'#ffcf5a',r*.36,s*r*.36,r*.98,r*1.08,s*.3,0,-.12,'glow');o.flat('mo',[[-1,.3],[-.55,.02],[-.35,.16],[-.12,-.06],[.12,-.06],[.35,.16],[.55,.02],[1,.3],[.6,-.42],[.2,-.3],[0,-.5],[-.2,-.3],[-.6,-.42]].reverse(),'#ffcf5a',r*.58,0,r*.62,r*1.16,0,0,.05,'glow')}});
const balloons=(o,cols,kind)=>{o.box('satin',cols[0],.3,.16,.3,0,0,0,.4);cols=[...cols,...cols];for(let i=0;i<9;i++){const a=i*2.4,r=.1+.14*Math.sqrt(i/9)*1.9,y=1.5+.55*Math.cos(i*1.9)+(i===0?.35:0),x=Math.cos(a)*r,z=Math.sin(a)*r;o.tube('satin','#d9cdb6',[[0,.16,0],[x*.3,y*.5,z*.3],[x,y-.2,z]],.004,6);
    if(kind==='heart'&&i%2===0)for(const s of[-1,1]){o.ball('gloss',cols[i%cols.length],.13,x+s*.082,y+.06,z,1,1,.72);o.cone('gloss',cols[i%cols.length],.17,.27,x,y-.24,z,18,PI)}else{o.ball('gloss',cols[i%cols.length],.17,x,y,z,1,1.18,1);o.cone('gloss',cols[i%cols.length],.03,.04,x,y-.235,z,8)}}};
const vase=(o,col,fl,n=9,s=1)=>{o.lathe('gloss',col,[[0,0],[.05,0],[.07,.07],[.045,.15],[.055,.18]],0,0,0,s);for(let i=0;i<n;i++){const a=i*2.4,r=.1*Math.sqrt(i/n)*s,y=(.27+.04*Math.cos(i*2))*s;o.tube('matte','#5d8a45',[[0,.14*s,0],[Math.cos(a)*r,y,Math.sin(a)*r]],.006*s,2);o.at(Math.cos(a)*r,y,Math.sin(a)*r,0,s,()=>{for(let j=0;j<6;j++){const b=j*2.4,q=j?.022:0;o.ball('matte',j?fl[i%fl.length]:'#fff3ee',j?.026:.018,Math.cos(b)*q,j?.004:.018,Math.sin(b)*q)}})}};

/* 落地擺飾；r 是地上擋住的半徑 */
const FLOOR={
  xmas(o){o.cyl('matte','#6b4a2e',.06,.07,.3,0,0,0,10);o.lathe('fabric','#c9a878',[[0,0],[.24,0],[.28,.03],[.25,.2],[0,.2]],0,0,0);const g=['#2f6b3c','#377544','#2a6137'];
    for(let j=0;j<7;j++){const t=j/6,R=.72*(1-t)**.85+.1,y=.3+t*1.62,n=Math.round(20-t*11);o.cone('matte','#234f2e',R*.86,.5,0,y,0,18);for(let i=0;i<n;i++){const a=i/n*2*PI+j*.4;o.cone('matte',g[(i+j)%3],.075*(1-.3*t),.36*(1-.35*t),Math.cos(a)*R*.62,y+.02,Math.sin(a)*R*.62,5,Math.sin(a)*2.05,-Math.cos(a)*2.05)}}
    for(let i=0;i<34;i++){const t=(i+.5)/34,a=i*2.4,R=.66*(1-t)**.92+.05;o.ball('gloss',['#c22a30','#e0ac48','#efe6d8','#c22a30'][i%4],.048-.014*t,Math.cos(a)*R,.42+t*1.62,Math.sin(a)*R)}for(let i=0;i<46;i++){const t=(i+.5)/46,a=i*2.4+1,R=.67*(1-t)**.92+.05;o.bulb(Math.cos(a)*R,.4+t*1.66,Math.sin(a)*R,.018,'#ffdf9c',i%2?.26:0)}
    for(const r of[0,PI/2])o.flat('s',star(),'#ffd977',.17,0,2.33,0,r,0,0,'glow');o.bulb(0,2.33,0,.03,'#ffe9b0',.9);gift(o,-.62,0,.42,.32,.26,.3,'#a51f28','#e2bd6a',.3);gift(o,.6,0,.5,.28,.32,.28,'#efe6d6','#a51f28',-.4);gift(o,.05,0,.78,.24,.16,.22,'#1f5138','#e2bd6a',.1);return .92},
  newyear(o){balloons(o,['#e0ac48','#f6f1e6','#2b2f45','#e0ac48','#cfd3dc']);gift(o,.42,0,.3,.28,.24,.28,'#2b2f45','#e0ac48',.4);for(let i=0;i<16;i++)o.flat('s',star(),i%2?'#e0ac48':'#f3ead8',.05,Math.cos(i*2.4)*(.35+i*.03),.02,Math.sin(i*2.4)*(.35+i*.03),0,i,-PI/2,'leafd');return .6},
  cny(o){o.lathe('gloss','#a8161c',[[0,0],[.2,0],[.27,.38],[.29,.4],[.26,.42],[0,.38]],0,0,0);o.torus('gold','#e0ac48',.282,.014,0,.4,0);o.cyl('matte','#6b4a2e',.035,.045,.5,0,.36,0,8);
    for(let i=0;i<46;i++){const c=1-2*(i+.5)/46,s=Math.sqrt(1-c*c),a=i*2.4;o.ball('matte',['#3a7033','#47803c','#2f6130'][i%3],.17,s*Math.cos(a)*.36,1.18+c*.5,s*Math.sin(a)*.36,1,.9,1)}for(let i=0;i<70;i++){const c=1-2*(i+.5)/70,s=Math.sqrt(1-c*c),a=i*2.4+.6;o.ball('satin',i%4?'#f08a12':'#f6a823',.042,s*Math.cos(a)*.51,1.18+c*.65,s*Math.sin(a)*.51)}
    for(let i=0;i<12;i++){const a=i*2.4,y=.85+(i*7%12)/12*.75,r=.53;o.box('satin','#cf1f24',.075,.12,.006,Math.cos(a)*r,y,Math.sin(a)*r,PI/2-a)}for(const s of[-1,1])o.ball('fabric','#c21c22',.09,s*.085,.36,.28,1.1,.75,.4);o.ball('gold','#e0ac48',.03,0,.36,.31);return .55},
  valentine(o){balloons(o,['#d8435f','#f2a7b5','#f9e8e6','#b82943'],'heart');gift(o,.4,0,.32,.28,.2,.28,'#f2a7b5','#b82943',.3);return .6},
  mother(o){o.lathe('gloss','#f3ece2',[[0,0],[.2,0],[.3,.3],[.27,.52],[.3,.56],[.24,.54],[0,.5]],0,0,0);for(let i=0;i<22;i++){const c=1-(i+.5)/22*1.15,s=Math.sqrt(Math.max(0,1-c*c)),a=i*2.4;o.ball('matte',i%2?'#6f9a58':'#5d8a45',.15,s*Math.cos(a)*.3,.86+c*.3,s*Math.sin(a)*.3)}
    for(let i=0;i<34;i++){const c=1-(i+.5)/34*1.2,s=Math.sqrt(Math.max(0,1-c*c)),a=i*2.4+.5;o.at(s*Math.cos(a)*.45,.9+c*.45,s*Math.sin(a)*.45,PI/2-a,1.5,()=>o.at(0,.05,0,0,1,()=>charm('flower',o,['#e2738d','#f2b3bf','#fbe9e6','#d95c7a'][i%4],1.1,i)))}for(const s of[-1,1])o.ball('fabric','#e88aa0',.1,s*.09,.3,.3,1.1,.75,.4);o.ball('gold','#e0ac48',.03,0,.3,.34);return .5},
  dragon(o){o.at(0,0,0,.35,.8,()=>{for(const s of[-1,1])o.box('wood','#8a5836',.08,.42,.5,s*.5,0,0);o.at(0,.36,0,0,1,()=>{const P=t=>[-1+2*t,.16*(2*t-1)**2,0];for(let i=0;i<34;i++){const t=i/33,p=P(t),w=.2*Math.sin(PI*Math.min(1,t*.86+.07))**.6;o.ball('satin','#c0392b',.09,p[0],p[1]+.06,0,1,.9,w/.09);if(i%2)for(const s of[-1,1])o.ball('satin','#ecb94e',.02,p[0],p[1]+.13,s*w*.94)}
      for(let i=0;i<6;i++){const x=-.6+i*.24;for(const s of[-1,1])o.tube('wood','#d6a860',[[x,.2,s*.1],[x+.06,-.1,s*.42]],.011,2);o.ball('satin',['#3c6ea8','#3f8f5c','#e0a83a'][i%3],.06,x,.22,0,1,1.3,1)}
      o.tube('satin','#c0392b',[[.95,.2,0],[1.08,.4,0],[1.1,.6,0],[1.2,.68,0]],.075,10);o.ball('satin','#c0392b',.11,1.24,.68,0,1.35,.9,.9);o.ball('satin','#e0a83a',.05,1.38,.64,0,1.2,.8,1.1);for(const s of[-1,1]){o.ball('gloss','#fff',.028,1.29,.74,s*.07);o.ball('gloss','#111',.014,1.31,.75,s*.088);o.tube('gold','#e0ac48',[[1.18,.76,s*.05],[1.08,.9,s*.08],[1.1,.98,s*.1]],.013,6)}for(let i=0;i<6;i++)o.cone('satin','#e0a83a',.035,.12,1.02-.02*i,.32+i*.075,0,5,0,1.2);
      o.tube('satin','#c0392b',[[-.95,.2,0],[-1.12,.42,0],[-1.05,.62,0]],.05,8);for(let i=0;i<4;i++)o.cone('satin','#e0a83a',.03,.16,-1.05-.03*i,.56+i*.03,0,5,0,.5-i*.35)})});return .8},
  father(o){balloons(o,['#27406b','#e0ac48','#f3ead8','#5b7fae','#27406b']);gift(o,.44,0,.3,.32,.24,.3,'#27406b','#e0ac48',.35);gift(o,-.4,0,.36,.22,.18,.24,'#e0ac48','#27406b',-.4);return .62},
  moon(o){o.lathe('wood','#6b4329',[[0,0],[.42,0],[.45,.05],[.36,.1],[.3,.24],[.34,.3],[0,.3]],0,0,0);o.ball('glow','#fff0c6',.6,0,.86,0);o.bulb(0,.86,.1,.01,'#ffe3a0',2.4);for(const[x,y,r]of[[-.2,1.05,.1],[.22,.98,.07],[.08,.62,.12],[-.28,.72,.06]])o.ball('glow','#f0d492',r,x,y,Math.sqrt(.36-x*x-(y-.86)**2)-.012,1,1,.25);
    for(const[x,z,k,ry]of[[.3,.44,1.15,-.2],[.52,.2,.9,-.5]])o.at(x,0,z,ry,k,()=>{o.ball('matte','#fffdf8',.17,0,.15,0,.95,1,1.1);o.ball('matte','#fffdf8',.12,0,.36,.06,1,.95,1);for(const s of[-1,1]){o.ball('matte','#fffdf8',.05,s*.055,.56,.02,.75,2.9,.5);o.ball('matte','#f3b9b5',.034,s*.055,.56,.042,.7,3.1,.4);o.ball('gloss','#5a2020',.017,s*.05,.38,.168);o.ball('matte','#fffdf8',.05,s*.07,.045,.13,1,.8,1.3)}o.ball('satin','#f0a3a0',.014,0,.345,.18);o.ball('matte','#fffdf8',.055,0,.13,-.18)});
    for(const[x,z]of[[-.46,.36],[-.62,.12]])o.ball('satin','#b9c258',.14,x,.13,z,1,1.05,1);return .7},
  halloween(o){pumpkin(o,0,0,0,.36,1);pumpkin(o,-.5,0,.3,.24,1,-.25);pumpkin(o,.48,0,.28,.2,0);pumpkin(o,.12,.6,-.02,.22,1,.1);for(let i=0;i<4;i++)o.flat('b',BAT,'#2a2430',.16+.03*(i%2),[-.5,.45,.2,-.2][i],[1.15,1.05,1.5,1.4][i],-.1,.3*(i-1.5),.2*(i-1.5));o.bulb(0,.35,.45,.01,'#ffb347',1.2);return .72}};
/* 桌上小物 */
const TABLE={
  xmas(o){o.cyl('satin','#8a5836',.05,.04,.05,0,0,0,12);for(let j=0;j<3;j++)o.cone('matte',['#2f6b3c','#377544','#2f6b3c'][j],.12-.03*j,.16,0,.05+.09*j,0,9);for(let i=0;i<9;i++){const t=i/9,a=i*2.4;o.ball('gloss',['#c22a30','#e0ac48'][i%2],.013,Math.cos(a)*.115*(1-t*.85),.075+t*.24,Math.sin(a)*.115*(1-t*.85))}o.flat('s',star(),'#ffd977',.035,0,.42,0,0,0,0,'glow');gift(o,.15,0,.05,.09,.07,.08,'#a51f28','#e2bd6a',.4)},
  newyear(o){o.cone('satin','#2b2f45',.06,.17,0,0,0,18);for(let i=0;i<8;i++)o.ball('gold','#e0ac48',.009,Math.cos(i*2.4)*(.055-.006*i),.02+.017*i,Math.sin(i*2.4)*(.055-.006*i));o.ball('gold','#e0ac48',.02,0,.18,0);for(const s of[-1,1])o.flat('s',star(),'#e0ac48',.05,s*.12,.05,.03,s*.3,s*.2);gift(o,.02,0,.12,.09,.06,.07,'#f3ead8','#e0ac48',.2)},
  cny(o){o.cyl('gloss','#a8161c',.13,.11,.04,0,0,0,24);for(let i=0;i<5;i++){const a=i*1.257;o.ball('satin','#f08a12',.036,Math.cos(a)*.065,.07,Math.sin(a)*.065)}o.ball('satin','#f6a823',.036,0,.12,0);for(const s of[-1,1])o.at(s*.17,0,.05,s*.3,1,()=>{o.ball('gold','#e0ac48',.045,0,.035,0,1.5,.7,.8);o.ball('gold','#e0ac48',.026,0,.062,0)})},
  valentine(o){vase(o,'#f6ede8',['#c9284a','#d8435f']);o.at(.17,.012,.05,-.3,1,()=>{o.flat('h',heart(),'#b82943',.08,0,.012,0,0,0,-PI/2);for(let i=0;i<5;i++)o.ball('gloss','#5a3020',.017,-.035+.035*(i%3),.02,-.02+.03*(i/3|0))})},
  mother(o){vase(o,'#f3ece2',['#e2738d','#f2b3bf']);o.at(.17,0,.05,-.35,1,()=>{o.box('matte','#fffaf3',.1,.13,.004,0,0,0);o.flat('h',heart(),'#e2738d',.026,0,.07,.004)})},
  dragon(o){o.cyl('gloss','#f1ebdf',.15,.11,.02,0,0,0,26);for(const[x,y,z,r]of[[-.06,.02,.02,.2],[.06,.02,.02,1.2],[0,.02,-.06,2.2],[0,.1,0,.6]])o.at(x,y,z,r,1,()=>{o.cone('satin','#6f8a44',.07,.1,0,0,0,3);o.torus('satin','#e6d5a6',.036,.005,0,.045,0)})},
  father(o){gift(o,0,0,0,.17,.1,.14,'#27406b','#e0ac48',.2);o.lathe('gloss','#f3ead8',[[0,0],[.035,0],[.042,.09],[.037,.09],[.03,.01]],.17,0,.03);o.torus('gloss','#f3ead8',.025,.006,.215,.05,.03,0)},
  moon(o){o.ball('satin','#b9c258',.085,-.1,.08,0,1,1.08,1);o.cone('matte','#6f8f42',.02,.03,-.1,.165,0,6);o.cyl('gloss','#f1ebdf',.13,.1,.015,.1,0,.03,24);for(let i=0;i<4;i++){const a=i*PI/2;o.cyl('satin','#b8752f',.042,.042,.032,.1+Math.cos(a)*.052,.015,.03+Math.sin(a)*.052,14);o.cyl('satin','#d39a4a',.03,.03,.006,.1+Math.cos(a)*.052,.046,.03+Math.sin(a)*.052,10)}},
  halloween(o){pumpkin(o,0,0,0,.11,1);for(let i=0;i<7;i++)o.ball('gloss',['#e8792b','#6d4a8c','#f6d98a'][i%3],.016,.15+.03*Math.cos(i*2.4),.016+.02*(i%2),.05+.035*Math.sin(i*2.4))}};

/* 帽子：原點在頭的中心（people.js 的 head） */
const HAT={
  santa(o){const P=new T.CatmullRomCurve3([V(0,.085,-.01),V(0,.15,-.018),V(.01,.205,-.03),V(.06,.235,-.045),V(.125,.2,-.05)]),g=new T.TubeGeometry(P,18,1,14),p=g.attributes.position;for(let i=0;i<=18;i++){const q=P.getPointAt(i/18),r=.125*(1-i/18)**.8+.012;for(let k=0;k<=14;k++){const n=i*15+k;p.setXYZ(n,q.x+(p.getX(n)-q.x)*r,q.y+(p.getY(n)-q.y)*r,q.z+(p.getZ(n)-q.z)*r)}}g.computeVertexNormals();o.put('fabric',g,'#bf2329',o.m(0,0,0));for(let i=0;i<20;i++){const a=i/20*2*PI;o.ball('fabric','#fbf7f0',.03,Math.cos(a)*.114,.078+Math.sin(a)*-.006,-.01+Math.sin(a)*.12)}o.ball('fabric','#fbf7f0',.034,.135,.185,-.05)},
  party(o){o.cone('satin','#2b2f45',.07,.19,.02,.13,-.01,20,0,-.12);for(let i=0;i<12;i++){const t=i/12,a=i*2.4,r=.07*(1-t);o.ball('gold','#e0ac48',.009,.02+Math.cos(a)*r+t*.022,.14+t*.17,-.01+Math.sin(a)*r)}o.ball('gold','#e8b84f',.024,.045,.325,-.01)},
  pomelo(o){for(let i=0;i<6;i++){const a=i/6*2*PI;o.ball('satin',i%2?'#b9c258':'#aab64c',.075,Math.cos(a)*.066,.115,-.012+Math.sin(a)*.072,1,1,1)}o.ball('satin','#b9c258',.08,0,.15,-.012,1.1,.8,1.1);o.cone('matte','#6f8f42',.016,.04,0,.205,-.012,6)},
  witch(o){o.cyl('fabric','#2a2430',.2,.205,.012,0,.09,-.012,28);const P=new T.CatmullRomCurve3([V(0,.09,-.012),V(0,.18,-.02),V(.015,.27,-.035),V(.06,.34,-.05)]),g=new T.TubeGeometry(P,14,1,14),p=g.attributes.position;for(let i=0;i<=14;i++){const q=P.getPointAt(i/14),r=.118*(1-i/14)**.9+.004;for(let k=0;k<=14;k++){const n=i*15+k;p.setXYZ(n,q.x+(p.getX(n)-q.x)*r,q.y+(p.getY(n)-q.y)*r,q.z+(p.getZ(n)-q.z)*r)}}g.computeVertexNormals();o.put('fabric',g,'#2a2430',o.m(0,0,0));o.torus('satin','#e8792b',.112,.013,0,.115,-.012);o.box('gold','#e0ac48',.04,.034,.01,0,.099,.108)}};

export function makeDecor(scene,W,{lite=false}={}){
  let G=null,now='';
  const wipe=()=>{if(!G)return;scene.remove(G);G.traverse(e=>e.geometry&&e.geometry.dispose());G=null};
  const build=id=>{const t=THEME[id],o=maker(W.mats,lite),f=maker(W.mats,lite),block=[]; // o：高處的小東西，不投影子省效能；f：地上和桌上的
    for(const r of RUNS)run(t.run,o,t,r);
    { // 會議室圓頂一圈，留下門口
      const R=2.04,n=10;for(let i=0;i<n;i++){const a=1.5+i*.52,b=a+.52;run(t.run,o,t,[-4.8+Math.sin(b)*R,.9+Math.cos(b)*R,-4.8+Math.sin(a)*R,.9+Math.cos(a)*R,2.08])}}
    TREE.forEach((c,j)=>{for(let i=0;i<(lite?7:11);i++){const u=.75-1.5*(i+.5)/11,s=Math.sqrt(1-u*u),a=i*2.4+j;o.bulb(1.5+c[0]+Math.cos(a)*s*.8,.4+c[1]+u*.6,-2.1+c[2]+Math.sin(a)*s*.8,.03,'#ffdf9c',.34)}
      for(let i=0;i<4;i++){const a=i*1.57+j*.9;o.at(1.5+c[0]+Math.cos(a)*.6,.4+c[1]-.24,-2.1+c[2]+Math.sin(a)*.6,0,1.15,()=>charm(t.tree[0],o,t.tree[1][(i+j)%t.tree[1].length],1.1,i+j))}});
    for(const[x,z]of SPOTS){let r;f.at(x,0,z,x<0?.25:-.25,1,()=>{r=FLOOR[id](f)});block.push([x,z,r])}
    for(const[x,y,z,s]of TOPS)f.at(x,y,z,0,s,()=>TABLE[id](f));
    const a=o.done(false),b=f.done(),halo=[...a.halo,...b.halo];G=new T.Group();G.add(a.G,b.G);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(halo.flatMap(h=>h.slice(0,3)),3));g.setAttribute('sz',new T.Float32BufferAttribute(halo.map(h=>h[3]),1));const p=new T.Points(g,W.halo);p.renderOrder=7;p.frustumCulled=false;G.add(p);
    const sh=new T.PlaneGeometry(1,1);for(const[x,z,r]of block){const e=new T.Mesh(sh,W.mats.ao2);e.rotation.x=-PI/2;e.position.set(x,.014,z);e.scale.setScalar(r*2.7);e.renderOrder=1;G.add(e)}
    scene.add(G);return block};
  return{get id(){return now},
    /* 換成某個節日（空字串＝收起來）；有換才回傳 true */
    set(id){if(id===now)return false;now=id;wipe();const b=id?build(id):[];NAV.g.set(NAV.base);for(const[x,z,r]of b)NAV.disc(x,z,r*.8,.2);NAV.finish(-1.6,5.4);return true},
    /* 幫一個人物戴上（或拿掉）帽子 */
    hat(p){const old=p.head.getObjectByName('hat');if(old){p.head.remove(old);old.traverse(e=>e.geometry&&e.geometry.dispose())}const h=now&&THEME[now].hat;if(!h||h[1]!=='all'&&!h[1].includes(p.slot))return;const o=maker(W.mats,lite);HAT[h[0]](o);const{G}=o.done();G.name='hat';/* 捲髮比較蓬，帽子做大一號才不會露出頭髮 */if(p.slot==='org')h[0]==='party'?G.position.y=.035:G.scale.set(1.17,1.14,1.17);p.head.add(G)}};
}
