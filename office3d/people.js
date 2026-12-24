/* ========== 3D 虛擬辦公室：人物（外型、骨架、步態、動作） ==========
   步態：腳掌著地時固定在地上，身體往前移，腿的角度由腳的位置反推（IK），所以不會滑步；
   步頻由實際走的距離決定，走快走慢都對得上。 */
import * as T from './three.office.min.js';
const {lerp,clamp,smoothstep,damp}=T.MathUtils,PI=Math.PI;

/* 外型用服裝、髮型、配件和身形區分，全部用程式畫出來，不含任何照片。
   ht 身高、build 體型（1＝標準）；mood 表情（0 專注～1 笑開）；acc 配件：tie 領帶、scarf 絲巾、pin 胸針；eye 眼珠顏色 */
export const LOOK={
  athena:{f:1,suit:'#1f5a43',shirt:'#f2e9da',hair:'#5d3b27',style:'wave',skin:'#f0c9aa',shoe:'#8d5a35',lip:'#b4524c',ht:1.02,build:.98,mood:.9,acc:'pin',accC:'#d8b25e',eye:'#5a3a20'},
  edu:{f:1,suit:'#dccbb2',shirt:'#faf5ec',hair:'#3c251b',style:'long',skin:'#f6d5bb',shoe:'#b08a63',lip:'#c4655c',ht:.99,build:.94,mood:.72,acc:'scarf',accC:'#c98a86',eye:'#43291a'},
  org:{suit:'#5d6547',shirt:'#f7f4ee',hair:'#38261b',style:'curl',skin:'#dba985',shoe:'#6b3f28',beard:1,mus:1,ht:1.03,build:1.12,mood:.45,acc:'tie',accC:'#7a2e35',eye:'#4a3018'},
  biz:{suit:'#6a2331',pants:'#3f4046',shirt:'#f7f4ee',hair:'#3a271c',style:'swept',skin:'#e2b492',shoe:'#5a3524',beard:.62,mus:1,ht:1.04,build:1.05,mood:.82,acc:'tie',accC:'#c39a3a',eye:'#4b3420'},
  info:{suit:'#26304e',shirt:'#f7f7f5',hair:'#19181c',style:'fringe',skin:'#f3cfb4',shoe:'#1f1f22',ht:1,build:.92,mood:.46,acc:'tie',accC:'#5b7fa6',eye:'#2e2019'},
  fin:{f:1,suit:'#78627b',shirt:'#efe3cf',hair:'#6c4631',style:'bun',skin:'#f2cdb0',shoe:'#6a5160',lip:'#b75d5b',glass:1,ht:.98,build:1,mood:.55,acc:'pin',accC:'#cfd4dc',eye:'#5a3a22'},
  me3:{f:1,suit:'#b8a0ad',shirt:'#fbf8f1',hair:'#1d1819',style:'long',skin:'#f6d5bd',shoe:'#dcb79c',lip:'#c4605f',ht:1,build:.95,mood:.75,acc:'scarf',accC:'#a3b9c6',eye:'#35231a'},
  me2:{f:1,suit:'#c7a878',pants:'#4b4a4e',shirt:'#fbf8f1',hair:'#33231c',style:'wave',skin:'#f3cfb3',shoe:'#5a4030',lip:'#bd6258',ht:.99,build:.97,mood:.65,acc:'pin',accC:'#d8b25e',eye:'#43291a'},
  me:{suit:'#c7a878',pants:'#4b4a4e',shirt:'#fbf8f1',hair:'#2f2622',style:'swept',skin:'#efc9ab',shoe:'#5a4030',ht:1.01,build:1,mood:.6,acc:'tie',accC:'#33526b',eye:'#43291a'},
};
const L1=.43,L2=.42,AH=.075,U1=.265,U2=.245,HIP=.895,HS=1.2; // HS：頭比真人比例大一點點，遠看才認得出來

/* 由橫切面橢圓放樣出平滑外形；rings:[y,rx,rz,cz] */
function loft(rings,{seg=28,rows=26,R=.25,fn}={}){
  const cr=new T.CatmullRomCurve3(rings.map(r=>new T.Vector3(r[0],r[1],r[2])),false,'centripetal'),cz=new T.CatmullRomCurve3(rings.map(r=>new T.Vector3(r[0],r[3]||0,0)),false,'centripetal');
  const p=[],uv=[],ix=[],y0=rings[0][0],y1=rings[rings.length-1][0],v=new T.Vector3();
  for(let j=0;j<=rows;j++){const a=cr.getPoint(j/rows),c=cz.getPoint(j/rows).y;for(let i=0;i<=seg;i++){const t=PI*1.5+i/seg*PI*2,s=Math.sin(t),k=Math.cos(t);v.set(Math.max(0,a.y)*s,a.x,c+Math.max(0,a.z)*k);if(fn)fn(v,s,k,(a.x-y0)/(y1-y0));p.push(v.x,v.y,v.z);
    const u=(clamp(v.x/R,-1,1)+1)/4;uv.push(i<=seg/2?u:1-u,(a.x-y0)/(y1-y0))}}
  return grid(p,uv,seg,rows)}
/* 把 (rows+1)×(seg+1) 個點接成一張面；左右兩邊是同一條線，法線取平均才沒有接縫 */
function grid(p,uv,seg,rows,wrap=true){const ix=[],v=new T.Vector3();
  for(let j=0;j<rows;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+1,c=a+seg+1;ix.push(a,b,c,b,c+1,c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
  const n=g.attributes.normal;if(wrap)for(let j=0;j<=rows;j++){const a=j*(seg+1),b=a+seg;v.set(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z)}
  return g}
/* 在「公尺」座標上畫：x∈[-R,R]。front＝整張都是正面（臉），否則左半是正面（衣服） */
function paint(R,y0,y1,base,f,px,py,{front=false,data=false}={}){const c=document.createElement('canvas');c.width=px;c.height=py;const g=c.getContext('2d'),W=front?px:px/2;g.fillStyle=base;g.fillRect(0,0,px,py);const sx=W/2/R,sy=py/(y1-y0);
  g.save();g.beginPath();g.rect(0,0,W,py);g.clip();g.setTransform(sx,0,0,-sy,W/2,py+y0*sy);f(g);g.restore();const t=new T.CanvasTexture(c);if(!data)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const rnd=n=>{let s=n*7919+13;return()=>(s=s*16807%2147483647)/2147483647}; // 固定的亂數：同一個人每次都長一樣
const tone=(h,k,sat=0)=>'#'+new T.Color(h).offsetHSL(0,sat,k).getHexString();
const rgba=(h,a)=>{const c=new T.Color(h).convertLinearToSRGB();return`rgba(${Math.round(c.r*255)},${Math.round(c.g*255)},${Math.round(c.b*255)},${a})`};
const poly=(g,c,...p)=>{g.fillStyle=c;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
const line=(g,c,w,...p)=>{g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
const oval=(g,c,x,y,a,b)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill()};
/* 柔和的光暈或陰影 */
const soft=(g,c,al,x,y,a,b)=>{g.save();g.translate(x,y);g.scale(a,b);const q=g.createRadialGradient(0,0,0,0,0,1);q.addColorStop(0,rgba(c,al));q.addColorStop(.5,rgba(c,al*.55));q.addColorStop(1,rgba(c,0));g.fillStyle=q;g.beginPath();g.arc(0,0,1,0,7);g.fill();g.restore()};

/* ---------- 頭：一體成形的臉（眼窩、鼻子、嘴唇、下巴都有起伏） ---------- */
const SKULL=f=>[[-.117,.004,.042,.03],[-.1235,.03,.066,.002],[-.1225,f?.034:.043,.0795,-.012],[-.112,f?.0425:.054,.09,-.028],[-.0925,f?.0555:.0665,.0945,-.047],[-.07,f?.068:.076,.096,-.064],[-.044,f?.079:.084,.097,-.081],[-.015,f?.0865:.0885,.0975,-.095],[.015,.0905,.098,-.104],[.045,.0925,.099,-.108],[.075,.0895,.0965,-.104],[.102,.0795,.086,-.092],[.124,.06,.0655,-.071],[.138,.034,.037,-.041],[.143,.002,.002,-.002]];
const SUB=[2,2,2,5,7,9,9,8,7,4,3,3,3,2],EYE=[.0365,.004],MOUTH=-.0635;
const bell=(x,y,a,b,c,d)=>Math.exp(-(((x-a)/c)**2)-(((y-b)/d)**2));
const cat=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
/* 臉部起伏：回傳這一點要往前推多少 */
const relief=(f,x,y)=>{const X=Math.abs(x);let z=0;
  const n=y>.03||y<-.047?0:y>-.027?.0215*smoothstep(.03-y,0,.057)**1.15:.0215*(1-smoothstep(-.027-y,0,.016));z+=n*(f?.92:1.08)*Math.exp(-((x/(y>-.012?(f?.0078:.0088):(f?.0108:.0122)))**2));z+=bell(X,y,.0118,-.0305,.0055,.0065)*(f?.0065:.0085);
  z-=bell(X,y,EYE[0]-.002,EYE[1]+.003,.0185,.0125)*.0075;z+=bell(X,y,EYE[0],EYE[1]-.001,.0125,.0085)*.0035;z+=bell(X,y,.033,.0285,.026,.0075)*(f?.002:.0042);z+=bell(X,y,.052,-.02,.02,.017)*.0035;z-=bell(X,y,.056,-.062,.02,.024)*(f?.003:.002);
  z+=bell(x,y,0,MOUTH,.03,.019)*.0045;z+=bell(X,y,.007,MOUTH+.0062,.0125,.0042)*.0032;z+=bell(x,y,0,MOUTH-.0068,.0155,.005)*.0046;z-=bell(x,y,0,MOUTH,.021,.0022)*.0024;z-=bell(x,y,0,MOUTH-.0165,.017,.0055)*.003;z+=bell(x,y,0,-.1,.02,.0145)*(f?.0045:.007);return z};
function headGeo(f,lite){const R=SKULL(f),F=lite?22:34,B=lite?10:14,seg=F+B,p=[],uv=[];let rows=-1;
  for(let r=0;r<R.length-1;r++){const m=lite?Math.ceil(SUB[r]*.62):SUB[r],A=[R[r-1]||R[r],R[r],R[r+1],R[r+2]||R[r+1]];for(let j=0;j<(r===R.length-2?m+1:m);j++){const t=j/m,[y,w,zf,zb]=[0,1,2,3].map(k=>cat(A[0][k],A[1][k],A[2][k],A[3][k],t));rows++;
    for(let i=0;i<=seg;i++){let a;if(i<=F){const u=i/F*2-1;a=Math.sign(u)*PI/2*(Math.abs(u)**1.35)}else a=PI/2+(i-F)/B*PI;const s=Math.sin(a),k=Math.cos(a),x=Math.max(0,w)*s,e=lerp(1.02,.84,smoothstep(y,-.11,.01));
      let z=k>0?zf*k**e:-zb*k;if(k>0)z+=relief(f,x,y)*smoothstep(k,0,.35);p.push(x,y,z);uv.push(i<F?(x/.1+1)/2:1,(y+.146)/.292)}}}
  return grid(p,uv,seg,rows)}
const zAt=(f,x,y)=>{const R=SKULL(f);let i=2;while(i<R.length-2&&y>R[i+1][0])i++;const t=clamp((y-R[i][0])/(R[i+1][0]-R[i][0]),0,1),w=lerp(R[i][1],R[i+1][1],t),z=lerp(R[i][2],R[i+1][2],t);return z*Math.sqrt(Math.max(0,1-(x/w)**2))**.86+relief(f,x,y)};

/* 臉：眼睛、眉毛、嘴唇、鬍子都畫在貼圖上；blink＝閉眼那一張 */
function facePaint(o,blink,N){const f=!!o.f,sk=o.skin,dk=tone(sk,-.16,.04),mood=o.mood??.6,R=rnd(o.hair.length+o.skin.charCodeAt(2)*31+(o.beard?7:0)),brow=tone(o.hair,f?.01:-.01),EZ=f?1.24:1.16;
  return paint(.1,-.146,.146,sk,g=>{
    for(const s of[-1,1]){soft(g,dk,.2,s*.098,-.03,.034,.12);soft(g,dk,f?.13:.18,s*.064,-.066,.03,.034);soft(g,'#e2705c',f?.27:.13,s*.056,-.028,.027,.021)} // 輪廓陰影、腮紅
    soft(g,dk,.26,0,-.127,.07,.02);soft(g,'#fff3e6',.3,0,.062,.05,.034);soft(g,'#fff3e6',.26,0,-.004,.007,.03);soft(g,'#fff3e6',.34,0,-.0245,.0065,.006);soft(g,'#fff3e6',.18,0,-.098,.015,.011);
    for(const s of[-1,1]){soft(g,dk,.3,s*.0125,-.031,.0052,.008);soft(g,dk,.22,s*.016,.012,.009,.014);oval(g,rgba(tone(sk,-.3,.1),.62),s*.0062,-.0382,.0036,.0017)}soft(g,dk,.36,0,-.0435,.013,.0045); // 鼻翼、鼻孔、鼻下
    if(mood>.6)for(const s of[-1,1]){g.globalAlpha=(mood-.5)*.55;g.strokeStyle=dk;g.lineWidth=.0018;g.beginPath();g.moveTo(s*.0185,-.036);g.quadraticCurveTo(s*.03,-.046,s*.0325,-.06);g.stroke();g.globalAlpha=1} // 笑紋
    /* 鬍子：先鋪一層淡色，再一根一根畫 */
    if(o.beard){const top=x=>{const X=Math.abs(x);return X>.074?lerp(-.03,.012,smoothstep(X,.074,.09)):X>.03?lerp(-.064,-.03,smoothstep(X,.03,.074)):lerp(-.079,-.064,smoothstep(X,.02,.03))};
      for(let i=0;i<9;i++){g.fillStyle=rgba(o.hair,.1*o.beard);g.beginPath();g.moveTo(-.1,-.15);for(let x=-.1;x<=.1001;x+=.005)g.lineTo(x,top(x)-i*.0016+.003);g.lineTo(.1,-.15);g.fill()}
      const hr=(x,y,l,a)=>{g.strokeStyle=rgba(R()>.8?tone(o.hair,.07):o.hair,a);g.lineWidth=.0009;g.beginPath();g.moveTo(x,y);g.lineTo(x+x*.05+(R()-.5)*.002,y-l);g.stroke()};
      for(let i=0;i<N*3.2;i++){const x=(R()*2-1)*.098,y=top(x)-R()*R()*.08-.001;if(y>-.146)hr(x,y,.004+R()*.004,.5*o.beard+.12)}
      if(o.mus){for(let i=0;i<6;i++){const q=i*.0008;poly(g,rgba(o.hair,.2*o.beard),[-.031+q,-.0655],[-.024,-.053-q],[-.006,-.0475-q],[0,-.0495-q],[.006,-.0475-q],[.024,-.053-q],[.031-q,-.0655],[.02,-.0592],[0,-.0572],[-.02,-.0592])}
        for(let i=0;i<N*.62;i++){const x=(R()*2-1)*.029,X=Math.abs(x)/.029,y=lerp(-.0478,-.0565,X)-R()*lerp(.008,.006,X);g.strokeStyle=rgba(R()>.8?tone(o.hair,.07):o.hair,.5*o.beard+.25);g.lineWidth=.0009;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sign(x)*.0028,y-.0035);g.stroke()}}}
    if(o.beard)for(const s of[-1,1]){const q=g.createLinearGradient(s*.086,0,s*.097,0);q.addColorStop(0,rgba(sk,0));q.addColorStop(1,sk);g.fillStyle=q;g.fillRect(s>0?.086:-.1,-.146,.014,.2)} // 鬍子在耳朵前面收掉，不會繞到後腦勺
    for(const s of[-1,1]){g.save();g.translate(s*EYE[0],EYE[1]);g.scale(EZ,EZ);g.translate(-s*EYE[0],-EYE[1]);const X=x=>s*(EYE[0]+x),y=EYE[1],up=f?.0102:.0088,dn=.0066,ot=f?.0026:.0008,sm=mood>.7?.0012:0;
      const lid=()=>{g.beginPath();g.moveTo(X(-.0158),y-.0024);g.bezierCurveTo(X(-.0095),y+up*1.02,X(.006),y+up*1.36,X(.0168),y+ot);g.bezierCurveTo(X(.0085),y-dn+sm,X(-.006),y-dn*1.35+sm,X(-.0158),y-.0024);g.closePath()},upper=(d=0)=>{g.beginPath();g.moveTo(X(-.0158),y-.0024+d*.5);g.bezierCurveTo(X(-.0095),y+up*1.02+d,X(.006),y+up*1.36+d,X(.0168),y+ot+d*.7)};
      soft(g,f?tone(sk,-.2,.12):dk,f?.34:.24,X(.002),y+.0095,.021,.0095); // 眼窩
      if(blink){lid();g.fillStyle=tone(sk,-.035);g.fill();g.strokeStyle=f?'#2a1a14':'#3a2820';g.lineWidth=f?.0026:.0019;g.lineCap='round';g.beginPath();g.moveTo(X(-.0155),y-.0028);g.bezierCurveTo(X(-.006),y-dn*1.15,X(.0085),y-dn*.9,X(.017),y+ot-.001);g.stroke()}
      else{g.save();lid();g.fillStyle='#f8f4ef';g.fill();g.clip();const ix=X(0),iy=y+.0014,r=.0088,q=g.createRadialGradient(ix,iy-.002,.001,ix,iy,r);q.addColorStop(0,tone(o.eye,.1,.08));q.addColorStop(.6,tone(o.eye,.02));q.addColorStop(.88,o.eye);q.addColorStop(1,tone(o.eye,-.08));oval(g,q,ix,iy,r,r);oval(g,'#0e0907',ix,iy,.0041,.0041);
        soft(g,'#1d120d',.5,X(0),y+up*1.25,.019,.0062);soft(g,'#c98a78',.35,X(-.0148),y-.002,.0035,.003);oval(g,'rgba(255,255,255,.95)',ix+.0031,iy+.0032,.0019,.0021);oval(g,'rgba(255,255,255,.5)',ix-.003,iy-.0034,.0011,.0011);g.restore();
        g.lineCap='round';upper();g.strokeStyle=f?'#20130e':'#35241b';g.lineWidth=f?.0027:.0019;g.stroke();if(f){line(g,'#20130e',.0024,[X(.0155),y+ot+.0004],[X(.0205),y+ot+.0036]);for(let i=0;i<8;i++){const u=.3+i*.095,bx=lerp(-.0158,.0168,u),by=y+up*1.02*Math.sin(u*PI)**.8+ot*u;line(g,'#20130e',.0011,[X(bx),by],[X(bx+.0012+u*.0026),by+.003+u*.0012])}} // 睫毛
        upper(f?.0052:.0042);g.strokeStyle=rgba(tone(sk,-.3,.06),.55);g.lineWidth=.0011;g.stroke();g.beginPath();g.moveTo(X(-.011),y-dn*.92+sm);g.quadraticCurveTo(X(.003),y-dn*1.5+sm,X(.015),y-.001);g.strokeStyle=rgba(tone(sk,-.32,.06),.5);g.lineWidth=.001;g.stroke();soft(g,dk,.2,X(0),y-.0125,.015,.0035)}g.restore();
      /* 眉毛：專注時眉頭壓低，笑的時候整條揚起 */
      const by=.0305+mood*.0022,ins=(.45-mood)*.0045,th=f?.0044:.0064,B=u=>[lerp(-.0205,.0212,u),by+Math.sin(Math.min(1,u*1.12)*PI*.62)*.0058-(u<.4?ins*(1-u/.4):0)-(u>.75?(u-.75)*.013:0),th*(u<.15?.65+u*2.3:u>.55?1-(u-.55)*1.75:1)];
      g.fillStyle=rgba(brow,f?.62:.72);g.beginPath();for(let i=0;i<=12;i++){const q=B(i/12);i?g.lineTo(X(q[0]),q[1]+q[2]/2):g.moveTo(X(q[0]),q[1]+q[2]/2)}for(let i=12;i>=0;i--){const q=B(i/12);g.lineTo(X(q[0]),q[1]-q[2]/2)}g.closePath();g.fill();
      for(let i=0;i<(f?34:46);i++){const u=i/(f?34:46),q=B(u),k=(R()-.5)*q[2];line(g,rgba(tone(brow,-.03),.7),.0008,[X(q[0]),q[1]+k-.001],[X(q[0]+.0038),q[1]+k+lerp(.0032,-.0006,u)])}}
    /* 嘴唇：笑得越開嘴角越高，很開朗的人會露出牙齒 */
    const mw=.0215+mood*.0075,my=MOUTH+.001,cy=my+(mood-.3)*.0092,lc=o.lip||'#'+new T.Color(sk).lerp(new T.Color('#9c4338'),.42).getHexString(),L=f?1.08:.7,dip=.0036+Math.max(0,mood-.4)*.0056,open=mood>.8?(mood-.8)*.014+.0042:0;
    const mid=(k,d)=>g.quadraticCurveTo(0,2*(my-d)-cy,k*mw,cy);g.save();g.globalAlpha=f?.95:.8;
    g.beginPath();g.moveTo(-mw,cy);g.quadraticCurveTo(-mw*.5,my+.0062*L,-.0046,my+.0076*L);g.quadraticCurveTo(0,my+.0054*L,.0046,my+.0076*L);g.quadraticCurveTo(mw*.5,my+.0062*L,mw,cy);mid(-1,dip*.5);g.fillStyle=tone(lc,-.045);g.fill();
    g.beginPath();g.moveTo(-mw*.96,cy-.0002);g.quadraticCurveTo(0,2*(my-dip*.5-open)-cy,mw*.96,cy-.0002);g.bezierCurveTo(mw*.62,my-dip-open*1.2-.0112*L,-mw*.62,my-dip-open*1.2-.0112*L,-mw*.96,cy-.0002);g.fillStyle=lc;g.fill();g.restore();
    if(open){g.save();g.beginPath();g.moveTo(-mw*.9,cy-.0006);g.quadraticCurveTo(0,2*(my-dip*.5)-cy,mw*.9,cy-.0006);g.quadraticCurveTo(0,2*(my-dip*.5-open)-cy,-mw*.9,cy-.0006);g.fillStyle='#fbf7f2';g.fill();g.clip();for(const s of[-1,1])soft(g,'#6a3a30',.6,s*mw*.92,cy-.001,.008,.006);for(let i=-3;i<=3;i++)line(g,'rgba(150,120,110,.22)',.0006,[i*.0046,my+.002],[i*.0046,my-.02]);g.restore()}
    g.strokeStyle=rgba(tone(lc,-.24,.05),.85);g.lineWidth=open?.001:.0014;g.beginPath();g.moveTo(-mw-.001,cy+.0006);g.quadraticCurveTo(0,2*(my-dip*.5)-cy,mw+.001,cy+.0006);g.stroke();for(const s of[-1,1])soft(g,tone(sk,-.3,.05),.45,s*(mw+.0016),cy+.0002,.0042,.0038);
    soft(g,'#fff',f?.42:.12,.001,my-dip-open-.004,.0085,.0021);soft(g,dk,.32,0,my-dip-open-.0135,.013,.0036)},N,Math.round(N*1.46),{front:true})}

/* ---------- 頭髮：從髮際線往頭頂長的外殼，加上一束一束的髮片 ---------- */
let _strand=null; // 髮絲明暗：灰階一張大家共用，再乘上各自的髮色
const strand=()=>{if(_strand)return _strand;const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),R=rnd(5);g.fillStyle='#dcdcdc';g.fillRect(0,0,256,256);
  for(let i=0;i<420;i++){const x=R()*256,l=R(),w=.6+R()*1.9,a=(R()-.5)*7;for(const d of[-256,0,256]){g.strokeStyle=l>.52?`rgba(255,255,255,${.1+R()*.34})`:`rgba(40,40,40,${.08+R()*.2})`;g.lineWidth=w;g.beginPath();g.moveTo(x+d,-4);g.bezierCurveTo(x+d+a,85,x+d-a,170,x+d,260);g.stroke()}}
  _strand=new T.CanvasTexture(c);_strand.colorSpace=T.SRGBColorSpace;_strand.wrapS=_strand.wrapT=T.RepeatWrapping;_strand.anisotropy=8;return _strand};
const pts=L=>x=>{let i=0;while(i<L.length-2&&x>L[i+1][0])i++;const A=L[Math.max(0,i-1)],B=L[i],C=L[i+1],D=L[Math.min(L.length-1,i+2)],t=clamp((x-B[0])/(C[0]-B[0]),0,1);return cat(A[1],B[1],C[1],D[1],t)};
/* 頭皮上的點：a 是繞頭一圈的角度（0＝正前方），q 是從下往上的弧長 */
const DOME=.05,DH=.094,QTOP=DOME+DH*PI/2,qOf=y=>y<=DOME?y:DOME+DH*Math.asin(Math.min(1,(y-DOME)/DH));
const scalp=f=>{const R=SKULL(f).slice(3,10),W=pts(R.map(r=>[r[0],r[1]])),F=pts(R.map(r=>[r[0],r[2]])),B=pts(R.map(r=>[r[0],r[3]]));return(a,q,off,o=new T.Vector3())=>{const th=Math.max(0,(q-DOME)/DH),c=Math.cos(th),y=q<=DOME?q:DOME+DH*Math.sin(th),yy=Math.max(-.108,Math.min(DOME,q)),s=Math.sin(a),k=Math.cos(a),w=W(yy),z=k>0?F(yy)*k**.86:-B(yy)*k;
  return o.set(w*c*s+off*c*s,y+off*Math.sin(th),z*c+off*c*k)}};
const LINE={ // 髮際線：角度 → 高度
  men:[[0,.097],[22,.098],[40,.1],[53,.082],[66,.04],[78,-.006],[88,-.012],[95,.012],[106,.006],[118,-.045],[136,-.082],[180,-.092]],
  fringe:[[0,.078],[25,.078],[45,.07],[60,.046],[72,.004],[84,-.018],[95,-.006],[108,-.018],[124,-.064],[146,-.09],[180,-.096]],
  lady:[[0,.106],[16,.103],[32,.089],[46,.062],[58,.026],[72,-.02],[90,-.04],[110,-.07],[140,-.09],[180,-.095]],
  bun:[[0,.093],[22,.091],[40,.082],[55,.06],[68,.03],[80,.006],[92,.012],[104,.004],[118,-.045],[140,-.078],[180,-.086]]};
function hairGeo(o,lite){const st=o.style,f=o.f?1:0,S=scalp(f),line=pts(LINE[{wave:'lady',long:'lady',bun:'bun',fringe:'fringe'}[st]||'men']),L=[],R=rnd(st.length*11+3),D=PI/180;
  const base={wave:.0125,long:.0085,bun:.0065,curl:.012,swept:.0085,fringe:.0115}[st],N=lite?56:88,M=lite?15:24,p=[],uv=[],v=new T.Vector3();
  const part=st==='wave'?.42:st==='long'?.12:0; // 分線往旁邊偏多少
  for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){const a=i/N*2*PI-PI,A=Math.abs(a)/D,k=j/M,q0=qOf(line(A)),q=lerp(q0,QTOP,k**1.12),up=smoothstep(q,.03,.16),front=Math.max(0,Math.cos(a));
    let t=base*(1-(1-Math.min(1,k*5.5))**2)-.0025*(1-Math.min(1,k*9)); // 邊緣貼著皮膚，往上才蓬起來
    const cl=Math.sin(a*17+Math.sin(q*40+a*3)*1.1)*.55+Math.sin(a*31+q*25)*.45;t+=cl*(st==='bun'||st==='long'?.0009:.0019)*Math.min(1,k*4)*(1-k*.6);
    if(st==='swept'){const tp=lerp(smoothstep(q,.075,.125),smoothstep(q,q0-.004,q0+.05),smoothstep(front,.3,.7));t+=tp*(.0165+.011*front*smoothstep(k,0,.3)*(1+.2*Math.sin(a*2+.6)))*(1-.12*smoothstep(q,.16,QTOP))}
    if(st==='fringe')t+=up*.0125;if(st==='curl')t+=up*.013;if(st==='wave')t+=up*.0115*(1-.55*Math.exp(-(((a-part)/.16)**2))*smoothstep(k,0,.3));if(st==='long')t+=up*.0065*(1-.7*Math.exp(-(((a-part)/.13)**2)));if(st==='bun')t+=up*.004;
    S(a,q,t,v);if(st==='swept'&&front>0)v.z+=.006*front*up*(1-k);p.push(v.x,v.y,v.z);uv.push(i/N*5,q*3.4)}
  L.push(grid(p,uv,N,M));
  /* 髮片：沿著一條曲線的扁平髮束，尾端收尖 */
  const tress=(P,w,h,{r=lite?10:18,sg=lite?6:9,tip=.12,root=.55}={})=>{const c=new T.CatmullRomCurve3(P.map(q=>new T.Vector3(...q)),false,'centripetal'),pp=[],uu=[],n=new T.Vector3(),b=new T.Vector3(),u0=R()*3;for(let j=0;j<=r;j++){const t=j/r,x=c.getPoint(t),d=c.getTangent(t);n.set(x.x,0,x.z+.004).normalize();b.crossVectors(d,n).normalize();n.crossVectors(b,d).normalize();const e=Math.min(lerp(root,1,Math.min(1,t*4)),1-(1-tip)*smoothstep(t,.5,1)**1.8);
      for(let i=0;i<=sg;i++){const g=i/sg*2*PI,W0=Math.cos(g)*w*e,H0=Math.sin(g)*h*e;pp.push(x.x+b.x*W0+n.x*H0,x.y+b.y*W0+n.y*H0,x.z+b.z*W0+n.z*H0);uu.push(u0+i/sg*w*14,t*P.length*.22)}}L.push(grid(pp,uu,sg,r))};
  const at=(a,q,d)=>S(a*D,q,d).toArray(),low=lite?new T.SphereGeometry(1,7,5):new T.SphereGeometry(1,10,7);
  const blob=(r,x,y,z,sx=1,sy=1,sz=1)=>{const g=low.clone();g.scale(r*sx,r*sy,r*sz);g.rotateY(x*37);g.translate(x,y,z);L.push(g)};
  if(st==='curl'){const n=lite?46:74;for(let i=0;i<n;i++){const k=(i+.5)/n,a=i*2.39996,q=lerp(QTOP-.004,.062,Math.sqrt(k)),x=S(a,q,.017+R()*.007),r=.0165+R()*.0065;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.95&&q<.098)continue;blob(r,x.x,x.y,x.z,1,.86+R()*.3,1)}}
  if(st==='fringe'){for(let i=0;i<11;i++){const u=i/10*2-1,a=u*54,e=R(),w=(R()-.5)*7;tress([at(a*.6+16,.16,.018),at(a*.86+10+w,.122,.0225),at(a+4+w,.088,.021),at(a-2-u*4+w*.4,.058-Math.abs(u)*.012-e*.009,.0135)],.0165+e*.004,.0048,{r:10,tip:.24,root:.75})}for(const s of[-1,1])tress([at(s*58,.12,.022),at(s*66,.06,.02),at(s*70,.012,.012),at(s*72,-.02,.006)],.014,.006,{r:9})}
  if(st==='swept')for(let i=0;i<7;i++){const a=-46+i*15.5;tress([at(a,.099,.004),at(a+2,.12,.0275),at(a*1.05+5,.145,.0335),at(a*1.35+9,.172,.029),at(a*1.9+14,.186,.02)],.0125,.0052,{r:12,tip:.3,root:.6})}
  if(st==='bun'){const c=[0,.05,-.142];blob(.05,...c,1.08,1,.86);for(let i=0;i<5;i++){const a=i/5*2*PI;tress([0,1,2,3,4].map(j=>{const b=a+j*.62,r=.036+j*.0022;return[c[0]+Math.cos(b)*r,c[1]+Math.sin(b)*r,c[2]-.02+Math.sin(j*.8)*-.012]}),.014,.009,{r:10,tip:.5})}
    for(const s of[-1,1])tress([at(s*50,.078,.006),at(s*63,.03,.0125),[s*.094,-.03,.043],[s*.088,-.082,.046],[s*.084,-.112,.05]],.0062,.0042,{r:14,tip:.1})}
  if(st==='wave'||st==='long'){const W=st==='wave',end=W?-.215:-.345;
    /* 後面一整片打底，外面再疊髮束 */
    L.push(loft([[end+.02,.05,.012,-.092],[end+.05,.088,.026,-.09],[-.2,.1,.036,W?-.074:-.082],[-.1,.1,.05,-.06],[0,.096,.06,-.046],[.07,.07,.05,-.036]],{seg:lite?20:30,rows:lite?10:16,R:.05}));
    for(let i=0;i<9;i++){const u=i/8*2-1,a=180-u*82,r=R(),wv=(k,h)=>W?Math.sin(k*2.6+r*4)*h*1.5:Math.sin(k*1.2+r*5)*h*.25,X=x=>x;const e=end+r*.03-(1-Math.abs(u))*.012;
      tress([at(a,.085,.008),at(a,.02,.015),[X(Math.sin(a*D)*.112+wv(1,.008)),-.07,Math.cos(a*D)*.112-.006],[X(Math.sin(a*D)*.118+wv(2,.012)),lerp(-.07,e,.5),Math.cos(a*D)*.104-.022+wv(3,.008)],[X(Math.sin(a*D)*.108+wv(3.2,.01)),e,Math.cos(a*D)*.09-.036]],W?.026:.024,W?.013:.0085,{tip:W?.3:.18,root:.8})}
    /* 臉旁邊的髮束，垂到肩膀前面 */
    for(const s of[-1,1])for(let i=0;i<3;i++){const r=R(),w=(k,h)=>W?Math.sin(k*2.9+i*1.3+(s>0?1:0))*h*1.7:Math.sin(k+i)*h*.2,a0=s*(24+i*17),x0=.088+i*.009,e=(W?-.205:-.33)+i*.02+r*.014;
      tress([at((part/D)*.8+s*(5+i*9),.142-i*.004,.008),at(s*(34+i*13),.104-i*.003,.0125),at(s*(54+i*11),.058,.0125),[s*(x0+w(1,.006)),.002,.034-i*.026],[s*(x0+.007+w(2,.011)),-.075,.03-i*.026+w(2.6,.008)],[s*(x0+w(3,.012)),lerp(-.075,e,.55),(W?[.05,.03,-.012]:[.086,.066,-.05])[i]+w(3.4,.008)],[s*(x0-.012+w(4,.008)),e,(W?[.072,.05,-.03]:[.126,.108,-.088])[i]]],W?.0225:.021,W?.0115:.0075,{r:lite?16:28,tip:W?.3:.24,root:.62})}}
  const G=T.mergeGeometries(L.map(g=>g.index?g.toNonIndexed():g));L.forEach(g=>g.dispose());return G}

/* ---------- 身體 ---------- */
const BODY=f=>f?[[-.146,.12,.09,.004],[-.148,.178,.15,.006],[-.13,.182,.153,.006],[-.05,.171,.137,.002],[.08,.134,.107],[.2,.141,.114,.005],[.305,.165,.126,.009],[.375,.18,.11,.002],[.414,.181,.093,-.003],[.441,.146,.078,-.006],[.466,.092,.064,-.007],[.484,.06,.054,-.007],[.5,.047,.048,-.005],[.505,.03,.03,-.004]]
  :[[-.168,.13,.1,.006],[-.17,.186,.158,.008],[-.15,.19,.161,.008],[-.05,.181,.143,.003],[.08,.165,.123],[.2,.177,.127,.004],[.31,.199,.133,.006],[.385,.216,.119,.001],[.424,.219,.102,-.003],[.45,.178,.087,-.006],[.475,.11,.071,-.007],[.494,.074,.062,-.007],[.51,.058,.056,-.005],[.515,.04,.04,-.004]];
let _shared=null;
const shared=lite=>_shared=_shared||(()=>{const hand=s=>{const L=[loft([[-.062,.008,.024],[-.056,.0145,.0355],[-.034,.0165,.037],[-.008,.0165,.029],[.012,.018,.022]],{seg:12,rows:8})]; // 手掌、四指、拇指，手指微彎
    for(let i=0;i<4;i++){const l=[.05,.057,.054,.043][i],g=loft([[-l,.0003,.0003],[-l+.0035,.0062,.0062],[-l*.5,.0075,.0075],[0,.0082,.0085],[.008,.006,.007]],{seg:7,rows:6,fn:v=>{const k=clamp(-v.y/l,0,1);v.x-=s*k*k*.017}});g.translate(0,-.056,(1.5-i)*.0172);g.rotateX((1.5-i)*-.035);L.push(g)}
    const t=loft([[-.046,.0003,.0003],[-.042,.0068,.0068],[-.02,.0084,.0084],[0,.0088,.009],[.008,.006,.006]],{seg:7,rows:6});t.rotateX(-.62);t.translate(-s*.004,-.016,.027);L.push(t);return T.mergeGeometries(L.map(g=>g.toNonIndexed()))};
  return{body:[0,1].map(f=>loft(BODY(f),{seg:lite?30:40,rows:lite?28:40})),head:[0,1].map(f=>headGeo(f,lite)),hand:[hand(-1),hand(1)],
  arm:[0,1].map(f=>{const q=f?.84:1;return loft([[-U1-U2-.001,.026*q,.028*q],[-U1-U2,.0355*q,.0385*q],[-U1-U2+.014,.0358*q,.0388*q],[-U1-U2+.05,.0365*q,.0395*q],[-U1-.06,.0425*q,.0455*q],[-U1+.03,.0455*q,.0485*q],[-.12,.0495*q,.0545*q],[-.045,.056*q,.062*q],[-.012,.053*q,.059*q],[.01,.041*q,.049*q],[.0215,.021*q,.028*q],[.0245,.003,.003]],{seg:16,rows:34})}),
  leg:[0,1].map(f=>loft([[-L1-L2+(f?.012:.028),.03,.04],[-L1-L2+(f?.0125:.0285),f?.06:.0555,f?.078:.0705],[-L1-L2+(f?.03:.045),f?.0605:.0558,f?.0775:.0705],[-L1-.24,f?.059:.0555,f?.068:.0655],[-L1-.04,f?.0605:.0595,f?.0655:.0655],[-L1+.05,f?.065:.064,f?.07:.069],[-.2,f?.0735:.072,f?.077:.0755],[-.12,.07,.0715],[-.02,.058,.058],[.05,.042,.044],[.08,.02,.02]],{seg:18,rows:40})),
  shoe:[0,1].map(f=>{const g=loft(f?[[0,.026,.086,.052],[.012,.031,.092,.054],[.035,.028,.07,.036],[.062,.022,.034,.0],[.075,.01,.012,0]]:[[0,.038,.128,.054],[.02,.044,.134,.056],[.045,.04,.11,.04],[.075,.034,.055,0],[.09,.012,.016,0]],{seg:20,rows:12});g.translate(0,-AH,0);return g}),
  ball:new T.SphereGeometry(1,16,12)}})();
/* 西裝正面。bump＝同一張版型畫成高低圖，領片、袋蓋、釦子在光線下才有厚度 */
function suitPaint(o,f,y0,y1,px,bump){const R=rnd(o.suit.charCodeAt(1)+o.suit.charCodeAt(3)*7),c=(col,h)=>bump?`rgb(${h},${h},${h})`:col,su=o.suit,dk=tone(su,-.055),dk2=tone(su,-.12),hi=tone(su,.07),vb=f?.105:.125,B=128;
  return paint(.25,y0,y1,c(su,B),g=>{
    for(let i=0;i<px*2.2;i++){const x=(R()*2-1)*.25,y=y0+R()*(y1-y0),k=R()>.5;g.strokeStyle=bump?(k?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)'):(k?rgba(hi,.08):rgba(dk2,.08));g.lineWidth=.0011;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*.003,y+.006+R()*.01);g.stroke()} // 毛料的細紋
    if(!bump){for(const s of[-1,1]){soft(g,dk2,.42,s*.2,.1,.07,.3);soft(g,hi,.2,s*.075,.29,.055,.12);soft(g,dk2,.22,s*.055,.05,.03,.13)}soft(g,dk2,.3,0,-.13,.2,.05)}
    for(const s of[-1,1])line(g,bump?'rgb(96,96,96)':rgba(dk2,.55),.0016,[s*.098,.3],[s*.082,.16],[s*.088,.02],[s*.1,y0]); // 腰身剪接線
    /* 襯衫與領帶、絲巾 */
    const nk=f?.056:.06;poly(g,c(o.shirt,104),[-nk,.53],[nk,.53],[.004,vb-.004],[-.004,vb-.004]);if(!bump){for(const s of[-1,1])soft(g,'#5a5048',.26,s*.05,.33,.026,.16);soft(g,'#5a5048',.3,0,vb+.02,.02,.05)}
    if(f){poly(g,c(o.skin,96),[-.047,.53],[.047,.53],[.012,.405],[0,.392],[-.012,.405]);if(!bump){soft(g,tone(o.skin,-.16),.4,0,.49,.05,.03);soft(g,tone(o.skin,-.16),.22,0,.41,.014,.03)}for(const s of[-1,1])line(g,bump?'rgb(130,130,130)':tone(o.shirt,-.06),.0026,[s*.049,.53],[s*.012,.404],[0,.391]);
      if(o.acc==='scarf'){const q=o.accC;poly(g,c(q,150),[-.056,.53],[.056,.53],[.04,.468],[.012,.44],[-.012,.44],[-.04,.468]);poly(g,c(tone(q,-.05),146),[-.011,.445],[-.036,.33],[-.012,.318],[.004,.43]);poly(g,c(q,154),[.011,.445],[.03,.345],[.008,.33],[-.004,.43]);
        for(let i=0;i<5;i++)line(g,bump?'rgb(116,116,116)':rgba(tone(q,-.13),.5),.0017,[-.05+i*.004,.52-i*.012],[0,.462-i*.004],[.05-i*.004,.52-i*.012]);line(g,bump?'rgb(116,116,116)':rgba(tone(q,-.13),.6),.0015,[-.008,.43],[-.02,.335]);line(g,bump?'rgb(116,116,116)':rgba(tone(q,-.13),.6),.0015,[.007,.43],[.016,.345]);oval(g,c(tone(q,.05),176),0,.443,.0145,.0115);if(!bump)soft(g,'#fff',.4,-.004,.448,.007,.005)}
      else{line(g,c('#d8b25e',116),.0018,[-.04,.505],[-.02,.44],[0,.422],[.02,.44],[.04,.505]);oval(g,c('#e6c878',136),0,.418,.0042,.0048)}}
    else{line(g,c(rgba('#8d8478',.55),92),.0014,[0,.45],[0,vb]);for(const y of[.4,.33,.26,.19])oval(g,c(tone(o.shirt,-.1),124),0,y,.0032,.0032);
      if(o.acc==='tie'){const q=o.accC;poly(g,c(tone(q,-.02),148),[-.012,.462],[.012,.462],[.0215,.24],[0,vb-.01],[-.0215,.24]);g.save();g.beginPath();g.moveTo(-.012,.462);g.lineTo(.012,.462);g.lineTo(.0215,.24);g.lineTo(0,vb-.01);g.lineTo(-.0215,.24);g.clip();for(let i=0;i<12;i++)line(g,bump?'rgb(156,156,156)':rgba(tone(q,.17),.55),.0032,[-.03,.44-i*.03],[.03,.475-i*.03]);if(!bump){soft(g,'#000',.32,.022,.3,.014,.2);soft(g,'#fff',.2,-.007,.33,.008,.15)}g.restore();
        poly(g,c(q,176),[-.0185,.496],[.0185,.496],[.0115,.4575],[-.0115,.4575]);if(!bump){soft(g,'#fff',.25,-.005,.48,.009,.012);line(g,rgba(tone(q,-.14),.7),.0013,[-.0115,.4572],[.0115,.4572])}}
      for(const s of[-1,1]){poly(g,c(tone(o.shirt,.03),150),[s*.058,.53],[s*.012,.499],[s*.0195,.446],[s*.05,.47]);line(g,bump?'rgb(92,92,92)':rgba('#8d8478',.6),.0014,[s*.0125,.498],[s*.02,.4455],[s*.05,.469])}}
    /* 領片：上領、缺口、下領 */
    for(const s of[-1,1]){const X=(x,y)=>[s*x,y],w=f?.9:1,LP=[X(.03,.36),X(.052,.45),X(.083*w,.418),X(.079*w,.402),X(.112*w,.4),X(.098*w,.31),X(.052*w,.19),X(-.002,vb-.006),X(.004,vb+.045)],CL=[X(.05,.53),X(.092,.505),X(.1*w,.436),X(.083*w,.417),X(.052,.45),X(.038,.4)];
      if(!bump){g.save();g.translate(s*.004,-.005);poly(g,'rgba(0,0,0,.2)',...LP);g.restore()}else{g.save();g.translate(s*.0035,-.0035);poly(g,'rgb(104,104,104)',...LP);g.restore()}
      poly(g,c(dk,172),...LP);poly(g,c(tone(su,-.035),186),...CL);line(g,bump?'rgb(150,150,150)':rgba(hi,.75),.0015,X(.083*w,.418),X(.079*w,.402),X(.112*w,.4),X(.098*w,.31),X(.052*w,.19),X(.004,vb-.002));line(g,bump?'rgb(110,110,110)':rgba(dk2,.9),.0016,X(.052,.45),X(.083*w,.4175));line(g,bump?'rgb(110,110,110)':rgba(dk2,.75),.0014,X(.1*w,.436),X(.083*w,.4175),X(.079*w,.402));
      if(!bump)soft(g,hi,.35,s*.07,.33,.02,.07);
      /* 口袋 */
      poly(g,c('rgba(0,0,0,.18)',106),X(.072,.022),X(.142,.03),X(.142,-.008),X(.072,-.015));poly(g,c(tone(su,-.025),160),X(.072,.026),X(.142,.034),X(.141,.001),X(.073,-.007));line(g,bump?'rgb(176,176,176)':rgba(hi,.55),.0013,X(.072,.026),X(.142,.034))}
    /* 門襟、下擺開衩、釦子 */
    poly(g,c(tone(o.pants||su,-.05),84),[.008,-.085],[.052,y0-.01],[-.046,y0-.01]);line(g,bump?'rgb(92,92,92)':rgba(dk2,.95),.0022,[-.001,vb],[.01,.02],[.0085,-.085],[.03,-.132],[.052,y0]);line(g,bump?'rgb(92,92,92)':rgba(dk2,.8),.0018,[.0085,-.085],[-.016,-.12],[-.046,y0]);
    for(const y of f?[vb-.022]:[vb-.018,vb-.09]){if(!bump)oval(g,'rgba(0,0,0,.3)',.0115,y-.0018,.0072,.0072);oval(g,c(tone(su,-.15),208),.01,y,.0066,.0066);if(!bump){oval(g,rgba(hi,.7),.0084,y+.002,.0022,.0018);for(const d of[-1,1])oval(g,dk2,.01+d*.0016,y,.0008,.0008)}}
    if(!f){line(g,bump?'rgb(100,100,100)':rgba(dk2,.9),.002,[.098,.333],[.142,.34]);poly(g,c('#fbfaf6',160),[.1,.335],[.106,.352],[.114,.346],[.123,.358],[.129,.348],[.138,.351],[.14,.341]);if(!bump)line(g,'rgba(120,110,100,.4)',.001,[.114,.346],[.116,.337],[.129,.348])}
    if(o.acc==='pin'){const q=o.accC,x=.093,y=.352;if(!bump)soft(g,'#000',.4,x+.001,y-.004,.015,.013);for(let i=0;i<6;i++){const a=i/6*2*PI;oval(g,c(i%2?q:tone(q,-.1),190),x+Math.cos(a)*.0072,y+Math.sin(a)*.0072,.0048,.0048)}oval(g,c('#fffdf6',220),x,y,.0048,.0048);if(!bump)soft(g,'#fff',.9,x-.004,y+.005,.004,.004)}
  },px,Math.round(px*.72),{data:bump})}

export function makePerson(slot,{K=1.16,lite=false}={}){
  const o=LOOK[slot],f=o.f?1:0,G=shared(lite),pants=o.pants||o.suit,root=new T.Group(),bd=o.build||1,base=K*(f?.965:1);root.scale.set(base*bd,base*(o.ht||1),base*(1+(bd-1)*.45)); // 體型主要改寬度，前後少改一點，坐下時腳和椅子才對得上
  const mat=(c,r=.8,x={})=>new T.MeshStandardMaterial({color:c,roughness:r,...x});
  const cloth=mat(o.suit,.78),pant=mat(pants,.8),skin=mat(o.skin,.56),shoe=mat(o.shoe,.3),white=mat(o.shirt,.75);
  const mesh=(g,m,p,x=0,y=0,z=0)=>{const e=new T.Mesh(g,m);e.position.set(x,y,z);e.castShadow=true;e.receiveShadow=true;p.add(e);return e};
  const ball=(m,p,r,x,y,z,sx=1,sy=1,sz=1)=>{const e=mesh(G.ball,m,p,x,y,z);e.scale.set(r*sx,r*sy,r*sz);return e};
  const pel=new T.Group(),chest=new T.Group(),neck=new T.Group();root.add(pel);pel.add(chest);
  /* 西裝：領片、襯衫、領帶、釦子、口袋畫在貼圖上 */
  const y0=f?-.146:-.168,y1=f?.505:.515,own=[],keep=t=>{own.push(t);return t};
  mesh(G.body[f],mat('#fff',.8,{map:keep(suitPaint(o,f,y0,y1,lite?640:1024)),bumpMap:keep(suitPaint(o,f,y0,y1,lite?384:768,true)),bumpScale:lite?2.2:3}),chest);
  neck.position.set(0,f?.494:.504,-.006);neck.scale.x=1/lerp(1,bd,.65);chest.add(neck);mesh(new T.CylinderGeometry(f?.036:.046,f?.042:.053,.15,18),skin,neck,0,.035,0);if(!f)mesh(new T.CylinderGeometry(.0515,.0565,.034,20,1,true),white,neck,0,.002,.001); // 襯衫領子站起來的那一圈
  const head=new T.Group();head.position.set(0,.178,.012);neck.add(head);head.scale.setScalar(HS);
  const fo=keep(facePaint(o,false,lite?352:704)),fb=keep(facePaint(o,true,lite?352:704)),fm=mat('#fff',.55,{map:fo});mesh(G.head[f],fm,head);
  const hr=mesh(hairGeo(o,lite),mat(tone(o.hair,.035),o.style==='curl'?.62:.44,{map:strand(),bumpMap:strand(),bumpScale:.9}),head);
  if(!['wave','long'].includes(o.style))for(const s of[-1,1]){const e=mesh(new T.TorusGeometry(.0145,.0044,7,14,PI*1.45),skin,head,s*.0925,-.002,-.012);e.rotation.set(0,s*PI/2-s*.35,s>0?-.75:PI-.7+.02);e.scale.set(.78,1.25,1);ball(skin,head,.0125,s*.089,-.003,-.011,.5,1.35,.85)}
  if(o.glass){const gm=mat('#5a4032',.3),z=zAt(f,EYE[0],0)+.0125;for(const s of[-1,1]){const r=mesh(new T.TorusGeometry(.0225,.0019,8,28),gm,head,s*EYE[0],EYE[1]-.001,z);r.scale.set(1.04,.94,1);r.rotation.y=s*.14;const A=new T.Vector3(s*(EYE[0]+.0215),.006,z-.003),B=new T.Vector3(s*.0935,.007,-.012),t=mesh(new T.CylinderGeometry(.0016,.0016,A.distanceTo(B),6),gm,head);t.position.lerpVectors(A,B,.5);t.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize())}mesh(new T.TorusGeometry(.0155,.0017,6,10,PI*.6),gm,head,0,-.0065,z+.002).rotation.z=PI*.2}
  /* 四肢：整條一體，關節附近兩根骨頭平滑混合，膝蓋與手肘不會有接縫 */
  const skin2=(g,m,par,A,B,L,x,y,w)=>{if(!g.attributes.skinWeight){const p=g.attributes.position,ix=[],wt=[];for(let i=0;i<p.count;i++){const k=1-smoothstep(p.getY(i),-L-w,-L+w);ix.push(0,1,0,0);wt.push(1-k,k,0,0)}g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ix,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(wt,4))}
    const e=new T.SkinnedMesh(g,m);A.position.x=x;A.position.y=y;e.position.copy(A.position);par.add(e);root.updateMatrixWorld(true);e.bind(new T.Skeleton([A,B]));e.castShadow=e.receiveShadow=true;e.frustumCulled=false;return e};
  const legs=[-1,1].map(s=>{const hip=new T.Bone(),knee=new T.Bone(),foot=new T.Group();root.add(hip);hip.add(knee);knee.add(foot);knee.position.y=-L1;foot.position.y=-L2;mesh(G.shoe[f],shoe,foot);if(f){const h=mesh(new T.CylinderGeometry(.009,.006,.05,8),shoe,foot,0,-AH+.02,-.03);h.castShadow=false;ball(skin,foot,.026,0,-.005,-.005,1,1.4,1.1)}skin2(G.leg[f],pant,root,hip,knee,L1,s*.088,HIP,.075);return{s,hip,knee,foot}});
  const cufG=new T.CylinderGeometry(.0315,.0305,.026,16);
  const arms=[-1,1].map(s=>{const sh=new T.Bone(),el=new T.Bone(),ha=new T.Group();sh.position.set(s*(f?.156:.194),f?.41:.418,-.004);chest.add(sh);sh.add(el);el.add(ha);el.position.y=-U1;ha.position.y=-U2;skin2(G.arm[f],cloth,chest,sh,el,U1,sh.position.x,sh.position.y,.05);mesh(cufG,white,ha,0,0,0);const h=mesh(G.hand[s>0?1:0],skin,ha,0,-.004,0);if(f)h.scale.setScalar(.88);return{s,sh,el,ha,el0:-.75,tw:0,cur:new T.Vector3(s*.23,-.04,.03),tgt:new T.Vector3()}});
  /* 同一個關節上的小零件合成一個網格，減少手機的負擔 */
  const fuse=(g,keep=[])=>{const L=[];for(const c of [...g.children]){if(!c.isMesh||c.isSkinnedMesh||keep.includes(c))continue;c.updateMatrix();const q=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();q.applyMatrix4(c.matrix);for(const a of Object.keys(q.attributes))if(!['position','normal'].includes(a))q.deleteAttribute(a);const n=q.attributes.position.count,k=new Float32Array(n*3),m=c.material.color;for(let i=0;i<n;i++){k[i*3]=m.r;k[i*3+1]=m.g;k[i*3+2]=m.b}q.setAttribute('color',new T.BufferAttribute(k,3));L.push(q);g.remove(c)}if(L.length)mesh(T.mergeGeometries(L),fuse.m,g)};fuse.m=mat('#fff',.56,{vertexColors:true});
  fuse(head,[head.children[0],hr]);fuse(neck);legs.forEach(l=>fuse(l.foot));arms.forEach(a=>fuse(a.ha));
  /* 手上的東西 */
  const doc=new T.Group();{const c=mesh(new T.BoxGeometry(.25,.33,.008),mat('#d8c29a',.8),doc);const p=mesh(new T.BoxGeometry(.22,.3,.006),mat('#fdfbf6',.9),doc,0,.004,-.007);for(let i=0;i<6;i++){const l=mesh(new T.BoxGeometry(.16-.03*(i%3),.007,.002),mat('#a9a39a',1),doc,-.015*(i%3),.11-i*.036,-.0108);l.castShadow=false}c.receiveShadow=p.receiveShadow=false}fuse(doc);doc.position.set(0,.2,.3);doc.rotation.x=PI-.62;doc.rotation.z=PI;chest.add(doc);doc.visible=false;
  const cup=new T.Group();mesh(new T.CylinderGeometry(.032,.026,.085,18),mat('#f6f1e7',.35),cup,0,0,0);mesh(new T.CylinderGeometry(.034,.031,.03,18),mat('#8b5a38',.7),cup,0,0,0);fuse(cup);cup.position.set(0,-.085,.045);arms[1].ha.add(cup);cup.visible=false;
  const tel=mesh(new T.BoxGeometry(.009,.128,.062),mat('#23262b',.35),arms[1].ha,-.022,-.075,.004);tel.visible=false;

  const P={slot,root,head,look:o,x:0,z:0,yaw:0,speed:0,want:0,phase:Math.random(),sit:0,sitT:0,act:'idle',t:Math.random()*50,path:null,pi:0,lookAt:null,vis:1,up:0,sip:-9,H:(HIP+neck.position.y+head.position.y+.165*HS)*root.scale.y,free(){own.forEach(t=>t.dispose());hr.geometry.dispose()},
    set(x,z,yaw){this.x=x;this.z=z;this.yaw=yaw;this.yawT=yaw}};
  P.yawT=0;const S=(f?1.16:1.24),down=new T.Vector3(0,-1,0),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),q1=new T.Quaternion();let hy=0,hp=0,nextBlink=1+Math.random()*3,gz=0,gazeT=0,glance=0;
  /* 一隻腳在一個步態週期內的位置：前 60% 踩在地上往後退，後 40% 抬起往前擺 */
  const foot=(p,D)=>{const st=.6;if(p<st){const u=p/st,z=lerp(D/2,-D/2,u),toe=u<.14?lerp(.3,0,u/.14):0,heel=u>.58?-.75*((u-.58)/.42)**1.5:0;return[z,toe+heel]}
    const u=(p-st)/(1-st),e=u*u*(3-2*u);return[lerp(-D/2,D/2,e),u<.45?lerp(-.75,.12,u/.45):lerp(.12,.3,(u-.45)/.55),Math.sin(PI*u)**1.15*.042]};
  const leg2=(L,hy,az,ay,pitch)=>{const dy=hy-ay,D=clamp(Math.hypot(dy,az),.12,L1+L2-.004),a=Math.atan2(az,dy),A=Math.acos(clamp((L1*L1+D*D-L2*L2)/(2*L1*D),-1,1)),B=PI-Math.acos(clamp((L1*L1+L2*L2-D*D)/(2*L1*L2),-1,1)),th=-(a+A);L.hip.rotation.x=th;L.knee.rotation.x=B;L.foot.rotation.x=-pitch-th-B};
  const arm2=(A,t)=>{v1.copy(t).sub(A.sh.position);const D=clamp(v1.length(),.1,U1+U2-.004);v1.normalize();const c=(U1*U1+D*D-U2*U2)/(2*U1*D),h=Math.sqrt(Math.max(0,1-c*c));v2.set(A.s*.55,-1,A.el0);v2.addScaledVector(v1,-v2.dot(v1)).normalize();v3.copy(v1).multiplyScalar(c).addScaledVector(v2,h).normalize();A.sh.quaternion.setFromUnitVectors(down,v3);v1.multiplyScalar(D).addScaledVector(v3,-U1).normalize().applyQuaternion(q1.copy(A.sh.quaternion).invert());A.el.quaternion.setFromUnitVectors(down,v1)};
  P.pose=(dt)=>{P.t+=dt;const t=P.t,k=root.scale.z,w=smoothstep(P.speed,.05,.75);P.sit=damp(P.sit,P.sitT,4.5,dt);const s=smoothstep(P.sit,0,1);
    P.phase=(P.phase+P.speed*dt/k/S)%1;const ph=P.phase,c2=Math.cos(ph*4*PI),br=Math.sin(t*1.7);
    const D=.6*S*lerp(.55,1,w),sway=(1-w)*Math.sin(t*.55)*.012;hy=lerp(lerp(HIP-.004+br*.0015,HIP-.021-.028*c2,w),.53,s); // 骨盆高度：跨步最低、單腳支撐最高
    const lat=w*.018*Math.sin(ph*2*PI-.5);pel.position.set(lat+sway*(1-s),hy,-.02*s);pel.rotation.set(0,-w*.1*Math.cos(ph*2*PI),w*.025*Math.sin(ph*2*PI-.5));
    legs.forEach((L,i)=>{const p=(ph+(i?.5:0))%1,[gz0,pt,lift=0]=foot(p,D);let y=AH+lift,z=gz0,pit=pt;if(pit<0){y+=Math.sin(-pit)*.13*(p>.6?1-(p-.6)/.4*1.4:1);z+=(1-Math.cos(pit))*.13}else y+=Math.sin(pit)*.03;
      const iz=(i?.02:-.015),yy=lerp(lerp(AH,y,w),AH,s),zz=lerp(lerp(iz,z,w),.375+(i?.03:0),s);L.hip.position.set(L.s*lerp(.088,.082,w)+pel.position.x*.6,hy,pel.position.z);leg2(L,hy,zz-pel.position.z,yy,pit*w*(1-s))});
    /* 上半身 */
    const a=P.act,typ=a==='type'&&s>.5,rd=a==='read',talk=a==='talk'||a==='present';
    const lean=lerp(.085*w+(typ?.09:0)+(rd&&s>.5?.04:0),0,0);chest.rotation.set(damp(chest.rotation.x,lean+br*.004,6,dt),w*.17*Math.cos(ph*2*PI)+(talk?Math.sin(t*.8)*.06:0),-w*.02*Math.sin(ph*2*PI-.5));chest.position.y=0;chest.scale.y=1+br*.003;
    /* 手 */
    const se=(t-P.sip)/2.6,sipK=a==='cup'?Math.max(smoothstep(Math.sin(t*.55),.72,.95)*(1-w),se>0&&se<1?smoothstep(se,0,.28)*(1-smoothstep(se,.7,1)):0):0; // 平常隔一陣子喝一口；P.sip 是「現在喝一口」的時間
    arms.forEach((A,i)=>{const T0=A.tgt,sg=A.s;const sw=-Math.cos(((ph+(i?.5:0))%1)*2*PI),th=sw*.5*w+.03,e=.2+.24*w*(1+sw)*.5;
      T0.set(sg*(f?.205:.24),A.sh.position.y-Math.cos(th)*U1-Math.cos(th+e)*U2,Math.sin(th)*U1+Math.sin(th+e)*U2);
      if(s>.5&&!typ&&!rd&&w<.3)T0.set(sg*.13,.02,.27);
      if(typ){const j=Math.sin(t*(11+i*1.7)+i*2)*Math.max(0,Math.sin(t*.9+i*.6)+.55);T0.set(sg*(.095+.03*Math.sin(t*1.3+i)),.172+j*.009,.36);if(i&&Math.sin(t*.37)>.8)T0.set(.27,.175,.32)}
      else if(rd)T0.set(sg*.115,.13,.235);
      else if(a==='cup'&&i)T0.set(lerp(.17,.045,sipK),lerp(.2,.555,sipK),lerp(.25,.235,sipK));
      else if(a==='reach'&&i)T0.set(.02,.13,.33)
      else if(a==='phone'&&i)T0.set(f?.158:.178,.545,.1);
      else if(a==='stretch'&&w<.3){const q=smoothstep(Math.sin(t*.8),-.55,.5);T0.set(sg*lerp(.2,.07,q)+.05*q*Math.sin(t*.4),lerp(.1,.93,q),lerp(.16,.03,q))} // 雙手往上伸，再放下
      else if(a==='wave'&&i)T0.set(.3+.055*Math.sin(t*9),.66,.12);
      else if(talk&&w<.3){const g=.5+.5*Math.sin(t*1.5+i*2.2);if(a==='present'&&i)T0.set(.36,.33+.05*Math.sin(t*1.3),.2);else T0.set(sg*(.16+.07*g),.16+.09*g,.26)}
      const r=w>.5?16:7;A.cur.x=damp(A.cur.x,T0.x,r,dt);A.cur.y=damp(A.cur.y,T0.y,typ?20:r,dt);A.cur.z=damp(A.cur.z,T0.z,r,dt);A.el0=damp(A.el0,a==='phone'&&i?1.1:-.75,6,dt);arm2(A,A.cur);A.tw=damp(A.tw,typ?1:0,8,dt);A.ha.rotation.set(typ?-.22:rd?-.5:0,-A.s*1.35*A.tw,0)}); // 打字時手心朝下
    tel.visible=a==='phone'&&w<.5;doc.visible=rd&&w<2;cup.visible=a==='cup';if(cup.visible){const A=arms[1];cup.quaternion.copy(chest.quaternion).multiply(A.sh.quaternion).multiply(A.el.quaternion).multiply(A.ha.quaternion).invert().multiply(q1.setFromAxisAngle(v1.set(1,0,0),-.75*sipK))} // 杯口保持朝上，喝的時候才往嘴邊斜
    /* 頭：走路時穩住視線；工作時看螢幕或文件；偶爾抬頭 */
    if(t>gazeT){gazeT=t+1.5+Math.random()*3.5;glance=(Math.random()-.5)*(typ||rd?.25:.9)}let ty=glance*(1-w*.7)*(1-sipK),tp=typ?.13:rd?.38:a==='reach'?.3:-.1*sipK;if(typ&&Math.sin(t*.31)>.93)tp=-.05;
    if(P.lookAt){let d=Math.atan2(P.lookAt.x-P.x,P.lookAt.z-P.z)-P.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));ty=clamp(d,-1,1);tp=.02}
    gz=damp(gz,ty,4,dt);hp=damp(hp,tp,4,dt);neck.rotation.set(hp*.45-chest.rotation.x*.7,gz*.4-chest.rotation.y,0);head.rotation.set(hp*.55,gz*.6,Math.sin(t*.7)*.015);
    if(t>nextBlink){fm.map=t>nextBlink+.11?fo:fb;if(t>nextBlink+.11)nextBlink=t+1.6+Math.random()*4}
    root.position.set(P.x,P.up*s,P.z);root.rotation.y=P.yaw}; // up：高腳椅要把人墊高
  /* 沿路線走：看著前方一小段的點轉彎，接近終點減速 */
  P.step=(dt,others)=>{if(P.path){const L=P.path,V=P.max||1.28;while(P.pi<L.length-1&&Math.hypot(L[P.pi][0]-P.x,L[P.pi][1]-P.z)<.32)P.pi++;const[tx,tz]=L[P.pi];const last=P.pi===L.length-1,d=Math.hypot(tx-P.x,tz-P.z);
      let rest=d;for(let i=P.pi;i<L.length-1;i++)rest+=Math.hypot(L[i+1][0]-L[i][0],L[i+1][1]-L[i][1]);
      if(last&&d<.06||rest<.05){P.path=null;P.want=0;const f=P.done;P.done=null;f&&f()}else{P.yawT=Math.atan2(tx-P.x,tz-P.z);let dy=P.yawT-P.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));P.want=Math.min(V,.22+rest*1.5)*Math.max(.12,1-Math.abs(dy)*.75);
        for(const o of others){if(o===P||o.sitT)continue;const ox=o.x-P.x,oz=o.z-P.z,r=Math.hypot(ox,oz);if(r<.95&&r>.01&&(ox*Math.sin(P.yaw)+oz*Math.cos(P.yaw))/r>.45){P.wait=(P.wait||0)+dt;if(P.wait<2.2)P.want*=o.speed>.1&&o.slot<P.slot?.15:.6}}if(P.wait>0&&P.want>.6)P.wait=Math.max(0,P.wait-dt*.5)}}
    let dy=P.yawT-P.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));P.yaw+=dy*(1-Math.exp(-(P.path?7:5)*dt));P.speed=damp(P.speed,P.path?P.want:0,P.path?5:12,dt);if(P.speed<.01)P.speed=0;
    if(P.path){const q=Math.min(P.speed*dt,Math.hypot(P.path[P.pi][0]-P.x,P.path[P.pi][1]-P.z));P.x+=Math.sin(P.yaw)*q;P.z+=Math.cos(P.yaw)*q}};
  P.go=(path,done)=>{P.sitT=0;P.path=path;P.pi=Math.min(1,path.length-1);P.done=done;P.wait=0};
  return P}
