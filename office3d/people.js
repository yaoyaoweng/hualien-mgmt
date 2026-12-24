/* ========== 3D 虛擬辦公室：人物（外型、骨架、步態、動作） ==========
   步態：腳掌著地時固定在地上，身體往前移，腿的角度由腳的位置反推（IK），所以不會滑步；
   步頻由實際走的距離決定，走快走慢都對得上。 */
import * as T from './three.office.min.js';
const {lerp,clamp,smoothstep,damp}=T.MathUtils,PI=Math.PI;

/* 外型只用服裝與髮型的顏色區分，不含任何照片 */
/* ht 身高倍率、build 體寬倍率、mood 表情傾向（0 專注～1 開朗微笑）、acc 配件（tie 領帶／scarf 絲巾／brooch 胸針）與其顏色、eye 虹膜色 */
export const LOOK={
  athena:{f:1,suit:'#1f5a43',shirt:'#f2e9da',hair:'#5d3b27',style:'wave',skin:'#f0c9aa',shoe:'#8d5a35',lip:'#b8584f',ht:1.02,build:.98,mood:.9,acc:'brooch',accC:'#d8b25e',eye:'#4a2c1a'},
  edu:{f:1,suit:'#dccbb2',shirt:'#faf5ec',hair:'#3c251b',style:'long',skin:'#f6d5bb',shoe:'#b08a63',lip:'#c4655c',ht:.99,build:.94,mood:.72,acc:'scarf',accC:'#c98a7d',eye:'#3b2519'},
  org:{suit:'#5d6547',shirt:'#f7f4ee',hair:'#38261b',style:'curl',skin:'#dba985',shoe:'#6b3f28',beard:1,mus:1,ht:1.03,build:1.12,mood:.45,acc:'tie',accC:'#7a2e35',eye:'#2e1c12'},
  biz:{suit:'#6a2331',pants:'#3f4046',shirt:'#f7f4ee',hair:'#3a271c',style:'swept',skin:'#e2b492',shoe:'#5a3524',beard:1,ht:1.04,build:1.05,mood:.82,acc:'tie',accC:'#c9a227',eye:'#3b2519'},
  info:{suit:'#26304e',shirt:'#f7f7f5',hair:'#19181c',style:'fringe',skin:'#f3cfb4',shoe:'#1f1f22',ht:1,build:.92,mood:.22,acc:'tie',accC:'#5b7fa6',eye:'#241a14'},
  fin:{f:1,suit:'#78627b',shirt:'#efe3cf',hair:'#6c4631',style:'bun',skin:'#f2cdb0',shoe:'#6a5160',lip:'#b75d5b',glass:1,ht:.98,build:1,mood:.55,acc:'brooch',accC:'#cfd4dc',eye:'#4a2c1a'},
  me3:{f:1,suit:'#b8a0ad',shirt:'#fbf8f1',hair:'#1d1819',style:'long',skin:'#f6d5bd',shoe:'#dcb79c',lip:'#c4605f',ht:1,build:.95,mood:.75,acc:'scarf',accC:'#a8bfc9',eye:'#2e1c12'},
  me2:{f:1,suit:'#c7a878',pants:'#4b4a4e',shirt:'#fbf8f1',hair:'#33231c',style:'wave',skin:'#f3cfb3',shoe:'#5a4030',lip:'#bd6258',ht:.99,build:.97,mood:.65,acc:'brooch',accC:'#d8b25e',eye:'#3b2519'},
  me:{suit:'#c7a878',pants:'#4b4a4e',shirt:'#fbf8f1',hair:'#2f2622',style:'swept',skin:'#efc9ab',shoe:'#5a4030',ht:1.01,build:1,mood:.6,acc:'tie',accC:'#33526b',eye:'#3b2519'},
};
const L1=.43,L2=.42,AH=.075,U1=.265,U2=.245,HIP=.895;

/* 由橫切面橢圓放樣出平滑外形；rings:[y,rx,rz,cz] */
function loft(rings,{seg=28,rows=26,R=.25,fn}={}){
  const cr=new T.CatmullRomCurve3(rings.map(r=>new T.Vector3(r[0],r[1],r[2])),false,'centripetal'),cz=new T.CatmullRomCurve3(rings.map(r=>new T.Vector3(r[0],r[3]||0,0)),false,'centripetal');
  const p=[],uv=[],ix=[],y0=rings[0][0],y1=rings[rings.length-1][0],v=new T.Vector3();
  for(let j=0;j<=rows;j++){const a=cr.getPoint(j/rows),c=cz.getPoint(j/rows).y;for(let i=0;i<=seg;i++){const t=PI*1.5+i/seg*PI*2,s=Math.sin(t),k=Math.cos(t);v.set(Math.max(0,a.y)*s,a.x,c+Math.max(0,a.z)*k);if(fn)fn(v,s,k,(a.x-y0)/(y1-y0));p.push(v.x,v.y,v.z);
    const u=(clamp(v.x/R,-1,1)+1)/4;uv.push(i<=seg/2?u:1-u,(a.x-y0)/(y1-y0))}}
  for(let j=0;j<rows;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+1,c=a+seg+1;ix.push(a,b,c,b,c+1,c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
  const n=g.attributes.normal;for(let j=0;j<=rows;j++){const a=j*(seg+1),b=a+seg;v.set(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z)}
  return g}
/* 在「公尺」座標上畫布料與五官：正面 x∈[-R,R] */
function paint(R,y0,y1,base,f,px=1024,py=512){const c=document.createElement('canvas');c.width=px;c.height=py;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,px,py);const sx=px/4/R,sy=py/(y1-y0);
  g.save();g.beginPath();g.rect(0,0,px/2,py);g.clip();g.setTransform(sx,0,0,-sy,px/4,py+y0*sy);f(g);g.restore();const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const tone=(h,k)=>'#'+new T.Color(h).offsetHSL(0,0,k).getHexString();
const poly=(g,c,...p)=>{g.fillStyle=c;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
const line=(g,c,w,...p)=>{g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
const oval=(g,c,x,y,a,b)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill()};
const glow=(g,c,x,y,a,b,n=5)=>{for(let i=n;i>0;i--){g.globalAlpha=.05+.1*(1-i/(n+1));oval(g,c,x,y,a*i/n,b*i/n)}g.globalAlpha=1}; // 漸層暈染（腮紅/高光）
const _hairTex=new Map(); // 髮絲紋理：同髮色共用一張，不重複佔記憶體
function hairTex(color){if(_hairTex.has(color))return _hairTex.get(color);const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,256,256);
  for(let x=0;x<256;x+=3){const k=Math.sin(x*12.9898)*43758.5453,r=k-Math.floor(k);g.strokeStyle=r>.72?'rgba(255,235,210,.20)':r>.4?'rgba(255,255,255,.07)':'rgba(0,0,0,.16)';g.lineWidth=r>.85?2:1;g.beginPath();g.moveTo(x+Math.sin(x)*2,0);g.bezierCurveTo(x-4,85,x+4,170,x+Math.sin(x*2)*3,256);g.stroke()}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;_hairTex.set(color,t);return t}

const BODY=f=>f?[[-.145,.02,.02],[-.14,.178,.14],[-.06,.174,.13],[.08,.138,.108],[.2,.142,.114,.004],[.31,.166,.124,.008],[.4,.172,.108],[.445,.15,.092,-.004],[.475,.09,.074,-.006],[.5,.052,.054,-.004],[.505,.02,.02]]
  :[[-.165,.02,.02],[-.16,.184,.148],[-.06,.178,.134],[.08,.162,.12],[.2,.172,.124,.004],[.31,.196,.13,.006],[.4,.206,.114],[.448,.182,.098,-.004],[.48,.104,.08,-.006],[.51,.058,.058,-.004],[.515,.02,.02]];
const HEAD=[[-.142,.002,.002,.022],[-.138,.03,.028,.03],[-.12,.056,.056,.026],[-.085,.08,.086,.012],[-.035,.096,.106,.002],[.03,.104,.114,-.004],[.08,.098,.108,-.008],[.118,.074,.084,-.01],[.138,.036,.042,-.01],[.144,.002,.002,-.01]];
let _shared=null;
const shared=()=>_shared=_shared||{
  body:[0,1].map(f=>loft(BODY(f),{seg:36,rows:34})),
  head:loft(HEAD,{seg:36,rows:28,R:.12}),
  arm:[0,1].map(f=>{const q=f?.86:1;return loft([[-U1-U2-.004,.02,.02],[-U1-U2,.036*q,.038*q],[-U1-U2+.05,.037*q,.04*q],[-U1-.06,.043*q,.046*q],[-U1+.03,.046*q,.049*q],[-.12,.05*q,.055*q],[-.03,.057*q,.062*q],[.012,.048*q,.054*q],[.034,.02,.024]],{seg:16,rows:30})}),
  hand:loft([[-.115,.004,.004],[-.1,.02,.026],[-.06,.024,.036],[-.02,.022,.03],[.01,.02,.022]],{seg:12,rows:9}),
  leg:[0,1].map(f=>loft([[-L1-L2+(f?.012:.03),.02,.02],[-L1-L2+(f?.014:.032),f?.08:.058,f?.094:.072],[-L1-.24,f?.071:.056,f?.079:.066],[-L1-.04,f?.066:.06,f?.07:.066],[-L1+.05,f?.068:.064,f?.073:.069],[-.2,f?.079:.075,f?.084:.081],[-.12,.075,.081],[-.02,.066,.076],[.05,.05,.06],[.08,.02,.02]],{seg:18,rows:40})),
  shoe:[0,1].map(f=>{const g=loft(f?[[0,.026,.086,.052],[.012,.031,.092,.054],[.035,.028,.07,.036],[.062,.022,.034,.0],[.075,.01,.012,0]]:[[0,.038,.128,.054],[.02,.044,.134,.056],[.045,.04,.11,.04],[.075,.034,.055,0],[.09,.012,.016,0]],{seg:20,rows:12});g.translate(0,-AH,0);return g}),
  ball:new T.SphereGeometry(1,16,12),
};
/* 頭髮：比頭大一圈的外殼，臉的範圍收進皮膚裡，交界就是髮際線 */
function hairCap(st,R=1.1){
  const w={wave:[.012,17,9],long:[.004,9,4],curl:[.017,23,19],swept:[.011,13,7],fringe:[.007,19,6],bun:[.003,11,5]}[st],top={swept:.03,curl:.022,fringe:.016,wave:.012,long:.006,bun:.004}[st],line={fringe:.07,swept:.104,curl:.096,wave:.104,long:.098,bun:.112}[st],nape={wave:-.2,long:-.2,curl:-.075,swept:-.07,fringe:-.08,bun:-.085}[st];
  return loft(HEAD.map(([y,a,b,c])=>[y*(y>0?1.06:1),a*R+.004,b*R+.004,c]),{seg:52,rows:44,R:.13,fn(v,s,k){
    const n=Math.sin(s*w[1]+v.y*w[2]*7)*Math.cos(k*w[1]*.8+v.y*w[2]*4);const m=1+n*w[0]/.11*smoothstep(v.y,-.07,.02);v.x*=m;v.z*=m;if(v.y>.02)v.y+=top*smoothstep(v.y,.02,.13)*(1+n*.4)*(st==='swept'?1+.5*Math.max(0,k):1);
    const x=Math.abs(v.x),part=st==='fringe'?.012*Math.sin(v.x*70+1):st==='swept'?v.x*.16:st==='wave'||st==='long'?-x*.45+.02:0;
    const burn=v.y>-.03&&!st.match(/wave|long|bun/)?.026:.0,front=smoothstep(v.z,burn-.012,burn+.006),below=1-smoothstep(v.y,line+part-.006,line+part+.006);
    let hide=front*below;hide=Math.max(hide,1-smoothstep(v.y,nape-.006,nape+.006));const q=1-hide*.3;v.x*=q;v.z=(v.z+.004)*q-.004}})}
function longHair(st){const L=st==='long'?[[-.36,.02,.012,-.066],[-.33,.075,.03,-.07],[-.22,.112,.046,-.066],[-.08,.12,.07,-.046],[.03,.112,.08,-.03],[.09,.06,.05,-.02]]:[[-.225,.02,.016,-.035],[-.2,.088,.05,-.04],[-.12,.122,.072,-.036],[-.02,.12,.084,-.028],[.05,.108,.08,-.022],[.1,.05,.05,-.02]];
  return loft(L,{seg:40,rows:30,R:.15,fn(v,s,k){const a=st==='long'?.004:.012,n=Math.sin(s*9+v.y*34)*a+Math.sin(v.y*52+s*5)*a*.7;v.x+=s*n;v.z+=k*n;if(k>0)v.z-=k*.03}})}
function lock(st,sx){const L=st==='long'?.33:.185;const g=loft([[-L,.004,.004,.03],[-L*.9,.022,.017,.036],[-L*.5,.03,.022,.036],[0,.027,.024,.022],[.07,.017,.02,.008],[.085,.004,.004,.004]],{seg:14,rows:20,fn(v){const q=Math.sin(v.y*(st==='long'?20:42)+1)*(st==='long'?.006:.012);v.x+=q*sx}});g.translate(sx*.098,-.02,0);return g}

export function makePerson(slot,{K=1.16}={}){
  const o=LOOK[slot],f=o.f?1:0,G=shared(),pants=o.pants||o.suit,root=new T.Group(),base=K*(f?.965:1)*(o.ht||1);root.scale.set(base*(o.build||1),base,base*(o.build||1)); // 身高/體寬差異；步頻用 scale.x 反推，寬一點步幅也跟著放大，不滑步
  const mat=(c,r=.8,x={})=>new T.MeshStandardMaterial({color:c,roughness:r,...x});
  const cloth=mat(o.suit,.78),pant=mat(pants,.82),skin=mat(o.skin,.55),hair=mat('#fff',o.style==='curl'?.55:.36,{map:hairTex(o.hair)}),shoe=mat(o.shoe,.28),white=mat(o.shirt,.74);
  const mesh=(g,m,p,x=0,y=0,z=0)=>{const e=new T.Mesh(g,m);e.position.set(x,y,z);e.castShadow=true;e.receiveShadow=true;p.add(e);return e};
  const ball=(m,p,r,x,y,z,sx=1,sy=1,sz=1)=>{const e=mesh(G.ball,m,p,x,y,z);e.scale.set(r*sx,r*sy,r*sz);return e};
  const pel=new T.Group(),chest=new T.Group(),neck=new T.Group();root.add(pel);pel.add(chest);
  /* 西裝：領片、襯衫、釦子、口袋畫在貼圖上 */
  const y0=f?-.145:-.165,y1=f?.505:.515,dk=tone(o.suit,-.05),dk2=tone(o.suit,-.11),vb=f?.1:.13;
  const bt=paint(.25,y0,y1,o.suit,g=>{
    /* 布料細紋：經緯交錯的極淡線條，近看有織紋、遠看不吵 */
    for(let x=-.25;x<=.25;x+=.007)line(g,(Math.round(x/.007)%2?'rgba(255,255,255,.035)':'rgba(0,0,0,.045)'),.0016,[x,y0],[x,y1]);
    for(let y=y0;y<=y1;y+=.007)line(g,'rgba(0,0,0,.03)',.0014,[-.25,y],[.25,y]);
    glow(g,'rgba(255,255,255,.5)',0,.34,.17,.2,4); // 胸前柔光，讓西裝有立體感
    poly(g,o.shirt,[-.062,.52],[.062,.52],[0,vb]);poly(g,'rgba(0,0,0,.07)',[-.062,.52],[0,vb],[0,.52]); // 襯衫左半陰影
    if(!f){line(g,'rgba(0,0,0,.12)',.003,[0,.44],[0,vb]);poly(g,'#fff',[-.05,.5],[-.012,.455],[-.035,.41]);poly(g,'#fff',[.05,.5],[.012,.455],[.035,.41]);
      if(o.acc==='tie'){poly(g,o.accC,[-.016,.5],[.016,.5],[.011,.462],[-.011,.462]);poly(g,o.accC,[-.011,.462],[.011,.462],[.017,.3],[0,vb+.015],[-.017,.3]); // 領帶結＋領帶身
        for(let i=0;i<4;i++)line(g,'rgba(255,255,255,.4)',.004,[-.014,.44-i*.035],[.014,.415-i*.035]);line(g,'rgba(0,0,0,.18)',.0025,[.011,.462],[.017,.3],[0,vb+.015])}}
    else{poly(g,o.skin,[-.05,.52],[.05,.52],[0,.37]);
      if(o.acc==='scarf'){poly(g,o.accC,[-.058,.525],[.058,.525],[.02,.44],[0,.425],[-.02,.44]);poly(g,tone(o.accC,-.06),[-.02,.44],[.02,.44],[.03,.33],[.005,.31],[-.008,.42]);oval(g,tone(o.accC,.05),0,.435,.016,.013); // 絲巾圍領＋垂尾＋結
        line(g,'rgba(255,255,255,.35)',.003,[-.04,.5],[0,.44],[.04,.5])}
      else line(g,'#d8b25e',.003,[-.032,.46],[0,.4],[.032,.46])}
    for(const s of[-1,1]){poly(g,'rgba(0,0,0,.16)',[s*.06,.515],[s*.108,.395],[s*.082,.368],[s*.094,.345],[s*.006,vb-.004],[s*.016,vb+.045]); // 領片投影
      poly(g,dk,[s*.055,.52],[s*.1,.4],[s*.075,.375],[s*.088,.35],[0,vb],[s*.012,vb+.05]);
      line(g,tone(o.suit,.09),.0028,[s*.055,.52],[s*.1,.4],[s*.075,.375]); // 領片受光邊
      line(g,dk2,.003,[s*.1,.4],[s*.075,.375],[s*.088,.35],[0,vb]);line(g,dk2,.0035,[s*.075,.0],[s*.14,.012]);poly(g,dk,[s*.075,0],[s*.14,.012],[s*.14,-.02],[s*.075,-.032]);line(g,tone(o.suit,.07),.002,[s*.075,-.002],[s*.14,.01])}
    line(g,dk2,.0035,[0,vb],[.012,-.06],[.045,-.16]);
    for(const[bx,by]of[[.012,.07],[.016,0]]){oval(g,dk2,bx,by,.0065,.0065);oval(g,'rgba(255,255,255,.55)',bx-.002,by+.002,.0022,.0022)} // 釦子反光點
    if(!f)poly(g,'#fbfaf6',[.095,.33],[.135,.336],[.13,.352],[.118,.345],[.108,.352]);
    if(o.acc==='brooch'){oval(g,o.accC,.108,.345,.013,.013);oval(g,tone(o.accC,-.08),.108,.345,.0085,.0085);oval(g,'#fff',.105,.349,.0035,.0035);line(g,'rgba(255,255,255,.8)',.002,[.108,.362],[.108,.368]);line(g,'rgba(255,255,255,.8)',.002,[.092,.345],[.086,.345])} // 胸針＋閃光
  },1024,768);
  mesh(G.body[f],mat('#fff',.8,{map:bt}),chest);
  neck.position.set(0,f?.5:.51,-.004);chest.add(neck);mesh(new T.CylinderGeometry(f?.04:.05,f?.045:.055,.1,16),skin,neck,0,.02,0);
  const head=new T.Group();head.position.set(0,.168,.008);neck.add(head);head.scale.setScalar(1.19); // 頭略大，遠看也認得出來（精緻版略收，比例更接近真人）
  const mood=o.mood??.6,eyeC=o.eye||'#3b2519';
  const face=blink=>paint(.12,-.142,.144,o.skin,g=>{
    glow(g,'rgba(255,240,225,.55)',0,.055,.075,.07,4); // 額頭/鼻樑柔光
    glow(g,'rgba(232,130,105,.8)',-.06,-.04,.034,.026,6);glow(g,'rgba(232,130,105,.8)',.06,-.04,.034,.026,6); // 腮紅漸層暈染
    if(mood>.65){line(g,'rgba(160,90,70,.28)',.0022,[-.037,-.052],[-.031,-.064]);line(g,'rgba(160,90,70,.28)',.0022,[.037,-.052],[.031,-.064])} // 笑紋
    if(o.beard){const b=tone(o.hair,.02);for(let i=0;i<5;i++){g.globalAlpha=.1+.05*i;poly(g,b,[-.12,-.03-i*.004],[-.088,-.045-i*.004],[-.05,-.062-i*.003],[-.03,-.055-i*.003],[0,-.052-i*.003],[.03,-.055-i*.003],[.05,-.062-i*.003],[.088,-.045-i*.004],[.12,-.03-i*.004],[.12,-.15],[-.12,-.15])}g.globalAlpha=1} // 鬍鬚漸層
    for(const s of[-1,1]){const x=s*.041;
      if(blink)line(g,'#3a2620',.0045,[x-.016,.004],[x,-.002],[x+.016,.004]);
      else{oval(g,'#fdfbf8',x,.005,.019,.0155);oval(g,tone(eyeC,.1),x,.005,.012,.0145);oval(g,eyeC,x,.004,.0095,.012);oval(g,'#120b08',x,.004,.0058,.0075); // 虹膜漸層＋瞳孔
        oval(g,'#fff',x+.0045,.0105,.0042,.0044);oval(g,'rgba(255,255,255,.85)',x-.004,-.001,.0022,.0022); // 大小雙眼神光
        line(g,'#2b1a14',f?.0052:.0038,[x-.0195,.011],[x-.009,.0215],[x+.008,.022],[x+.0195,.012]); // 上眼線
        line(g,'rgba(90,55,40,.4)',.0022,[x-.015,-.008],[x,-.011],[x+.015,-.008]); // 下眼瞼
        if(f){line(g,'#2b1a14',.0038,[x+s*.016,.013],[x+s*.024,.021]);for(let i=0;i<3;i++)line(g,'#2b1a14',.0024,[x+s*(.008+i*.006),.019-i*.002],[x+s*(.011+i*.006),.026-i*.002])}} // 眼尾＋睫毛
      const browY=.04+(mood-.5)*.004,tilt=(.5-mood)*.008; // 開朗眉毛上揚、專注眉頭微壓
      for(let i=0;i<6;i++){const u=i/5;line(g,tone(o.hair,-.02),f?.0032:.0042,[x-s*.019+u*s*.038,browY-.004+Math.sin(u*PI)*.006-(u<.3?tilt*(1-u*3):0)],[x-s*.013+u*s*.038,browY+.003+Math.sin(u*PI)*.006-(u<.3?tilt*(1-u*3):0)])}} // 眉毛毛流（一根根畫）
    line(g,'rgba(120,60,40,.3)',.0028,[-.007,-.033],[0,-.036],[.007,-.033]);glow(g,'rgba(255,240,225,.5)',0,-.02,.008,.02,3); // 鼻頭高光
    if(o.mus)poly(g,tone(o.hair,-.01),[-.034,-.062],[-.012,-.047],[0,-.05],[.012,-.047],[.034,-.062],[.01,-.058],[-.01,-.058]);
    const mw=.02+mood*.008,curve=-.066-mood*.006,lipC=o.lip||'#a8604e'; // mood 越高嘴角越上揚、嘴唇越寬
    poly(g,tone(lipC,-.03),[-mw,-.062],[-mw*.45,-.056],[0,-.059],[mw*.45,-.056],[mw,-.062],[mw*.5,curve],[0,curve-.004],[-mw*.5,curve]); // 唇形（上唇唇峰＋下唇）
    line(g,tone(lipC,-.14),.0028,[-mw,-.062],[0,-.0645],[mw,-.062]);
    if(f)line(g,'rgba(255,255,255,.8)',.0028,[-.011,curve+.001],[.011,curve+.001])},1024,512); // 唇面光澤
  const fo=face(false),fb=face(true),fm=mat('#fff',.52,{map:fo});mesh(G.head,fm,head);
  ball(skin,head,.0125,0,-.018,.111,.9,1.25,.9);for(const s of[-1,1])ball(skin,head,.021,s*.101,-.004,-.006,.45,1.1,.8);
  const hairMeshes=[mesh(hairCap(o.style),hair,head)];if(o.style==='long'||o.style==='wave'){hairMeshes.push(mesh(longHair(o.style),hair,head));for(const s of[-1,1])hairMeshes.push(mesh(lock(o.style,s),hair,head))} // 頭髮不併入 fuse，保留髮絲紋理與光澤
  if(o.style==='bun'){hairMeshes.push(ball(hair,head,.052,0,.045,-.142,1.1,1,.9));for(const s of[-1,1]){const k=mesh(lock('wave',s),hair,head);k.scale.set(.94,.62,.8);hairMeshes.push(k)}}
  if(o.style==='fringe')for(let i=0;i<7;i++)ball(hair,head,.026,-.062+i*.0205,.084-.005*Math.abs(i-2.5),.098-.0045*(i-3)**2,.8,1.35,.62).rotation.z=.25-.06*i;
  if(o.style==='curl')for(let i=0;i<34;i++){const a=i*2.4,h=i/34;ball(hair,head,.03,Math.cos(a)*.092*Math.sqrt(1-h*h*.75),.075+h*.09,-.014+Math.sin(a)*.1*Math.sqrt(1-h*h*.75))}
  if(o.glass){const gm=mat('#5a4032',.3);for(const s of[-1,1]){mesh(new T.TorusGeometry(.0235,.0028,8,24),gm,head,s*.041,.004,.108);const t=mesh(new T.CylinderGeometry(.002,.002,.1,6),gm,head,s*.086,.006,.058);t.rotation.set(PI/2,0,s*-.42)}mesh(new T.CylinderGeometry(.0022,.0022,.036,6),gm,head,0,.008,.113).rotation.z=PI/2}
  /* 四肢：整條一體，關節附近兩根骨頭平滑混合，膝蓋與手肘不會有接縫 */
  const skin2=(g,m,par,A,B,L,x,y,w)=>{if(!g.attributes.skinWeight){const p=g.attributes.position,ix=[],wt=[];for(let i=0;i<p.count;i++){const k=1-smoothstep(p.getY(i),-L-w,-L+w);ix.push(0,1,0,0);wt.push(1-k,k,0,0)}g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ix,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(wt,4))}
    const e=new T.SkinnedMesh(g,m);A.position.x=x;A.position.y=y;e.position.copy(A.position);par.add(e);root.updateMatrixWorld(true);e.bind(new T.Skeleton([A,B]));e.castShadow=e.receiveShadow=true;e.frustumCulled=false;return e};
  const legs=[-1,1].map(s=>{const hip=new T.Bone(),knee=new T.Bone(),foot=new T.Group();root.add(hip);hip.add(knee);knee.add(foot);knee.position.y=-L1;foot.position.y=-L2;mesh(G.shoe[f],shoe,foot);if(f){const h=mesh(new T.CylinderGeometry(.009,.006,.05,8),shoe,foot,0,-AH+.02,-.03);h.castShadow=false;ball(skin,foot,.026,0,-.005,-.005,1,1.4,1.1)}skin2(G.leg[f],pant,root,hip,knee,L1,s*.088,HIP,.075);return{s,hip,knee,foot}});
  const cufG=new T.CylinderGeometry(.037,.036,.018,16);
  const arms=[-1,1].map(s=>{const sh=new T.Bone(),el=new T.Bone(),ha=new T.Group();sh.position.set(s*(f?.156:.194),f?.41:.418,-.004);chest.add(sh);sh.add(el);el.add(ha);el.position.y=-U1;ha.position.y=-U2;skin2(G.arm[f],cloth,chest,sh,el,U1,sh.position.x,sh.position.y,.05);mesh(cufG,white,ha,0,0,0);const h=mesh(G.hand,skin,ha,0,-.004,0);if(f)h.scale.setScalar(.88);const t=ball(skin,ha,.011,-s*.004,-.045,.03,1,2.4,1);t.rotation.x=-.5;return{s,sh,el,ha,cur:new T.Vector3(s*.23,-.04,.03),tgt:new T.Vector3()}});
  /* 同一個關節上的小零件合成一個網格，減少手機的負擔 */
  const fuse=(g,keep=[])=>{const L=[];for(const c of [...g.children]){if(!c.isMesh||c.isSkinnedMesh||keep.includes(c))continue;c.updateMatrix();const q=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();q.applyMatrix4(c.matrix);for(const a of Object.keys(q.attributes))if(!['position','normal'].includes(a))q.deleteAttribute(a);const n=q.attributes.position.count,k=new Float32Array(n*3),m=c.material.color;for(let i=0;i<n;i++){k[i*3]=m.r;k[i*3+1]=m.g;k[i*3+2]=m.b}q.setAttribute('color',new T.BufferAttribute(k,3));L.push(q);g.remove(c)}if(L.length)mesh(T.mergeGeometries(L),fuse.m,g)};fuse.m=mat('#fff',.5,{vertexColors:true});
  fuse(head,[head.children[0],...hairMeshes]);legs.forEach(l=>fuse(l.foot));arms.forEach(a=>fuse(a.ha));
  /* 手上的東西 */
  const doc=new T.Group();{const c=mesh(new T.BoxGeometry(.25,.33,.008),mat('#d8c29a',.8),doc);const p=mesh(new T.BoxGeometry(.22,.3,.006),mat('#fdfbf6',.9),doc,0,.004,-.007);for(let i=0;i<6;i++){const l=mesh(new T.BoxGeometry(.16-.03*(i%3),.007,.002),mat('#a9a39a',1),doc,-.015*(i%3),.11-i*.036,-.0108);l.castShadow=false}c.receiveShadow=p.receiveShadow=false}fuse(doc);doc.position.set(0,.2,.3);doc.rotation.x=PI-.62;doc.rotation.z=PI;chest.add(doc);doc.visible=false;
  const cup=new T.Group();mesh(new T.CylinderGeometry(.032,.026,.085,18),mat('#f6f1e7',.35),cup,0,0,0);mesh(new T.CylinderGeometry(.034,.031,.03,18),mat('#8b5a38',.7),cup,0,0,0);fuse(cup);cup.position.set(0,-.085,.045);arms[1].ha.add(cup);cup.visible=false;

  const P={slot,root,head,look:o,x:0,z:0,yaw:0,speed:0,want:0,phase:Math.random(),sit:0,sitT:0,act:'idle',t:Math.random()*50,path:null,pi:0,lookAt:null,vis:1,up:0,sip:-9,H:1.72*base, // 名牌/點擊高度跟著實際身高走
    set(x,z,yaw){this.x=x;this.z=z;this.yaw=yaw;this.yawT=yaw}};
  P.yawT=0;const S=(f?1.16:1.24),down=new T.Vector3(0,-1,0),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),q1=new T.Quaternion();let hy=0,hp=0,nextBlink=1+Math.random()*3,gz=0,gazeT=0,glance=0;
  /* 一隻腳在一個步態週期內的位置：前 60% 踩在地上往後退，後 40% 抬起往前擺 */
  const foot=(p,D)=>{const st=.6;if(p<st){const u=p/st,z=lerp(D/2,-D/2,u),toe=u<.14?lerp(.3,0,u/.14):0,heel=u>.58?-.75*((u-.58)/.42)**1.5:0;return[z,toe+heel]}
    const u=(p-st)/(1-st),e=u*u*(3-2*u);return[lerp(-D/2,D/2,e),u<.45?lerp(-.75,.12,u/.45):lerp(.12,.3,(u-.45)/.55),Math.sin(PI*u)**1.15*.042]};
  const leg2=(L,hy,az,ay,pitch)=>{const dy=hy-ay,D=clamp(Math.hypot(dy,az),.12,L1+L2-.004),a=Math.atan2(az,dy),A=Math.acos(clamp((L1*L1+D*D-L2*L2)/(2*L1*D),-1,1)),B=PI-Math.acos(clamp((L1*L1+L2*L2-D*D)/(2*L1*L2),-1,1)),th=-(a+A);L.hip.rotation.x=th;L.knee.rotation.x=B;L.foot.rotation.x=-pitch-th-B};
  const arm2=(A,t)=>{v1.copy(t).sub(A.sh.position);const D=clamp(v1.length(),.1,U1+U2-.004);v1.normalize();const c=(U1*U1+D*D-U2*U2)/(2*U1*D),h=Math.sqrt(Math.max(0,1-c*c));v2.set(A.s*.55,-1,-.75);v2.addScaledVector(v1,-v2.dot(v1)).normalize();v3.copy(v1).multiplyScalar(c).addScaledVector(v2,h).normalize();A.sh.quaternion.setFromUnitVectors(down,v3);v1.multiplyScalar(D).addScaledVector(v3,-U1).normalize().applyQuaternion(q1.copy(A.sh.quaternion).invert());A.el.quaternion.setFromUnitVectors(down,v1)};
  P.pose=(dt)=>{P.t+=dt;const t=P.t,k=root.scale.x,w=smoothstep(P.speed,.05,.75);P.sit=damp(P.sit,P.sitT,4.5,dt);const s=smoothstep(P.sit,0,1);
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
      else if(a==='cup'&&i)T0.set(lerp(.17,.045,sipK),lerp(.2,.51,sipK),lerp(.25,.225,sipK));
      else if(a==='reach'&&i)T0.set(.02,.13,.33)
      else if(a==='phone'&&i)T0.set(.135,.585,.05);
      else if(a==='stretch'&&w<.3){const q=smoothstep(Math.sin(t*.8),-.55,.5);T0.set(sg*lerp(.2,.07,q)+.05*q*Math.sin(t*.4),lerp(.1,.93,q),lerp(.16,.03,q))} // 雙手往上伸，再放下
      else if(a==='wave'&&i)T0.set(.3+.055*Math.sin(t*9),.66,.12);
      else if(talk&&w<.3){const g=.5+.5*Math.sin(t*1.5+i*2.2);if(a==='present'&&i)T0.set(.36,.33+.05*Math.sin(t*1.3),.2);else T0.set(sg*(.16+.07*g),.16+.09*g,.26)}
      const r=w>.5?16:7;A.cur.x=damp(A.cur.x,T0.x,r,dt);A.cur.y=damp(A.cur.y,T0.y,typ?20:r,dt);A.cur.z=damp(A.cur.z,T0.z,r,dt);arm2(A,A.cur);A.ha.rotation.x=typ||rd?-.5:0});
    doc.visible=rd&&w<2;cup.visible=a==='cup';if(cup.visible){const A=arms[1];cup.quaternion.copy(chest.quaternion).multiply(A.sh.quaternion).multiply(A.el.quaternion).multiply(A.ha.quaternion).invert().multiply(q1.setFromAxisAngle(v1.set(1,0,0),-.75*sipK))} // 杯口保持朝上，喝的時候才往嘴邊斜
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
