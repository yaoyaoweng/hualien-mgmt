/* ========== 3D 虛擬辦公室：場景（樓板、牆、家具、植栽、海景） ==========
   單位：公尺；x 向右、z 向鏡頭。靜態物件依材質合併成少數幾個網格，手機也能順跑。
   家具放好時同時登記「不能走的範圍」，人物找路時會自己繞開。 */
import * as T from './three.office.min.js';

/* 房間範圍 [x0, z0, x1, z1]；label：名牌位置；view：點房間時鏡頭看的點與距離 */
export const ROOM={
  'my-office':{r:[-7.9,-10.6,-.3,-5.2],label:[-4.1,2.9,-10.4],view:[-4.1,.7,-7.9,11]},
  athena:{r:[.3,-10.6,7.9,-5.2],label:[4.1,2.9,-10.4],view:[4.1,.7,-7.9,11]},
  hannah:{r:[-15,-4.9,-7.7,.9],label:[-11.4,2.5,-4.8],view:[-11.3,.7,-1.9,11]},
  alex:{r:[-15,1.1,-7.7,6.9],label:[-11.4,2.2,1.2],view:[-11.3,.7,4.1,11]},
  lucas:{r:[7.7,-4.9,15,-1.1],label:[11.4,2.5,-4.8],view:[11.3,.7,-2.9,10]},
  ryan:{r:[7.7,-.9,15,2.9],label:[11.4,2.2,-.8],view:[11.3,.7,1.1,10]},
  elena:{r:[7.7,3.1,15,6.9],label:[11.4,2.2,3.2],view:[11.3,.7,5.1,10]},
  meeting:{r:[-6.9,-1.3,-2.7,2.9],label:[-4.8,2.9,-.6],view:[-4.8,.7,.9,9]},
  lounge:{r:[-1.9,-3.6,7.2,4.8],label:[1.6,1.5,4.2],view:[1.6,.7,1,12]},
  reception:{r:[-3.4,7.2,3.4,11.2],label:[0,2.3,7.2],view:[0,.8,8.8,10]},
  'hall-of-fame':{r:[4.2,7.2,12.2,11.2],label:[8.2,2.4,7.2],view:[8.2,.8,8.8,10]},
};
export const BOUND=[-15.4,-10.8,15.4,11.8];
/* 可以坐的位子：放椅子時自動登記，格式跟 main.js 的站位一樣 [x, z, 面向, 'sit', 動作, 墊高]；h 是椅面高度 */
export const SEATS=[];

/* ---------- 找路用的格子 ---------- */
export const NAV={s:.2,x0:-15.6,z0:-11,w:156,h:116,g:null,near:null,
  init(){this.g=new Uint8Array(this.w*this.h)},
  block(x0,z0,x1,z1,pad=.24){const i0=Math.max(0,Math.floor((x0-pad-this.x0)/this.s)),i1=Math.min(this.w-1,Math.ceil((x1+pad-this.x0)/this.s)),j0=Math.max(0,Math.floor((z0-pad-this.z0)/this.s)),j1=Math.min(this.h-1,Math.ceil((z1+pad-this.z0)/this.s));
    for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++)this.g[j*this.w+i]=1},
  disc(x,z,r,pad=.24){for(let j=0;j<this.h;j++)for(let i=0;i<this.w;i++){const dx=this.x0+(i+.5)*this.s-x,dz=this.z0+(j+.5)*this.s-z;if(dx*dx+dz*dz<(r+pad)**2)this.g[j*this.w+i]=1}},
  cell(x,z){return[Math.floor((x-this.x0)/this.s),Math.floor((z-this.z0)/this.s)]},
  free(x,z){const[i,j]=this.cell(x,z);return i>=0&&j>=0&&i<this.w&&j<this.h&&!this.g[j*this.w+i]},
  /* 離障礙物多遠：路線會盡量走在走道中間 */
  finish(x,z){const W=this.w,H=this.h;
    { // 從中央走不到的死角一律當成不能站，人物才不會被困住
      const[a,b]=this.cell(x,z),q=[b*W+a],s=new Uint8Array(W*H);s[q[0]]=1;while(q.length){const k=q.pop();for(const n of[k-1,k+1,k-W,k+W])if(n>=0&&n<W*H&&!s[n]&&!this.g[n]){s[n]=1;q.push(n)}}for(let k=0;k<W*H;k++)if(!s[k])this.g[k]=1}
    const d=new Float32Array(W*H).fill(99);for(let k=0;k<W*H;k++)if(this.g[k])d[k]=0;
    for(let j=1;j<H;j++)for(let i=1;i<W-1;i++){const k=j*W+i;d[k]=Math.min(d[k],d[k-1]+1,d[k-W]+1,d[k-W-1]+1.4,d[k-W+1]+1.4)}
    for(let j=H-2;j>=0;j--)for(let i=W-2;i>0;i--){const k=j*W+i;d[k]=Math.min(d[k],d[k+1]+1,d[k+W]+1,d[k+W+1]+1.4,d[k+W-1]+1.4)}this.near=d},
  nearest(x,z,R=14){let[ci,cj]=this.cell(x,z),b=null,bd=1e9;for(let j=cj-R;j<=cj+R;j++)for(let i=ci-R;i<=ci+R;i++){if(i<0||j<0||i>=this.w||j>=this.h||this.g[j*this.w+i])continue;const d=(i-ci)**2+(j-cj)**2;if(d<bd){bd=d;b=[i,j]}}return b},
  line(ax,az,bx,bz){const n=Math.ceil(Math.hypot(bx-ax,bz-az)/(this.s*.5));for(let k=1;k<n;k++)if(!this.free(ax+(bx-ax)*k/n,az+(bz-az)*k/n))return false;return true},
  path(ax,az,bx,bz){const a=this.nearest(ax,az),b=this.nearest(bx,bz);if(!a||!b)return null;const W=this.w,H=this.h,N=W*H,g=new Float32Array(N).fill(1e9),from=new Int32Array(N).fill(-1),done=new Uint8Array(N);
    const s=a[1]*W+a[0],e=b[1]*W+b[0],hp=[],h=k=>Math.hypot(k%W-b[0],(k/W|0)-b[1]);
    const push=(k,f)=>{hp.push([f,k]);let i=hp.length-1;while(i){const p=(i-1)>>1;if(hp[p][0]<=hp[i][0])break;[hp[p],hp[i]]=[hp[i],hp[p]];i=p}};
    const pop=()=>{const r=hp[0],l=hp.pop();if(hp.length){hp[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=hp.length)break;if(c+1<hp.length&&hp[c+1][0]<hp[c][0])c++;if(hp[i][0]<=hp[c][0])break;[hp[c],hp[i]]=[hp[i],hp[c]];i=c}}return r[1]};
    g[s]=0;push(s,h(s));while(hp.length){const k=pop();if(done[k])continue;done[k]=1;if(k===e)break;const i=k%W,j=k/W|0;
      for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const x=i+di,y=j+dj;if(x<0||y<0||x>=W||y>=H)continue;const q=y*W+x;if(this.g[q]||done[q])continue;if(di&&dj&&(this.g[j*W+x]||this.g[y*W+i]))continue;
        const c=g[k]+(di&&dj?1.414:1)*(1+1.6/Math.max(1,this.near[q]));if(c<g[q]){g[q]=c;from[q]=k;push(q,c+h(q))}}}
    if(s!==e&&from[e]<0)return null;const L=[];for(let k=e;k>=0;k=from[k]){L.push([this.x0+(k%W+.5)*this.s,this.z0+((k/W|0)+.5)*this.s]);if(k===s)break}L.reverse();
    L[0]=[ax,az];L.push(this.free(bx,bz)?[bx,bz]:L[L.length-1]);
    const P=[L[0]];let i=0;while(i<L.length-1){let j=Math.min(L.length-1,i+16);while(j>i+1&&!this.line(...L[i],...L[j]))j--;P.push(L[j]);i=j}return P},
};

/* ---------- 畫布材質 ---------- */
const rnd=(()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647})();
function cv(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c}
function tex(c,rx=1,ry=1,srgb=true){const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const shade=(hex,k)=>'#'+new T.Color(hex).offsetHSL(0,0,k).getHexString();
const planks=(base,n=8)=>cv(512,512,(g,w,h)=>{const r=h/n;for(let j=0;j<n;j++){let x=-rnd()*200;while(x<w){const L=150+rnd()*180;g.fillStyle=shade(base,(rnd()-.5)*.07);g.fillRect(x,j*r,L,r);g.strokeStyle='rgba(60,35,15,.10)';for(let k=0;k<5;k++){const y=j*r+rnd()*r;g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+L*.3,y+4*rnd(),x+L*.6,y-4*rnd(),x+L,y);g.stroke()}g.fillStyle='rgba(50,28,12,.34)';g.fillRect(x,j*r,1.5,r);x+=L}g.fillStyle='rgba(50,28,12,.34)';g.fillRect(0,j*r,w,1.5)}});
const stone=(base,n=4)=>cv(512,512,(g,w,h)=>{const r=w/n;for(let j=0;j<n;j++)for(let i=0;i<n;i++){g.fillStyle=shade(base,(rnd()-.5)*.025);g.fillRect(i*r,j*r,r,r)}for(let k=0;k<26;k++){g.strokeStyle=`rgba(120,105,85,${.04+rnd()*.07})`;g.lineWidth=.6+rnd()*1.6;let x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);for(let q=0;q<5;q++)g.lineTo(x+=rnd()*90-30,y+=rnd()*90-30);g.stroke()}g.fillStyle='rgba(110,95,78,.28)';for(let i=0;i<n;i++){g.fillRect(i*r,0,1.5,h);g.fillRect(0,i*r,w,1.5)}});
const weave=base=>cv(256,256,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let k=0;k<9000;k++){g.fillStyle=`rgba(${rnd()<.5?'255,250,235':'40,30,20'},${rnd()*.07})`;g.fillRect(rnd()*w,rnd()*h,2.4,1.2)}});
const slats=base=>cv(256,64,(g,w,h)=>{const n=16,r=w/n;for(let i=0;i<n;i++){const q=g.createLinearGradient(i*r,0,(i+1)*r,0);q.addColorStop(0,shade(base,-.16));q.addColorStop(.16,shade(base,.02));q.addColorStop(.75,shade(base,.05));q.addColorStop(1,shade(base,-.2));g.fillStyle=q;g.fillRect(i*r,0,r+1,h)}});
const lawn=()=>cv(256,256,(g,w,h)=>{g.fillStyle='#6d8f4a';g.fillRect(0,0,w,h);for(let k=0;k<7000;k++){g.fillStyle=['rgba(60,90,35,.25)','rgba(150,180,90,.22)','rgba(90,125,55,.3)'][k%3];g.fillRect(rnd()*w,rnd()*h,1.6,3)}});
const blob=()=>cv(128,128,(g,w)=>{const q=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.45,'rgba(255,255,255,.62)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,w,w)});
const ripple=()=>{const n=128,c=cv(n,n,()=>{}),g=c.getContext('2d'),im=g.createImageData(n,n),H=(x,y)=>{let v=0;for(const[a,b,p,q]of[[1,2,0,1],[3,-1,1.7,.6],[-2,3,.4,.5],[5,2,2.2,.28],[2,-6,3.1,.22]])v+=q*Math.sin((x*a+y*b)*2*Math.PI/n+p);return v};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=(y*n+x)*4;im.data[k]=128+(H(x+1,y)-H(x-1,y))*150;im.data[k+1]=128+(H(x,y+1)-H(x,y-1))*150;im.data[k+2]=255;im.data[k+3]=255}g.putImageData(im,0,0);return c};

/* ---------- 建場景 ---------- */
export function buildWorld(scene,{lite=false}={}){
  NAV.init();SEATS.length=0;
  const bk={},_c=new T.Color();let M=new T.Matrix4();
  const mk=(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(sx,sy,sz));
  const at=(x,z,ry,f,y=0)=>{const p=M;M=p.clone().multiply(mk(x,y,z,0,ry));f();M=p};
  const put=(mat,geo,col,m)=>{let g=geo.index?geo.toNonIndexed():geo.clone();for(const a of Object.keys(g.attributes))if(!['position','normal','uv'].includes(a))g.deleteAttribute(a);g.applyMatrix4(M.clone().multiply(m));
    _c.set(col);const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=_c.r;a[i*3+1]=_c.g;a[i*3+2]=_c.b}g.setAttribute('color',new T.BufferAttribute(a,3));(bk[mat]=bk[mat]||[]).push(g);return g};
  const _rb={};const rb=(w,h,d,r)=>{const k=[w,h,d,r].map(v=>v.toFixed(3)).join();return _rb[k]=_rb[k]||(r<=.012||lite&&r<.03?new T.BoxGeometry(w,h,d):new T.RoundedBoxGeometry(w,h,d,!lite&&r>=.05?2:1,r))}; // 小東西不做圓角，省面數
  /* box：y 是底面高度 */
  const box=(mat,col,w,h,d,x,y,z,o={})=>put(mat,rb(w,h,d,Math.min(o.r??.025,w/2.01,h/2.01,d/2.01)),col,mk(x,y+h/2,z,o.rx||0,o.ry||0,o.rz||0));
  const cyl=(mat,col,rt,rb,h,x,y,z,o={})=>put(mat,new T.CylinderGeometry(rt,rb,h,o.seg||(lite?14:24),1,!!o.open,o.a0||0,o.a||Math.PI*2),col,mk(x,y+h/2,z,o.rx||0,o.ry||0,o.rz||0));
  const sph=(mat,col,r,x,y,z,o={})=>put(mat,new T.SphereGeometry(r,o.seg||16,o.seg2||12),col,mk(x,y,z,o.rx||0,o.ry||0,o.rz||0,o.sx||1,o.sy||1,o.sz||1));
  const lathe=(mat,col,pts,x,y,z,s=1)=>put(mat,new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),lite?14:22),col,mk(x,y,z,0,0,0,s,s,s));
  const quad=(mat,col,w,d,x,y,z,o={})=>{const g=new T.PlaneGeometry(w,d);if(o.tile){const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*w/o.tile,u.getY(i)*d/o.tile)}return put(mat,g,col,mk(x,y,z,-Math.PI/2,0,o.rz||0))};
  const ao=(w,d,x,z,k=.5,y=.013)=>put(k>.6?'ao2':'ao',new T.PlaneGeometry(w,d),'#1c1208',mk(x,y,z,-Math.PI/2));
  const pool=(r,x,z,y=.016)=>put('pool',new T.PlaneGeometry(r*2,r*2),'#ffc988',mk(x,y,z,-Math.PI/2));
  const halo=(r,x,y,z)=>halos.push([...new T.Vector3(x,y,z).applyMatrix4(M).toArray(),r]);const halos=[];
  const blk=(w,d,x=0,z=0,pad)=>{let a=[1e9,1e9,-1e9,-1e9];for(const[i,j]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const v=new T.Vector3(x+i*w/2,0,z+j*d/2).applyMatrix4(M);a=[Math.min(a[0],v.x),Math.min(a[1],v.z),Math.max(a[2],v.x),Math.max(a[3],v.z)]}NAV.block(...a,pad)};
  /* 葉片：一團一團放，最後變成一個 InstancedMesh */
  const leaves=[];const leaf=(x,y,z,r,n,col,o={})=>{const v=new T.Vector3(x,y,z).applyMatrix4(M);n=Math.round(n*(lite?.5:1));for(let i=0;i<n;i++){const a=rnd()*6.283,u=rnd()*2-1,q=Math.sqrt(1-u*u),R=r*(.62+.38*Math.cbrt(rnd())),nx=Math.cos(a)*q,ny=Math.max(u,o.flat??-.55),nz=Math.sin(a)*q;leaves.push([v.x+nx*R*(o.sx||1),v.y+ny*R*(o.sy||.82),v.z+nz*R*(o.sx||1),nx,ny+.35,nz,(o.size||.17)*(.75+rnd()*.6)*(lite?1.3:1),col,rnd()])}};

  const sit=(h,dz=.06,dx=0)=>{const v=new T.Vector3(dx,0,dz).applyMatrix4(M),e=M.elements;SEATS.push(Object.assign([v.x,v.z,Math.atan2(e[8],e[10]),'sit','idle',h>.6?h-.5:0],{h}))};

  /* ---- 基本色 ---- */
  const W={wall:'#efe6d8',cream:'#e9dfcf',wood:'#a5764c',dark:'#5b3d28',frame:'#40362e',brass:'#c8a25a',gold:'#e0ac48',green:'#3c5a41',leather:'#8b5a38',white:'#f6f1e8',black:'#1d1b1a',steel:'#9aa0a3'};
  /* ---- 植栽 ---- */
  const pot=(x,z,s=1,col='#e6ddcf')=>{lathe('satin',col,[[0,0],[.15,0],[.2,.06],[.235,.34],[.215,.35],[.2,.3],[0,.3]],x,0,z,s);ao(.95*s,.95*s,x,z,.7);blk(.4*s,.4*s,x,z,.16)};
  const blade=(L,w,bend)=>{const g=new T.PlaneGeometry(w,L,2,6),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=(p.getY(i)/L+.5),x=p.getX(i),k=Math.sin(Math.PI*Math.min(1,v*.86+.1));p.setXYZ(i,x*k,v*L*Math.cos(v*bend*.75),v*L*Math.sin(v*bend)*.9+Math.abs(x)*k*.35)}g.computeVertexNormals();return g};
  const palm=(x,z,s=1,n=11)=>{pot(x,z,s);for(let i=0;i<n;i++){const a=i*2.399+rnd()*.4,t=i/n,L=(.62+.5*t+rnd()*.12)*s;put('leafd',blade(L,.2*s,1.35-.75*t),['#4f7d3d','#5f9148','#3f6b35','#6ea052'][i%4],mk(x,.3*s,z,0,a))}};
  const bush=(x,z,s=1,col='#5b8a43',n=70)=>{pot(x,z,s);leaf(x,.68*s,z,.36*s,n,col,{size:.15*s})};
  const box2=(w,x,z,ry=0)=>at(x,z,ry,()=>{box('satin','#cfc4b2',w,.36,.4,0,0,0);for(let i=0;i<w/.42;i++)leaf(-w/2+.25+i*.42,.5,0,.24,34,['#5b8a43','#6d9b4e','#4b7a3c'][i%3],{size:.13});ao(w+.4,.9,0,0,.6);blk(w,.4)});
  const flowers=(x,y,z,col='#f7efe6',s=1)=>{lathe('gloss','#dfe7e4',[[0,0],[.05,0],[.06,.09],[.035,.16],[.045,.18]],x,y,z,s);for(let i=0;i<9;i++){const a=i*2.4,r=.075*Math.sqrt(i/9+.1)*s;sph('matte',i%3?col:shade(col,-.08),.035*s,x+Math.cos(a)*r*1.3,y+(.25+.05*Math.cos(i*3))*s,z+Math.sin(a)*r*1.3,{seg:8,seg2:6})}leaf(x,y+.2*s,z,.09*s,10,'#5d8a45',{size:.08*s})};
  /* ---- 家具 ---- */
  const chair=(x,z,ry,col=W.cream,o={})=>at(x,z,ry,()=>{ // 辦公椅，人坐下時面向 +z
    box('fabric',col,.5,.09,.48,0,.42,0,{r:.04});box('fabric',col,.46,.5,.08,0,.54,-.25,{r:.04,rx:-.12});for(const s of[-1,1]){box('satin',W.frame,.045,.03,.3,s*.27,.64,-.03);box('satin',W.frame,.03,.2,.03,s*.27,.45,-.03)}
    cyl('metal',W.steel,.03,.03,.32,0,.1,0,{seg:10});for(let i=0;i<5;i++)box('satin',W.frame,.05,.04,.27,Math.sin(i*1.257)*.13,.06,Math.cos(i*1.257)*.13,{ry:i*1.257});ao(.95,.95,0,0,.5);sit(.51,.08);if(!o.free)blk(.46,.46,0,0,.12)});
  const seat=(x,z,ry,col=W.leather,wood=W.wood)=>at(x,z,ry,()=>{ // 木腳餐椅
    box('fabric',col,.46,.07,.44,0,.42,0,{r:.03});box('fabric',col,.44,.36,.05,0,.56,-.21,{r:.025,rx:-.14});for(const a of[-1,1])for(const b of[-1,1])cyl('satin',wood,.018,.014,.43,a*.19,0,b*.17,{seg:8});ao(.72,.72,0,0,.5);sit(.49)});
  const arm=(x,z,ry,col=W.green)=>at(x,z,ry,()=>{box('fabric',col,.74,.26,.7,0,.14,0,{r:.09});box('fabric',col,.6,.12,.56,0,.36,.04,{r:.05});box('fabric',col,.74,.5,.18,0,.3,-.29,{r:.08,rx:-.13});for(const s of[-1,1])box('fabric',col,.14,.3,.62,s*.33,.28,.02,{r:.06});for(const a of[-1,1])for(const b of[-1,1])cyl('satin',W.dark,.02,.014,.15,a*.28,0,b*.26,{seg:8});ao(1.2,1.15,0,0,.6);sit(.48,.03);blk(.74,.7)});
  const lamp=(x,y,z,s=1,col='#ffdba6')=>{cyl('metal',W.brass,.07*s,.08*s,.02*s,x,y,z,{seg:14});cyl('metal',W.brass,.011*s,.011*s,.26*s,x,y+.02*s,z,{seg:8});cyl('glow',col,.085*s,.13*s,.17*s,x,y+.25*s,z,{seg:18});halo(.62*s,x,y+.32*s,z)};
  const floorLamp=(x,z)=>{cyl('metal',W.brass,.14,.15,.02,x,0,z);cyl('metal',W.brass,.013,.013,1.4,x,.02,z,{seg:8});cyl('glow','#ffdba6',.13,.2,.26,x,1.38,z,{seg:20});halo(1,x,1.5,z);pool(1.3,x,z);blk(.25,.25,x,z,.1)};
  const lantern=(x,z)=>{box('glow','#ffc676',.17,.3,.17,x,.05,z,{r:.03});box('satin',W.frame,.2,.05,.2,x,0,z);halo(.6,x,.2,z);pool(.9,x,z)};
  const screens=[]; // 會顯示真實資料的螢幕
  const panel=(id,part,w,h,x,y,z,ry=0,rx=0)=>{const px=lite?300:420;const c=document.createElement('canvas');c.width=Math.round(px*Math.min(part==='sign'?4.8:1.8,w/h)*(part==='sign'?.6:1));c.height=px*(part==='sign'?.6:1);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,toneMapped:false}));m.applyMatrix4(M.clone().multiply(mk(x,y,z,rx,ry)));scene.add(m);screens.push({id,part,c,t,m})};
  const tv=(id,part,w,h,x,y,z,ry=0)=>at(x,z,ry,()=>{box('gloss',W.black,w+.08,h+.08,.06,0,y-.04,0,{r:.02});panel(id,part,w,h,0,y+h/2,.034)});
  const monitor=(id,part,x,y,z,ry=0,w=.62,h=.36)=>at(x,z,ry,()=>{box('satin',W.black,w+.03,h+.03,.03,0,y+.12,0,{r:.012});box('satin',W.steel,.05,.16,.04,0,y,-.03);box('satin',W.steel,.2,.012,.14,0,y,-.02);if(part)panel(id,part,w,h,0,y+.12+(h+.03)/2,.0165)});
  const laptop=(x,y,z,ry=0,id,part)=>at(x,z,ry,()=>{box('metal','#b9bcc0',.34,.015,.23,0,y,0,{r:.006});box('satin','#24262b',.3,.004,.12,0,y+.014,-.02,{r:.002});at(0,-.115,0,()=>{box('metal','#b9bcc0',.34,.22,.012,0,y+.01,-.03,{r:.006,rx:-.28});if(part)panel(id,part,.315,.195,0,y+.122,-.021,0,-.28)})});
  const keyb=(x,y,z,ry=0)=>at(x,z,ry,()=>{box('satin','#e9e7e3',.4,.015,.13,0,y,0,{r:.006});box('satin','#e9e7e3',.06,.02,.09,.3,y,0,{r:.01})});
  const papers=(x,y,z)=>{for(let i=0;i<4;i++)box('matte','#fbf8f1',.21,.004,.29,x+rnd()*.03,y+i*.005,z+rnd()*.03,{r:.001,ry:rnd()*.5-.25})};
  const mug=(x,y,z,col='#f4efe6')=>{lathe('gloss',col,[[0,0],[.03,0],[.036,.075],[.031,.075],[.027,.01]],x,y,z)};
  const desk=(w,d,top=W.wood,body=W.dark,o={})=>{box('wood',top,w,.055,d,0,.7,0,{r:.02});if(o.solid){box('slat',body,w-.16,.64,.04,0,.05,o.solid*(d/2-.08));box('satin',body,.05,.68,d-.12,-w/2+.09,.02,0);box('satin',body,.05,.68,d-.12,w/2-.09,.02,0)}else for(const a of[-1,1]){box('satin',W.frame,.05,.7,.05,a*(w/2-.08),0,-d/2+.08);box('satin',W.frame,.05,.7,.05,a*(w/2-.08),0,d/2-.08);box('satin',W.frame,.05,.04,d-.16,a*(w/2-.08),.66,0)}ao(w+.6,d+.6,0,0,.75);blk(w,d,0,0,.2)};
  const bcol=['#c9b28a','#8d5a43','#46624f','#e8dfce','#7b2f3b','#3a4c66','#b88a4a','#d8c9b0','#6b7f5a'];
  const shelf=(w,h,o={})=>{const d=.34,n=Math.round(h/.42),nx=Math.max(1,Math.round(w/.85));box('wood',o.col||W.wood,w,h,.03,0,0,-d/2+.015);for(let i=0;i<=n;i++)box('wood',o.col||W.wood,w,.03,d,0,Math.min(h-.03,i*(h-.03)/n),0,{r:.006});for(let i=0;i<=nx;i++)box('wood',o.col||W.wood,.03,h,d,-w/2+.015+i*(w-.03)/nx,0,0,{r:.006});
    for(let i=0;i<n;i++)for(let k=0;k<nx;k++){const x0=-w/2+.05+k*(w-.03)/nx,ww=(w-.03)/nx-.06,y=i*(h-.03)/n+.03,hh=(h-.03)/n-.05;if(o.light)box('glow','#ffd9a0',ww,.012,.02,x0+ww/2,y+hh+.005,.1,{r:.003});
      const t=(i*7+k*5+(o.seed||0))%5;if(o.binder){for(let b=0;b*.075<ww-.05;b++)box('satin',['#e9e4da','#cfc3d6','#a294b3','#f3eee4'][(b+i+k)%4],.066,.27,.24,x0+.035+b*.075,y,0,{r:.008});continue}
      if(t===1){lathe('satin','#d9cdb9',[[0,0],[.05,0],[.09,.08],[.05,.17],[.035,.2]],x0+ww/2,y,0);continue}if(t===3){leaf(x0+ww/2,y+.16,.02,.13,22,'#5d8a45',{size:.09});cyl('satin','#e9e2d5',.055,.045,.1,x0+ww/2,y,0,{seg:12});continue}
      let x=x0;while(x<x0+ww*(t===0?1:.72)-.04){const bw=.028+rnd()*.03,bh=.19+rnd()*.1;box('matte',(o.books||bcol)[Math.floor(rnd()*(o.books||bcol).length)],bw,Math.min(bh,hh-.02),.2,x+bw/2,y,-.01,{r:.004});x+=bw+.003}}
    ao(w+.3,.9,0,.12,.6);blk(w,d,0,0,.14)};
  const trophy=(x,y,z,s=1)=>{box('satin','#2a201b',.16*s,.07*s,.16*s,x,y,z,{r:.01});lathe('gold',W.gold,[[0,0],[.055,0],[.045,.02],[.016,.05],[.018,.11],[.05,.14],[.085,.2],[.098,.3],[.104,.31],[.092,.305],[.075,.2],[0,.15]],x,y+.07*s,z,s);for(const a of[-1,1])put('gold',new T.TorusGeometry(.05*s,.009*s,8,16,Math.PI*1.2),W.gold,mk(x+a*.1*s,y+.3*s,z,0,0,a>0?-1.9:1.25))};
  const cabinet=(w,h,rows,cols)=>{box('wood','#8a5a3a',w,.62,.42,0,0,0);box('wood','#8a5a3a',w,h-.62,.03,0,.62,-.2);for(const a of[-1,1])box('wood','#8a5a3a',.05,h,.42,a*(w/2-.025),0,0);box('wood','#8a5a3a',w,.05,.42,0,h-.05,0);for(let j=0;j<rows;j++){const y=.62+j*(h-.67)/rows;if(j)box('glass','#dff0ee',w-.1,.02,.38,0,y-.02,0,{r:.005});box('glow','#ffd79a',w-.12,.015,.02,0,y+(h-.67)/rows-.05,-.17,{r:.004});for(let i=0;i<cols;i++)trophy(-w/2+.05+(i+.5)*(w-.1)/cols,y,-.02,(h-.67)/rows*(1.7+.35*((i+j)%2)))}halo(1.5,0,h*.6,.1);pool(1.6,0,.8);ao(w+.4,1,0,.15,.7);blk(w,.44)};
  const rug=(w,d,x,z,col,o={})=>{if(o.round){put('rug',new T.CircleGeometry(w/2,48),col,mk(x,.011,z,-Math.PI/2));put('rug',new T.RingGeometry(w/2-.14,w/2-.07,48),shade(col,-.12),mk(x,.0125,z,-Math.PI/2));return}quad('rug',col,w,d,x,.011,z,{tile:1.2});for(const[a,b,c,e]of[[w-.3,.05,0,d/2-.17],[w-.3,.05,0,-d/2+.17],[.05,d-.3,w/2-.17,0],[.05,d-.3,-w/2+.17,0]])quad('rug',shade(col,-.12),a,b,x+c,.0125,z+e,{tile:1.2})};
  const frame=(w,h,x,y,z,col='#cdbfa6',ry=0)=>at(x,z,ry,()=>{box('satin',W.brass,w,h,.03,0,y,0,{r:.008});box('matte','#fbf6ec',w-.05,h-.05,.032,0,y+.025,.002,{r:.004});box('matte',col,w*.6,h*.6,.034,0,y+h*.2,.003,{r:.004})});
  const pendant=(x,y,z,r=.13)=>{cyl('satin',W.frame,.006,.006,2.75-y,x,y+r,z,{seg:6});sph('glow','#ffe0ad',r,x,y,z,{seg:18});halo(r*5,x,y,z)};
  const sofaArc=(cx,cz,r,a0,a1,col)=>{const n=Math.max(4,Math.round((a1-a0)/.34)),st=(a1-a0)/n;for(let i=0;i<n;i++){const a=a0+(i+.5)*st;at(cx+Math.sin(a)*r,cz+Math.cos(a)*r,a+Math.PI,()=>{const w=2*r*Math.tan(st/2);box('fabric',col,w*.99,.3,.82,0,.1,0,{r:.09});box('fabric',shade(col,.025),w*.94,.14,.6,0,.36,.09,{r:.06});box('fabric',col,w*1.18,.5,.2,0,.3,-.36,{r:.09,rx:-.12});if(i%2)box('fabric',i%4===1?W.green:'#cdb48c',.38,.36,.12,rnd()*.1,.5,-.17,{r:.055,rx:-.35,rz:.1});ao(w+.5,1.3,0,0,.6);sit(.5);blk(w,.8,0,0,.12)})}};
  const roundTable=(x,z,r,h,col=W.wood)=>{cyl('wood',col,r,r,.05,x,h-.05,z,{seg:40});cyl('slat',W.dark,r*.55,r*.7,h-.06,x,.02,z,{seg:28});ao(r*2.7,r*2.7,x,z,.7);NAV.disc(x,z,r,.2)};

  /* ---- 樓板、庭園、水池 ---- */
  box('matte','#d8ccb8',34.6,1.3,25.6,0,-1.36,.3,{r:.25});box('matte','#c2b39b',36.2,1,27.4,0,-2.2,.3,{r:.3});
  quad('lawn','#ffffff',33.8,24.8,0,-.045,.3,{tile:3});
  quad('floor','#ffffff',15.4,12.3,0,.002,.95,{tile:3.2});quad('floor','#fff4e6',15.8,5.6,0,.002,-7.9,{tile:3.2});
  quad('floor','#ffffff',7.5,12.2,-11.35,.002,1,{tile:3.2});quad('floor','#ffffff',7.5,12.2,11.35,.002,1,{tile:3.2});
  quad('stone','#ffffff',26,4.8,0,.003,9.45,{tile:3.4});box('matte','#ddd2bf',26.2,.16,.3,0,-.15,11.9,{r:.04});
  for(const s of[-1,1]){box('satin','#e5dac8',1.7,.18,8.6,s*16.2,-.07,.6,{r:.05});quad('water','#ffffff',1.36,8.2,s*16.2,.118,.6,{tile:2.2});}
  for(const s of[-1,1]){box('satin','#e5dac8',5.6,.18,1.9,s*12.2,-.07,-7.2,{r:.05});quad('water','#ffffff',5.2,1.5,s*12.2,.118,-7.2,{tile:2.2})}
  const garden=(x,z,s=1)=>{leaf(x,.28*s,z,.5*s,Math.round(74*s),['#5b8a43','#6d9b4e','#47733a','#7fa653'][Math.floor(rnd()*4)],{size:.19,sy:.7,flat:-.2});ao(1.5*s,1.5*s,x,z,.6,-.035)};
  const tree=(x,z,s=1,col='#5f9148')=>{cyl('matte','#7a5a3e',.05*s,.09*s,1.3*s,x,-.05,z,{seg:9});for(let i=0;i<5;i++){const a=i*1.257;leaf(x+Math.cos(a)*.42*s,(1.55+.2*Math.sin(i*2))*s,z+Math.sin(a)*.42*s,.5*s,58,i%2?col:shade(col,.045),{size:.2*s})}leaf(x,2.05*s,z,.55*s,70,shade(col,.06),{size:.2*s});ao(2.4*s,2.4*s,x,z,.6,-.035)};
  for(let i=0;i<9;i++){garden(-16.4+rnd()*.7,-6+i*1.5+(i>1?1:0),.9+rnd()*.4);garden(16.4-rnd()*.7,-6+i*1.5+(i>1?1:0),.9+rnd()*.4)}
  for(let i=0;i<17;i++)garden(-15.8+i*1.98,-11.55+rnd()*.3,.8+rnd()*.4);for(const s of[-1,1])for(let i=0;i<4;i++)garden(s*(8.9+i*1.9),-5.5+rnd()*.2,.72+rnd()*.25);
  for(const[x,z,s]of[[-15.7,-10.4,1.25],[-13.2,-10.6,1.05],[-10.4,-10.4,1.3],[15.7,-10.4,1.25],[13,-10.7,1.05],[10.3,-10.4,1.3],[-16.2,8.4,1.2],[-14.6,11,1.15],[16.2,8.4,1.2],[14.7,11,1.15],[-9.1,-9,1],[9.1,-9,1]])tree(x,z,s,['#5f9148','#6ea052','#4f7f3f'][Math.floor(rnd()*3)]);
  for(let i=0;i<4;i++){garden(-16.6+rnd(),7+i*1.35,1);garden(16.6-rnd(),7+i*1.35,1)}

  /* ---- 牆與玻璃 ---- */
  const wall=(x0,z0,x1,z1,h,o={})=>{const L=Math.hypot(x1-x0,z1-z0),a=Math.atan2(-(z1-z0),x1-x0);at((x0+x1)/2,(z0+z1)/2,a,()=>{box(o.mat||'matte',o.col||W.wall,L+.02,h,.12,0,0,0,{r:.012});box('wood',o.cap||'#8f6340',L+.06,.045,.17,0,h,0,{r:.012});quad('ao','#1c1208',L,.7,0,.012,.35);blk(L,.12,0,0,.2)})};
  const glass=(x0,z0,x1,z1,h=2.1,o={})=>{const L=Math.hypot(x1-x0,z1-z0),a=Math.atan2(-(z1-z0),x1-x0);at((x0+x1)/2,(z0+z1)/2,a,()=>{const n=Math.max(1,Math.round(L/1.5));put('glass',new T.PlaneGeometry(L,h-.1),'#d9ecec',mk(0,h/2,0));for(let i=0;i<=n;i++)box('satin',W.frame,.045,h,.06,-L/2+i*L/n,0,0,{r:.01});box('satin',W.frame,L+.04,.05,.07,0,h-.05,0,{r:.01});box('satin',W.frame,L,.06,.07,0,0,0,{r:.01});if(!o.open)blk(L,.1,0,0,.2)})};
  // 後排兩間：後牆是大面落地窗
  glass(-7.9,-10.6,7.9,-10.6,2.7);wall(-7.9,-10.55,-7.9,-5.2,1.5);wall(7.9,-10.55,7.9,-5.2,1.5);wall(0,-10.55,0,-5.2,1.6,{mat:'slat',col:W.wood});
  glass(-7.9,-5.2,-4.7,-5.2,1.9);glass(-3.3,-5.2,0,-5.2,1.9);glass(0,-5.2,3.3,-5.2,1.9);glass(4.7,-5.2,7.9,-5.2,1.9);
  // 左側兩間
  wall(-15,-4.9,-7.7,-4.9,2.1,{mat:'slat',col:'#b98d5f'});glass(-15,-4.9,-15,6.9,2.1);wall(-15,1,-7.7,1,1.3,{col:'#e4d8c5'});wall(-15,6.95,-7.7,6.95,.7,{col:'#e4d8c5'});
  glass(-7.7,-4.9,-7.7,-1.9,2);glass(-7.7,-.5,-7.7,1,2);glass(-7.7,1,-7.7,3.9,2);glass(-7.7,5.3,-7.7,6.95,2);
  // 右側三間
  wall(7.7,-4.9,15,-4.9,2.1,{mat:'slat',col:'#a98a5c'});glass(15,-4.9,15,6.9,2.1);wall(7.7,-1,15,-1,1.3,{mat:'slat',col:'#7b2f3b'});wall(7.7,3,15,3,1.3,{col:'#e6dde3'});wall(7.7,6.95,15,6.95,.7,{col:'#e4d8c5'});
  for(const[a,b]of[[-4.9,-3.6],[-2.2,-1],[-1,.2],[1.6,3],[3,4.2],[5.6,6.95]])glass(7.7,a,7.7,b,2);
  // 前排
  wall(-12.6,7.1,-4.6,7.1,1.35,{mat:'slat',col:'#b98d5f'});wall(4.6,7.1,12.6,7.1,1.35,{mat:'slat',col:'#b98d5f'});wall(-3.1,7.1,3.1,7.1,1.75,{col:'#d9d2c6'});
  NAV.block(-15.6,7,-12.6,11.9);NAV.block(12.6,7,15.6,11.9);NAV.block(-15.6,-11,-7.9,-4.9);NAV.block(7.9,-11,15.6,-4.9);NAV.block(-15.6,11.6,15.6,12.4);NAV.block(-15.6,-11,-15,12);NAV.block(15,-11,15.6,12);

  /* ---- 我的辦公室 ---- */
  rug(5,3.4,-4.1,-7.7,'#e3d6c0');
  at(-4.1,-8.4,0,()=>{desk(2.4,.95,'#8a5836','#6d4329',{solid:1});laptop(0,.755,-.24,Math.PI,'my-office','lap');papers(.6,.755,-.05);lamp(-.95,.755,.05);flowers(.95,.755,.12,'#fbf5ec',.9)});chair(-4.1,-9.28,0,'#e8dcc8',{free:1});
  arm(-5.5,-6.6,2.5,'#e6dac6');arm(-2.7,-6.6,-2.5,'#e6dac6');at(-7.55,-8.2,Math.PI/2,()=>shelf(2.6,1.45,{light:1,seed:1}));palm(-7.3,-10,1.25);palm(-.7,-10,1.2);floorLamp(-7.3,-6);bush(-.6,-5.8,.9);
  /* ---- 秘書長辦公室 ---- */
  rug(5,3.4,4.1,-7.7,'#dcd5bf');
  at(4.1,-8.4,0,()=>{desk(2.5,1,'#8a5836','#244b43',{solid:1});laptop(0,.755,-.26,Math.PI,'athena','lap');papers(-.65,.755,0);papers(.75,.755,-.15);lamp(1,.755,.12);flowers(-1.02,.755,.15,'#fbf5ec',.9)});chair(4.1,-9.3,0,'#efe6d6',{free:1});
  arm(2.7,-6.6,2.5,'#2f5647');arm(5.5,-6.6,-2.5,'#2f5647');at(7.55,-8.2,-Math.PI/2,()=>shelf(2.8,1.45,{light:1,col:'#3d5a4c',seed:3}));palm(.7,-10,1.2);palm(7.3,-10,1.25);floorLamp(7.3,-6);tv('athena','wall',1.5,.84,.13,.72,-7.6,Math.PI/2);
  /* ---- 教育訓練中心 ---- */
  tv('hannah','wall',2.7,1.5,-11.35,.72,-4.78);box('wood','#a5764c',3.4,.12,1,-11.35,0,-4.3,{r:.02});
  for(let j=0;j<2;j++)for(let i=0;i<3;i++){const x=-13.35+i*1.95,z=-2.15+j*1.65;at(x,z,0,()=>{box('wood','#c39a6c',1.45,.045,.5,0,.7,0);for(const a of[-1,1])box('satin',W.frame,.04,.7,.4,a*.62,0,0);ao(1.9,1,0,0,.6);blk(1.45,.5,0,0,.16);papers(-.35,.745,0);laptop(.3,.745,-.02,Math.PI)});seat(x-.36,z+.5,Math.PI,W.leather);seat(x+.36,z+.5,Math.PI,W.leather);NAV.block(x-.6,z+.3,x+.6,z+.72,.05)}
  at(-8.75,-3.75,-Math.PI/2,()=>{desk(1.5,.66,'#b98d5f');monitor('hannah','mon',0,.755,.1,Math.PI);keyb(0,.755,-.18,Math.PI)});palm(-14.5,-4.4,1.15);palm(-14.5,.4,1.1);bush(-8.2,-4.5,.9);
  /* ---- 資訊設計工作室 ---- */
  at(-11.4,2.1,0,()=>{desk(3.4,.8,'#c39a6c','#344a65');monitor('alex','side1',-.78,.755,-.12,.38);monitor('alex','mon',0,.755,-.2,0,.74,.42);monitor('alex','side2',.78,.755,-.12,-.38);keyb(0,.755,.25);mug(.52,.755,.22,'#3f5f86');lamp(-1.5,.755,-.1,.95)});chair(-11.4,2.9,Math.PI,'#59697f',{free:1});
  at(-14.72,3.4,Math.PI/2,()=>shelf(3.2,1.5,{light:1,col:'#40597a',seed:2}));rug(3.4,2.3,-11.2,5.1,'#c3cbd6');roundTable(-11.2,5.2,.55,.45,'#c39a6c');arm(-12.6,5.3,1.4,'#56708f');arm(-9.8,5.3,-1.4,'#56708f');palm(-14.4,6.3,1.15);palm(-8.3,1.7,1.05);floorLamp(-13.9,1.6);mug(-11.1,.45,5.2);
  /* ---- 組織發展中心 ---- */
  sofaArc(11.6,-3,1.75,2.15,4.13,'#4c6a4e');roundTable(11.6,-2.6,.5,.42);papers(11.5,.42,-2.55);flowers(11.8,.42,-2.72,'#f3d9d3',.8);rug(4.6,0,11.6,-2.85,'#ddd2bb',{round:1});
  at(14.3,-2.6,Math.PI/2,()=>{desk(1.6,.7,'#b98d5f');monitor('lucas','mon',0,.755,.12,Math.PI);keyb(0,.755,-.17,Math.PI);lamp(-.65,.755,.1,.9)});tv('lucas','wall',1.9,1.06,11.6,.95,-4.78);palm(8.3,-4.4,1.1);palm(14.5,-4.4,1.1);bush(8.25,-1.6,.85,'#6d9b4e');
  /* ---- 業務推動榮耀室 ---- */
  at(9.35,-.62,0,()=>cabinet(2.3,1.5,2,4));tv('ryan','wall',2.3,1.22,12.3,.62,-.84);at(14.3,1.3,Math.PI/2,()=>{desk(1.6,.7,'#8a5836','#5d2330',{solid:1});monitor('ryan','mon',0,.755,.12,Math.PI);keyb(0,.755,-.17,Math.PI);trophy(.6,.755,.12,.8)});rug(4.2,2.2,11.2,1.2,'#7d4048');roundTable(10.9,1.35,.5,.72,'#8a5836');seat(10.1,1.35,Math.PI/2,'#7a3440');seat(11.7,1.35,-Math.PI/2,'#7a3440');NAV.disc(10.1,1.35,.24,.1);NAV.disc(11.7,1.35,.24,.1);palm(14.5,-.4,1.05);palm(8.25,2.5,1.05);
  /* ---- 總務財務室 ---- */
  at(11.4,3.24,0,()=>shelf(4.4,1.55,{binder:1,col:'#b79a7a'}));at(14.3,5.1,Math.PI/2,()=>{desk(1.9,.74,'#c8a887','#81728d',{solid:1});monitor('elena','mon',-.05,.755,.12,Math.PI);keyb(-.05,.755,-.17,Math.PI);flowers(.75,.755,.14,'#c9a9d6',1);papers(-.72,.755,0)});rug(3.8,2.1,11.2,5.2,'#d3c9d8');at(10.7,5.3,0,()=>{desk(1.7,.75,'#c8a887');laptop(-.35,.755,0,0,'elena','lap');papers(.4,.755,0)});seat(10.35,6.05,Math.PI,'#8c7b9a');seat(11.1,6.05,Math.PI,'#8c7b9a');NAV.block(10.1,5.8,11.3,6.3,.05);palm(8.3,6.3,1.1);palm(14.5,3.6,1.05);bush(14.5,6.5,.85,'#6d9b4e');
  /* 各組自己的椅子（人物會坐） */
  chair(-8.06,-3.75,-Math.PI/2,'#e0cfb4',{free:1});chair(13.55,-2.6,Math.PI/2,'#6d8161',{free:1});chair(13.55,1.3,Math.PI/2,'#7a3440',{free:1});chair(13.55,5.1,Math.PI/2,'#a294b3',{free:1});

  /* ---- 共用會議室（圓形玻璃屋） ---- */
  at(-4.8,.9,0,()=>{const R=2,g0=.6,g1=1.35;cyl('slat','#a5764c',R+.03,R+.03,.5,0,0,0,{seg:56,open:1,a0:g1,a:Math.PI*2-(g1-g0)});put('glass',new T.CylinderGeometry(R,R,1.6,48,1,true,g1,Math.PI*2-(g1-g0)),'#d9ecec',mk(0,1.28,0));for(let i=0;i<=22;i++){const a=g1+i/22*(Math.PI*2-(g1-g0));box('satin',W.frame,.04,2.1,.05,Math.sin(a)*R,0,Math.cos(a)*R,{ry:a})}
    for(let i=0;i<24;i++){const a=g1+(i+.5)/24*(Math.PI*2-(g1-g0));NAV.disc(-4.8+Math.sin(a)*R,.9+Math.cos(a)*R,.13,.18)}put('satin',new T.TorusGeometry(R,.045,8,64),W.frame,mk(0,2.1,0,Math.PI/2));put('glow',new T.TorusGeometry(R-.09,.018,6,64),'#ffd59a',mk(0,2.06,0,Math.PI/2));rug(3.5,0,0,0,'#cdb996',{round:1});ao(4.4,4.4,0,0,.5);tv('meeting','wall',1.25,.7,-.55,1.05,-1.62,.33);pendant(0,2.25,0,.16);pool(1.9,0,0)});
  roundTable(-4.8,.9,.72,.73,'#b98d5f');flowers(-4.8,.73,.9,'#f7efe6',.8);for(let i=0;i<5;i++){const a=.35+i*1.257+.6;const x=-4.8+Math.sin(a)*1.12,z=.9+Math.cos(a)*1.12;seat(x,z,a+Math.PI,'#dfd2bb')}
  /* ---- 中央花園與休憩區 ---- */
  rug(6,0,1.5,1.9,'#ddd0b8',{round:1});put('glow',new T.TorusGeometry(3.12,.02,6,90),'#ffd9a2',mk(1.5,.02,1.9,Math.PI/2));
  sofaArc(1.5,1.9,2,2.2,4.08,'#eee4d2');roundTable(1.5,2.1,.62,.4,'#8a5a3a');flowers(1.5,.4,2.1,'#fbf5ec',1.25);mug(1.85,.4,2.3);arm(-.45,3.2,2.1,'#3f6046');arm(3.4,3.2,-2.1,'#3f6046');lantern(-1.2,4.4);lantern(4.2,4.4);
  cyl('slat','#b98d5f',1.35,1.35,.42,1.5,0,-2.1,{seg:48});cyl('matte','#4a3524',1.27,1.27,.03,1.5,.41,-2.1,{seg:40});put('glow',new T.TorusGeometry(1.4,.022,6,60),'#ffd9a2',mk(1.5,.04,-2.1,Math.PI/2));NAV.disc(1.5,-2.1,1.35,.2);ao(3.9,3.9,1.5,-2.1,.75);pool(2.6,1.5,-2.1,.018);
  { // 中央大樹
    const br=(pts,r0,r1)=>{const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),g=new T.TubeGeometry(c,10,1,8),p=g.attributes.position;for(let i=0;i<=10;i++){const q=c.getPointAt(i/10),r=r0+(r1-r0)*i/10;for(let k=0;k<=8;k++){const n=i*9+k;p.setXYZ(n,q.x+(p.getX(n)-q.x)*r,q.y+(p.getY(n)-q.y)*r,q.z+(p.getZ(n)-q.z)*r)}}put('matte',g,'#7d5b3f',mk(1.5,.4,-2.1))};
    br([[0,0,0],[.05,.6,.03],[-.04,1.2,0],[.04,1.9,-.03]],.17,.09);const tips=[[1.15,2.35,.35],[-1.15,2.3,.25],[.35,2.6,-.95],[-.4,2.55,.9],[.75,2.9,-.3],[-.8,2.85,-.6],[0,3.15,.1]];tips.forEach((t,i)=>{br([[0,1+.12*i,0],[t[0]*.4,1.6+.1*i,t[2]*.4],[t[0]*.85,t[1]-.2,t[2]*.85]],.075,.025);leaf(1.5+t[0],.4+t[1],-2.1+t[2],.72,300,['#5f9148','#6ea052','#7aab58','#548440'][i%4],{size:.19,sy:.66,flat:-.4});for(let k=0;k<3;k++){const a=k*2.1+i;leaf(1.5+t[0]+Math.cos(a)*.55,.32+t[1]+Math.sin(a*2)*.14,-2.1+t[2]+Math.sin(a)*.55,.46,110,['#69994c','#7fb05c','#578642'][k],{size:.17,sy:.66})}})}
  for(let i=0;i<9;i++){const a=i*.7;leaf(1.5+Math.sin(a)*.95,.52,-2.1+Math.cos(a)*.95,.27,42,['#6d9b4e','#5b8a43','#8ab062'][i%3],{size:.12})}
  /* 咖啡吧 */
  at(5.6,-3.4,0,()=>{box('slat','#a5764c',2.5,.96,.55,0,0,.35);box('gloss','#ece6da',2.66,.05,.72,0,.96,.35);box('wood','#8a5a3a',2.7,1.5,.05,0,0,-.62);for(let j=0;j<2;j++){box('wood','#b98d5f',2.4,.035,.24,0,.95+j*.32,-.48);box('glow','#ffd79a',2.3,.012,.02,0,.93+j*.32,-.4);for(let i=0;i<11;i++)cyl(i%3?'gloss':'satin',['#e9e2d5','#5b3d28','#7fa08a','#c9a45c'][(i+j)%4],.045,.05,.12+.05*((i*7)%3),-1.05+i*.21,.985+j*.32,-.48,{seg:12})}box('metal','#b9bcc0',.5,.42,.36,-.75,1.01,.3,{r:.04});box('satin',W.black,.4,.09,.05,-.75,1.3,.48);box('glow','#ffcf8c',.05,.02,.01,-.62,1.34,.507,{r:.002});box('satin',W.black,.13,.07,.16,-.75,1.25,.57,{r:.02});box('satin',W.black,.3,.018,.2,-.75,1.01,.6,{r:.006});for(let i=0;i<3;i++)mug(-.92+i*.11,1.43,.3);mug(-.2,1.01,.3);mug(0,1.01,.24);cyl('metal',W.brass,.016,.016,2.4,0,-1.03,.74,{seg:8,rz:Math.PI/2});for(const a of[-1.1,0,1.1])box('metal',W.brass,.02,.02,.12,a,.16,.69,{r:.004});flowers(.95,1.01,.35,'#f6c9b9',.8);for(let i=0;i<3;i++){pendant(-.8+i*.8,2.05,.4,.13);at(-.2+i*.66,1.25,Math.PI,()=>{cyl('fabric','#8b5a38',.18,.18,.06,0,.62,0);cyl('metal',W.brass,.018,.018,.62,0,0,0,{seg:8});cyl('metal',W.brass,.15,.16,.02,0,0,0);ao(.7,.7,0,0,.5);sit(.68,0)})}blk(1.84,.6,.46,1.1,.06);ao(3.4,2.2,0,.2,.75);pool(1.9,0,1);blk(2.7,1.3,0,-.05,.16)});
  palm(-7.1,-4.3,1.15);palm(6.9,3,1.15);palm(-6.9,5.9,1.2);palm(6.7,6.2,1.15);box2(2.4,-6.15,6.6);box2(2.4,6.15,6.6);lantern(-2.6,6.6);lantern(2.6,6.6);bush(-1.8,-4.4,1);palm(-.3,-4.6,1);
  /* ---- 接待大廳 ---- */
  { // 弧形櫃台
    const n=11;for(let i=0;i<n;i++){const a=-.72+i*1.44/(n-1),R=3.3;at(Math.sin(a)*R,6.1+Math.cos(a)*R,a,()=>{const w=R*1.44/(n-1)*1.05;box(i<3||i>8?'slat':'gloss',i<3||i>8?'#a5764c':'#efe8db',w,1,.42,0,.05,0,{r:.012});box('gloss','#f7f2e8',w+.02,.05,.56,0,1.05,0,{r:.012});box('glow','#ffcf8c',w,.03,.02,0,.03,.215,{r:.004});blk(w,.5,0,0,.18)})}
    ao(5.6,2.2,0,9.1,.6);pool(3,0,9.9);lamp(1.75,1.1,8.85,1.1);flowers(-1.75,1.1,8.85,'#fbf5ec',1.7);monitor('reception','',-.5,1.02,8.95,Math.PI,.46,.28);monitor('reception','',.6,1.02,8.95,Math.PI,.46,.28);
    panel('reception','sign',4.4,.92,0,1.12,7.17);chair(-.5,8.1,0,'#d9ccb6');chair(.6,8.1,0,'#d9ccb6')}
  palm(-2.95,7.75,1.15);palm(2.95,7.75,1.15);
  /* ---- 團隊榮耀展示廊 ---- */
  at(6,7.42,0,()=>cabinet(2.2,1.7,2,3));tv('hall-of-fame','wall',2.6,1.28,8.75,.56,7.24);at(11.3,7.42,0,()=>cabinet(2,1.7,2,3));lantern(4.6,8);lantern(12.35,8);
  at(8.75,9.9,0,()=>{box('fabric','#8b5a38',1.9,.14,.5,0,.32,0,{r:.05});for(const a of[-1,1])box('metal',W.brass,.04,.33,.42,a*.75,0,0,{r:.01});ao(2.3,.9,0,0,.6);blk(1.9,.5)});for(const a of[-1,1])at(8.75+a*.45,9.9,Math.PI,()=>sit(.46,0));
  /* ---- 前排左側等候區 ---- */
  rug(4.6,2.3,-8.6,9.4,'#d8ccb4');at(-8.6,8.2,0,()=>{box('fabric','#e6dac6',2.5,.3,.84,0,.1,0,{r:.09});box('fabric','#efe5d4',2.2,.14,.6,0,.36,.08,{r:.06});box('fabric','#e6dac6',2.5,.52,.2,0,.3,-.36,{r:.09,rx:-.12});for(const a of[-1,1])box('fabric','#e6dac6',.2,.5,.8,a*1.22,.1,.02,{r:.08});box('fabric',W.green,.4,.38,.13,-.75,.5,-.15,{r:.055,rx:-.35});ao(3,1.5,0,0,.6);sit(.5,.08,-.2);sit(.5,.08,.6);blk(2.6,.84)});roundTable(-8.6,9.6,.5,.4,'#8a5a3a');flowers(-8.6,.4,9.6,'#f3d9d3',1);arm(-10.6,9.6,1.57,'#8b5a38');arm(-6.6,9.6,-1.57,'#8b5a38');for(let i=0;i<4;i++)frame(.7,.52,-11.6+i*1.95,.62,7.18,['#8fae9a','#d9b58a','#9db4c9','#c79aa0'][i]);palm(-12.1,7.8,1.2);palm(-5.1,7.8,1.15);lantern(-12.2,10.8);lantern(12.2,10.8);lantern(-4,11.3);lantern(4,11.3);
  for(const s of[-1,1]){box2(3.4,s*10.3,11.35);box2(2.2,s*6,11.35)}

  /* ---- 遠景：海、海岸山脈、城市 ---- */
  const greens=['#4f7a43','#5d8a4c','#436b3b','#6b9655','#7aa35f'];
  const hill=(x,z,w,d,h,col,trees=0)=>{const s1=rnd()*9,s2=rnd()*9,H=(u,v)=>{const f=Math.max(0,1-u*u)*Math.max(0,1-v*v);return h*Math.pow(f,.8)*(.7+.3*Math.sin(u*7+s1)*Math.cos(v*4+s2)+.12*Math.sin(u*19+s2)+.08*Math.sin(v*23+u*9))-1};
    const g=new T.PlaneGeometry(w,d,lite?22:40,lite?12:22),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,H(p.getX(i)/w*2,p.getY(i)/d*2));g.computeVertexNormals();put('far',g,col,mk(x,-7,z,-Math.PI/2));
    for(let i=0;i<trees*(lite?.6:1);i++){const u=(rnd()*2-1)*.92,v=(rnd()*2-1)*.92,y=H(u,v);if(y<.6)continue;put('far',new T.IcosahedronGeometry(1.3+rnd()*2,1),greens[Math.floor(rnd()*5)],mk(x+u*w/2,-7+y+.3,z-v*d/2,rnd(),rnd()*6,0,1.25,.85,1.25))}}; // 山坡上的樹林
  hill(-66,-50,96,52,24,'#55794a',260);hill(-26,-92,120,46,20,'#6f9078',120);hill(-96,-10,70,90,20,'#577c49',170);hill(58,-104,120,40,13,'#86a298');hill(-74,44,60,70,9,'#6b8f55',90);
  { const city=[];for(let i=0;i<(lite?90:190);i++){const x=-14+rnd()*66,z=-63-rnd()*9-Math.abs(x-20)*.1,h=.5+rnd()*rnd()*4.2;box('far',['#e8e0d4','#d9d4cc','#cfd6d9','#efe6d8'][i%4],1+rnd()*1.3,h,1+rnd(),x,-6.6,z,{r:.01});if(rnd()<.8)city.push([x,-6.4+h*rnd(),z+1])}put('far',new T.CylinderGeometry(42,46,1.2,40),'#7c9a6a',mk(22,-7.3,-92,0,0,0,1.25,1,.72));scene.userData.city=city;}

  /* ---------- 材質與合併 ---------- */
  const std=o=>new T.MeshStandardMaterial({vertexColors:true,...o});const blobT=tex(blob());
  const nm=tex(ripple(),1,1,false);
  const mats={matte:std({roughness:.86}),satin:std({roughness:.5}),gloss:std({roughness:.18}),fabric:std({roughness:.96}),metal:std({roughness:.3,metalness:.95}),gold:std({roughness:.2,metalness:1}),
    wood:std({roughness:.55,map:tex(planks('#ffffff',3))}),slat:std({roughness:.62,map:tex(slats('#ffffff'),2,1)}),
    floor:std({roughness:.4,map:tex(planks('#b8987a'))}),stone:std({roughness:.3,map:tex(stone('#ddd5c7'))}),rug:std({roughness:1,map:tex(weave('#ffffff'))}),lawn:std({roughness:1,map:tex(lawn())}),leafd:std({roughness:.6,side:T.DoubleSide}),
    glass:std({roughness:.06,transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide,envMapIntensity:1.6}),water:std({color:'#3fa3ad',roughness:.07,normalMap:nm,normalScale:new T.Vector2(.35,.35)}),
    glow:new T.MeshBasicMaterial({vertexColors:true}),far:std({roughness:1}),
    ao:new T.MeshBasicMaterial({color:'#1c1208',map:blobT,transparent:true,opacity:.42,depthWrite:false}),ao2:new T.MeshBasicMaterial({color:'#1c1208',map:blobT,transparent:true,opacity:.62,depthWrite:false}),
    pool:new T.MeshBasicMaterial({color:'#ffb868',map:blobT,transparent:true,opacity:.2,depthWrite:false,blending:T.AdditiveBlending})};
  const noCast=new Set(['floor','stone','rug','lawn','glass','water','glow','ao','ao2','pool','far']);
  for(const k in bk){const m=new T.Mesh(T.mergeGeometries(bk[k]),mats[k]);m.castShadow=!noCast.has(k);m.receiveShadow=!['glass','glow','ao','ao2','pool','far'].includes(k);m.renderOrder={ao:1,ao2:1,pool:2,glass:6}[k]||0;m.name=k;m.matrixAutoUpdate=false;scene.add(m);bk[k].forEach(g=>g.dispose())}

  /* 葉片：頂點在著色器裡隨風微動 */
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute([0,-.5,0,-.3,.02,.07,0,.05,-.02,.3,.02,.07,0,.55,.04],3));lg.setIndex([0,2,1,0,3,2,1,2,4,2,3,4]);lg.computeVertexNormals();
  const lm=new T.MeshStandardMaterial({roughness:.75,side:T.DoubleSide});const U={uT:{value:0}};
  lm.onBeforeCompile=s=>{s.uniforms.uT=U.uT;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,0.,1.);').replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);mvPosition=instanceMatrix*mvPosition;float ph=mvPosition.x*.9+mvPosition.z*.7;float am=.028*clamp(mvPosition.y*.5,0.,1.4);mvPosition.x+=sin(uT*1.1+ph)*am;mvPosition.z+=cos(uT*.9+ph*1.3)*am*.7;mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`)};
  const im=new T.InstancedMesh(lg,lm,leaves.length),q=new T.Quaternion(),up=new T.Vector3(0,0,1),nv=new T.Vector3(),q2=new T.Quaternion(),mm=new T.Matrix4();
  leaves.forEach((l,i)=>{nv.set(l[3],l[4],l[5]).normalize();q.setFromUnitVectors(up,nv).multiply(q2.setFromAxisAngle(up,l[8]*6.283));mm.compose(new T.Vector3(l[0],l[1],l[2]),q,new T.Vector3(l[6],l[6],l[6]));im.setMatrixAt(i,mm);im.setColorAt(i,_c.set(l[7]).offsetHSL((l[8]-.5)*.03,0,(l[8]-.5)*.09))});
  im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;scene.add(im);

  /* 光暈（燈具周圍） */
  const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(halos.flatMap(h=>h.slice(0,3)),3));hg.setAttribute('sz',new T.Float32BufferAttribute(halos.map(h=>h[3]),1));
  const hm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{k:{value:.4},h:{value:800}},vertexShader:'attribute float sz;uniform float h;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=sz*h/-p.z;}',fragmentShader:'uniform float k;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),2.2)*k;gl_FragColor=vec4(vec3(1.,.72,.38)*a,a);}'});
  const hp=new T.Points(hg,hm);hp.renderOrder=7;hp.frustumCulled=false;scene.add(hp);
  /* 咖啡機：煮咖啡時才看得到的杯子、咖啡和熱氣；k＝開始煮之後幾秒，小於 0 是沒在煮 */
  const CX=4.85,CZ=-2.8,shot=new T.Mesh(new T.CylinderGeometry(.036,.03,.095,18),new T.MeshStandardMaterial({color:'#f6f1e7',roughness:.35})),flow=new T.Mesh(new T.CylinderGeometry(.006,.006,.15,6),new T.MeshStandardMaterial({color:'#4a2a17',roughness:.3}));
  shot.position.set(CX,1.077,CZ);flow.position.set(CX,1.18,CZ);const puff=[0,1,2,3].map(()=>{const e=new T.Sprite(new T.SpriteMaterial({map:blobT,color:'#ffffff',transparent:true,opacity:0,depthWrite:false}));scene.add(e);return e});scene.add(shot,flow);shot.visible=flow.visible=false;puff.forEach(e=>e.visible=false);
  const brew=(k,t)=>{const on=k>=0;shot.visible=on;flow.visible=k>.5&&k<2.1;puff.forEach((e,i)=>{e.visible=on;if(!on)return;const u=(t*.55+i/4)%1;e.position.set(CX+Math.sin(t*1.3+i*2)*.03,1.13+u*.42,CZ+.12);e.scale.setScalar(.1+u*.2);e.material.opacity=.6*Math.sin(Math.PI*u)*Math.min(1,k)})};
  /* 海面與天空 */
  const seaN=nm.clone();seaN.repeat.set(46,46);seaN.needsUpdate=true;const seaM=new T.MeshStandardMaterial({color:'#2f8fae',roughness:.22,normalMap:seaN,normalScale:new T.Vector2(.5,.5)});
  const sea=new T.Mesh(new T.CircleGeometry(420,64),seaM);sea.rotation.x=-Math.PI/2;sea.position.y=-7;scene.add(sea);
  const skyM=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color()},mid:{value:new T.Color()},low:{value:new T.Color()},star:{value:0},cl:{value:0},t:{value:0}},vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 d;uniform vec3 top,mid,low;uniform float star,cl,t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){float y=max(0.,d.y);vec3 c=mix(low,mid,smoothstep(0.,.16,y));c=mix(c,top,smoothstep(.12,.7,y));vec2 q=floor(d.xz/(d.y+.35)*90.);c+=star*step(.9965,h(q))*smoothstep(.05,.3,y)*h(q+3.);if(cl>0.){vec2 w=d.xz/(y+.14)*1.5+vec2(t*.012,0.);float f=n(w)*.5+n(w*2.1+7.)*.28+n(w*4.3+3.)*.15+n(w*8.7)*.07;float e=.72-cl*.55;float a=smoothstep(e,e+.24,f)*smoothstep(0.,.07,y);vec3 k=mix(mix(low,mid,.35),vec3(max(mid.g,low.g)),.4);c=mix(c,k*(1.16-f*.5*cl),a*.92);}gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'});
  const sky=new T.Mesh(new T.SphereGeometry(400,32,20),skyM);sky.frustumCulled=false;scene.add(sky);
  const cg=new T.BufferGeometry();cg.setAttribute('position',new T.Float32BufferAttribute(scene.userData.city.flat(),3));const cm=new T.PointsMaterial({size:.7,color:'#ffd08a',transparent:true,opacity:0,map:blobT,blending:T.AdditiveBlending,depthWrite:false});scene.add(new T.Points(cg,cm));
  NAV.base=NAV.g.slice();NAV.finish(-1.6,5.4); // base：還沒加節日擺飾的樣子，換節日時從這裡重算
  return{mats,screens,brew,sky:skyM,sea:seaM,halo:hm,city:cm,
    tick(t){U.uT.value=t;nm.offset.set(t*.012,t*.018);seaN.offset.set(t*.006,t*.004);skyM.uniforms.t.value=t}};
}
