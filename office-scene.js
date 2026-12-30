/* ========== 虛擬辦公室場景（全景、四時段、人物、遮擋） ==========
   office.js 管房間、功能入口、資料與權限；這個檔只管「背景那一層」，拿掉它辦公室仍可操作。
   - 座標一律用全景原圖像素（1672 × 941），畫面上換算成百分比，縮放不會偏移。
   - 人物走動與姿勢都是「情境動畫」，不讀也不代表任務；實際工作狀態只出現在 office.js 的標籤。
   - 人物圖是個人資料：只存在本人的私人儲存空間（portraits/使用者ID/），不放進網站檔案。沒有匯入的人只看到場景。
   - 換素材：改 VO_SCENE 與 office/v2/ 內的檔案即可，說明見 office/README.md。 */
"use strict";

const VO_SCENE={w:1672,h:941,dir:'office/v2/',
  standH:.078,sitR:.72,                       // 站姿高＝全景寬的 7.8%，坐姿為站姿的 72%
  scale:y=>y<600?.8+Math.max(0,y-255)/345*.2:1+(y-600)/300*.08,   // 越靠後方越小
  /* 遮擋：b 是物件落地線。人物腳點在它之前（y 較大）就畫在前面，否則被它擋住 */
  occ:[{id:'my-desk',b:259,x:580,y:211,w:155,h:50},{id:'athena-desk',b:258,x:973,y:211,w:149,h:48},{id:'booth',b:600,x:508,y:400,w:172,h:202},{id:'lounge-shrub',b:646,x:756,y:589,w:72,h:53},{id:'elena-shrub',b:745,x:1504,y:632,w:125,h:111},{id:'reception',b:832,x:696,y:714,w:313,h:120}],
  /* 各人自己的位置：第一個是預設；[x, y, 姿勢, 縮放修正] */
  home:{self:[[647,243,'sit'],[556,272,'read'],[628,286,'talk'],[560,276,'stand']],
    athena:[[1047,243,'sit'],[1090,284,'read'],[1004,284,'meeting']],
    edu:[[428,363,'meeting'],[452,428,'sit'],[272,364,'stand']],
    org:[[1462,389,'talk'],[1312,388,'sit'],[1345,388,'stand']],
    biz:[[1457,513,'meeting',.78],[1385,513,'stand',.78],[1290,514,'sit',.82]],
    info:[[437,618,'sit'],[425,617,'read'],[440,617,'talk']],
    fin:[[1512,710,'sit'],[1562,668,'read'],[1553,668,'stand']]},
  /* 公共區域；pair 相同的兩格站在一起時像在交談 */
  pub:[{x:552,y:536,pose:'stand'},{x:642,y:540,pose:'talk'},{x:1008,y:505,pose:'read'},{x:1062,y:512,pose:'talk'},{x:850,y:802,pose:'stand'},{x:1236,y:842,pose:'read'},{x:1332,y:842,pose:'talk'}],
  walk:[{y:888,x0:430,x1:1290},{y:628,x0:702,x1:1085}],speed:104, // 每秒走幾個原圖像素；步頻會自動配合，不會滑步
};
/* 時段（台北時間）：07、13、17、21 時切換，凌晨沿用夜間 */
const VO_PERIODS=[['morning','晨間'],['day','日間'],['sunset','夕陽'],['night','夜間']];
function voPeriodOf(h){return h>=7&&h<13?'morning':h>=13&&h<17?'day':h>=17&&h<21?'sunset':'night'}

/* ---------- 人物動作圖：雲端 portraits/使用者ID/pose-槽位.json，本機 IndexedDB 快取 ---------- */
const VO_POSES=['stand','walk','sit','read','meeting','talk'];
const Poses={data:{},_at:null,
  key:slot=>'poses_'+(ME?ME.id:'local')+'_'+slot,path:slot=>`${ME.id}/pose-${slot}.json`,
  check(d){for(const p of VO_POSES){const q=d&&d[p];if(!q||!(q.w>0&&q.h>0&&q.bh>0)||!isFinite(q.ax)||!isFinite(q.ay)||!/^[A-Za-z0-9+/=]+$/.test(q.src||''))throw new Error('人物動作圖缺少或格式不正確：'+p)}},
  set(slot,d){this.drop(slot);const o={};for(const p of VO_POSES){const{src,...m}=d[p];o[p]={w:+m.w,h:+m.h,ax:+m.ax,ay:+m.ay,bh:+m.bh,url:URL.createObjectURL(new Blob([unb64(src)],{type:'image/webp'}))}}this.data[slot]=o},
  async gait(slot){const q=this.data[slot]&&this.data[slot].walk;if(!q||q.gait)return;try{q.gait=await VoGait.sheet(slot,q)}catch(e){console.warn('走路動作產生失敗，改用單張圖',slot,e)}},
  drop(slot){const o=this.data[slot];if(o){for(const p in o)URL.revokeObjectURL(o[p].url);if(o.walk&&o.walk.gait)URL.revokeObjectURL(o.walk.gait.url)}delete this.data[slot]},
  async putAll(poses){const at=Date.now(),done=[];
    for(const s of PEOPLE){const d=poses[s];if(!d)continue;this.check(d);
      if(CLOUD&&ME)await Cloud.upload('portraits',this.path(s),new Blob([JSON.stringify(d)],{type:'application/json'}));
      await IDB.set(this.key(s),{at,d});this.set(s,d);await this.gait(s);done.push(s)}
    if(done.length){const cur=(Prefs.get('_poses')||{}).slots||{};await Prefs.put('_poses',{slots:{...cur,...Object.fromEntries(done.map(s=>[s,at]))}})}
    VoScene.resetActors();return done.length},
  async raw(slot){const at=((Prefs.get('_poses')||{}).slots||{})[slot];if(!at)return null;
    let c=null;try{c=await IDB.get(this.key(slot))}catch(e){}
    if(c&&c.at===at)return c.d;
    if(CLOUD&&ME){const d=JSON.parse(await(await Cloud.download('portraits',this.path(slot))).text());this.check(d);try{await IDB.set(this.key(slot),{at,d})}catch(e){}return d}
    return c?c.d:null},
  async clear(slot){const p=Prefs.get('_poses');this.drop(slot);try{await IDB.del(this.key(slot))}catch(e){}
    if(p&&p.slots&&p.slots[slot]){const s={...p.slots};delete s[slot];await Prefs.put('_poses',{slots:s});if(CLOUD&&ME){try{await Cloud.remove('portraits',[this.path(slot)])}catch(e){}}}
    VoScene.resetActors()},
  /* 進辦公室才載入，不拖慢其他頁面 */
  async loadAll(){const id=ME?ME.id:'local';if(this._at===id)return;this._at=id;
    await Promise.all(PEOPLE.map(async slot=>{if(this.data[slot])return;try{const d=await this.raw(slot);if(d&&!this.data[slot])this.set(slot,d);await this.gait(slot)}catch(e){console.warn('人物動作圖載入失敗',slot,e);this._at=null}}))},
};

/* ---------- 走路步態：把「走路」那一張圖拆成頭身、雙手、雙腿，依步態重新擺位 ----------
   不重新生成人物，也不改圖；每次載入時在瀏覽器裡算出 12 格連續動作。
   座標是走路圖的百分比：C 胯下、H 髖、KF/AF 前腳膝與踝、KR/AR 後腳膝與踝、hem 外套下襬、F/R 前後褲腳線、S/E 近側肩與肘、X 身體前緣、arm 近側手臂內緣；選填 bev 胯部削角、cap 留在身體上的肩線。
   只適用素材包 V2.4 的走路圖（用寬高比對），換了別的圖就自動退回原本的單張走路圖。 */
const VO_GAIT={
  self:{size:[297,562],C:[43,63.5],H:[45,50],KF:[62.5,73.5],AF:[79.5,92],KR:[26,73.5],AR:[9,91.5],hem:56,F:[72.5,94.5,85,90.5],R:[1.5,90.5,15.5,94],S:[34,24],E:[24,37.5],X:59,bev:7,cap:[[37.5,24.5],[33,24],[28.5,21.5],[18,21]],arm:[[33,19],[24,26],[13,42],[0,64],[17,64],[18.5,53.5],[25,45],[31,37],[38,29],[40,22]]},
  athena:{size:[343,562],C:[44,60],H:[45,49],KF:[63,72],AF:[82,92],KR:[28,72],AR:[9,91],hem:53.5,F:[73,94.5,89,89],R:[1,90,17,94],S:[37,24],E:[27,38],X:57.5,arm:[[34,19.5],[26,27],[14,42],[4,64],[23,64],[24,53],[29,46],[37,36],[42.5,29],[42,22]]},
  edu:{size:[333,562],C:[45,64],H:[47,51],KF:[65,75],AF:[82,93],KR:[29,75],AR:[10,92],hem:57,F:[71,96,90,90.5],R:[1,90,18,95],S:[41,26],E:[30,40],X:61.5,arm:[[38,24],[33.5,31],[25,36],[14,50],[6,66],[25,64],[26,55],[34,45],[42,38],[46,31],[45,25]]},
  org:{size:[368,562],C:[45,63],H:[47,50.5],KF:[65,74],AF:[80,92],KR:[29,75],AR:[10,91],hem:56.5,F:[75,95.5,85,90.5],R:[3,90.5,13,93],S:[37,23],E:[28,38],X:57.5,arm:[[36,17],[27,24],[15,44],[5,66],[23,66],[24.5,55],[31,45],[38,37],[43.5,29],[43,21]]},
  biz:{size:[365,562],C:[46,62.5],H:[47,50],KF:[66,74],AF:[79,92],KR:[29,74],AR:[10,91],hem:56,F:[72,95,84,90],R:[3,90.5,16,93.5],S:[36,23],E:[27,38],X:58.5,arm:[[35,17],[27,24],[15,42],[5,65],[23,65],[24.5,54],[30,45],[37,36],[42,29],[42,21]]},
  info:{size:[367,562],C:[45,62.5],H:[47,50],KF:[64,74],AF:[79,92],KR:[29,75],AR:[10,91],hem:56,F:[73,95.5,85,91],R:[3,90,15,94],S:[38,23],E:[28,38],X:60,arm:[[37,17],[28,24],[16,42],[5,65],[23,65],[25,54],[32,45],[39,36],[44,29],[44,21]]},
  fin:{size:[360,562],C:[43,63],H:[45,50.5],KF:[62,74],AF:[80,92.5],KR:[28,75],AR:[10,91.5],hem:55.5,F:[74,97,90,90.5],R:[1,91,18,95.5],S:[35,24],E:[26,38],X:59,arm:[[34,19],[26,25],[14,42],[4,64],[21,64],[22.5,54],[29,45],[36,37],[41,30],[41,22]]},
};
const VoGait={N:12,S:.893,  // S：走一個循環（左右各一步）前進幾個身高
  async sheet(slot,q){const G=VO_GAIT[slot];if(!G||Math.abs(q.w-G.size[0])>2||Math.abs(q.h-G.size[1])>2)return null;
    const im=new Image();im.src=q.url;await im.decode();const W=q.w,H=q.h,N=this.N,k=300/H,px=W*.12,cw=Math.round((W+px*2)*k),ch=Math.round(H*1.02*k);
    const c=document.createElement('canvas');c.width=cw*N;c.height=ch;const g=c.getContext('2d');const P=a=>[a[0]*W/100,a[1]*H/100],D=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]),A=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1]); // 角度：0 朝下、正的朝前
    const s0=document.createElement('canvas');s0.width=W;s0.height=H;const g0=s0.getContext('2d',{willReadFrequently:true});g0.drawImage(im,0,0);
    const hue=(x,y)=>{const d=g0.getImageData(Math.round(x*W/100)-3,Math.round(y*H/100)-3,7,7).data;let r=[0,0,0],n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>200){r[0]+=d[i];r[1]+=d[i+1];r[2]+=d[i+2];n++}return`rgb(${r.map(v=>Math.round(v/Math.max(1,n))).join()})`};
    const h0=P(G.H),kf=P(G.KF),af=P(G.AF),kr=P(G.KR),ar=P(G.AR),sh=P(G.S),el=P(G.E),mid=(a,b,t=.5)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    const cF=hue(...mid(G.H,G.KF,.62)),cR=hue(...mid(G.H,G.KR,.66)),cJ=hue(G.X-13,36),L1=(D(h0,kf)+D(h0,kr))/2,L2=(D(kf,af)+D(kr,ar))/2,gy=H*.995,AH=gy-(af[1]+ar[1])/2,DD=(af[0]-ar[0])/.833;
    const poly=L=>{g.beginPath();L.forEach((p,i)=>{const[x,y]=P(p);i?g.lineTo(x,y):g.moveTo(x,y)});g.closePath()};
    /* 把圖上 clip 範圍那一塊，以 from 為軸轉 a 度，放到 to */
    const part=(clip,from,to,a)=>{g.save();g.translate(to[0],to[1]);g.rotate(-a);g.translate(-from[0],-from[1]);poly(clip);g.clip();g.drawImage(im,0,0,W,H);g.restore()};
    const cap=(a,b,r0,r1,col)=>{const t=Math.atan2(b[1]-a[1],b[0]-a[0]),n=[-Math.sin(t),Math.cos(t)];g.fillStyle=col;g.beginPath();g.arc(a[0],a[1],r0,0,7);g.fill();g.beginPath();g.arc(b[0],b[1],r1,0,7);g.fill();g.beginPath();g.moveTo(a[0]+n[0]*r0,a[1]+n[1]*r0);g.lineTo(b[0]+n[0]*r1,b[1]+n[1]*r1);g.lineTo(b[0]-n[0]*r1,b[1]-n[1]*r1);g.lineTo(a[0]-n[0]*r0,a[1]-n[1]*r0);g.fill()};
    /* 膝蓋處的分割線（垂直於腿） */
    const cutAt=(a,b,c,r,r2=r)=>{const t=A(P(a),P(c)),n=[Math.cos(t),-Math.sin(t)];return[[b[0]-n[0]*r*100/W,b[1]-n[1]*r*100/H],[b[0]+n[0]*r2*100/W,b[1]+n[1]*r2*100/H]]};
    const qf=cutAt(G.H,G.KF,G.AF,W*.3),qr=cutAt(G.H,G.KR,G.AR,W*.3),dn=(p,d)=>[p[0],p[1]+d],B=G.bev||0;
    const cl={tf:[[G.C[0]+B*.6,G.hem],[G.C[0]+B*.4,G.C[1]+B*.5],qf[0],qf[1],[G.X+7,G.hem-1]].map((p,i)=>i===2||i===3?dn(p,1.2):p),sf:[dn(qf[0],-1.2),dn(qf[1],-1.2),[104,G.F[3]-3],[G.F[2],G.F[3]],[G.F[0],G.F[1]],[G.C[0]+4,99]],ff:[[G.F[0]-3,G.F[1]-1.2],[G.F[0],G.F[1]-1.2],[G.F[2],G.F[3]-1.2],[104,G.F[3]-4],[104,103],[G.F[0]-3,103]],
      tr:[[G.C[0]+.6-B,G.hem],[G.C[0]+.6-B*.4,G.C[1]+B*.5],dn(qr[1],1.2),dn(qr[0],1.2),[19,68],[25,G.hem]],sr:[dn(qr[1],-1.2),dn(qr[0],-1.2),[-3,80],[-3,G.R[1]],[G.R[0],G.R[1]],[G.R[2],G.R[3]],[G.C[0]-3,98]],fr:[[-3,G.R[1]-3],[G.R[0],G.R[1]-1.2],[G.R[2],G.R[3]-1.2],[30,G.R[3]],[30,103],[-3,103]]};
    const inner=G.arm.slice(5).reverse(),body=[[18,-1],[78,-1],[78,20],[G.X,31],[G.X,49],[G.X+.6,G.hem-1],[G.C[0]+9,G.hem+.6],[G.C[0],G.hem+1.4],[24,G.hem],...G.arm.slice(5),...(G.cap?G.cap:slot==='edu'?[[38,24],[33.5,31],[31,34],[18,34]]:[[34,G.arm[0][1]-.2],[18,G.arm[0][1]+2]])];
    const te=A(sh,el),qa=cutAt(G.S,G.E,[G.E[0]-9,G.E[1]+14],W*.26,W*.085),upA=[...G.arm.filter(p=>p[1]<G.E[1]-1).filter(p=>p[0]<G.S[0]),qa[0],qa[1],...G.arm.filter(p=>p[1]<G.E[1]+1&&p[0]>=G.S[0])],loA=[dn(qa[0],-1),dn(qa[1],-1),...inner.filter(p=>p[1]>G.E[1]+2),G.arm[4],G.arm[3]];
    const farA=[[G.X-1.2,33],[104,36],[104,56],[G.X+10,51],[G.X-1.2,45]],sf=[(G.X-5)*W/100,H*.25];
    /* 腳在一個循環裡的位置：60% 踩地往後、40% 抬起往前 */
    const foot=p=>{const st=.6;if(p<st){const u=p/st;return[DD*(.5-u),0,(u<.14?.24*(1-u/.14):0)+(u>.58?-.62*((u-.58)/.42)**1.5:0)]}const u=(p-st)/(1-st);return[DD*(-.5+u*u*(3-2*u)),Math.sin(Math.PI*u)*H*.022,u<.45?-.62+.72*u/.45:.1+.14*(u-.45)/.55]};
    for(let n=0;n<N;n++){const ph=n/N,c2=Math.cos(ph*4*Math.PI),e=(1-Math.cos(ph*2*Math.PI))/2,hy=h0[1]-H*.017*(1-c2),hip=[h0[0],hy],dy=hy-h0[1];g.save();g.beginPath();g.rect(n*cw,0,cw,ch);g.clip();g.setTransform(k,0,0,k,n*cw+px*k,H*.012*k);
      const leg=(p,K0,A0,clT,clS,clF,col,pit0)=>{const[fx,up,pit]=foot(p),lift=(pit<0?Math.sin(-pit)*H*.075*(p>.6?Math.max(0,1-(p-.6)/.4*1.4):1):Math.sin(pit)*H*.012),ax=hip[0]+fx-(1-Math.cos(pit))*4,ay=gy-AH-up-lift,dx=ax-hip[0],dz=ay-hip[1],d=Math.min(L1+L2-1,Math.hypot(dx,dz)),a0=Math.atan2(dx,dz),q1=Math.acos(Math.max(-1,Math.min(1,(L1*L1+d*d-L2*L2)/(2*L1*d)))),th=a0+q1,kn=[hip[0]+Math.sin(th)*L1,hip[1]+Math.cos(th)*L1],ts=Math.atan2(ax-kn[0],ay-kn[1]),an=[kn[0]+Math.sin(ts)*L2,kn[1]+Math.cos(ts)*L2];
        cap(hip,mid(hip,kn,.55),W*.105,W*.092,col);cap(mid(hip,kn,.8),mid(kn,an,.25),W*.066,W*.062,col);part(clF,A0,an,pit-pit0);part(clS,K0,kn,ts-A(K0,A0));part(clT,h0,hip,th-A(h0,K0))};
      part(farA,sf,[sf[0],sf[1]+dy],-e*.95);                                  // 遠側手臂
      leg((ph+.5)%1,kr,ar,cl.tr,cl.sr,cl.fr,cR,-.3);leg(ph,kf,af,cl.tf,cl.sf,cl.ff,cF,.2);   // 後腿、前腿
      g.fillStyle=cJ;poly([[G.S[0]+1,G.arm[0][1]+1],[G.S[0]-3.5,28],[G.S[0]-3.5,36],[G.S[0]-5,43],[G.S[0]-2,44],[G.S[0]+7,32],[G.S[0]+7,G.arm[0][1]+2]].map(p=>[p[0],p[1]+dy*100/H]));g.fill();
      part(body,h0,hip,0);                                                    // 頭與身體
      const a1=e*.86,ex=[sh[0]+Math.sin(te+a1)*D(sh,el),sh[1]+dy+Math.cos(te+a1)*D(sh,el)];cap(ex,ex,W*.045,W*.045,cJ);part(loA,el,ex,a1+e*.22);part(upA,sh,[sh[0],sh[1]+dy],a1); // 近側手臂
      g.restore()}
    const url=URL.createObjectURL(await new Promise(r=>c.toBlob(r,'image/webp',.92)));return{url,cw:cw/k,ch:ch/k,ax:q.ax+px,ay:q.ay+H*.012,N}}};

/* ---------- 場景 ---------- */
const VoScene={el:null,actors:{},period:null,timer:null,sx:null,
  reduced:()=>matchMedia('(prefers-reduced-motion:reduce)').matches,
  motion(){return(Prefs.get('_prefs')||{}).voMotion!==false&&!this.reduced()},
  pc:(v,t)=>(v/t*100).toFixed(3)+'%',
  build(){const S0=VO_SCENE,e=document.createElement('div');e.className='vs';
    e.innerHTML=`<div class="hl-light"><img class="vs-bg" alt="花蓮業務中心虛擬辦公室全景" width="${S0.w}" height="${S0.h}" decoding="async"></div>`+
      S0.occ.map(o=>`<div class="vs-occ" data-id="${o.id}" style="z-index:${o.b};left:${this.pc(o.x,S0.w)};top:${this.pc(o.y,S0.h)};width:${this.pc(o.w,S0.w)};height:${this.pc(o.h,S0.h)};background-size:${this.pc(S0.w,o.w)} ${this.pc(S0.h,o.h)};background-position:${this.pc(o.x,S0.w-o.w)} ${this.pc(o.y,S0.h-o.h)};-webkit-mask-image:url(${S0.dir}masks/${o.id}.webp);mask-image:url(${S0.dir}masks/${o.id}.webp)"></div>`).join('');
    this.el=e},
  /* 每次 render() 後把同一個場景節點放回去，人物位置與動畫不會重來 */
  mount(){const slot=$('#voScene');if(!slot)return;if(!this.el)this.build();slot.replaceWith(this.el);this.wait();
    this.setPeriod(VO_EXT.tod());Fest.scene(this.el);Wx.scene(this.el,this.src);
    const sc=$('.vo-scroll');if(sc){sc.scrollLeft=this.sx==null?(sc.scrollWidth-sc.clientWidth)/2:this.sx;sc.onscroll=()=>{this.sx=sc.scrollLeft}}
    Poses.loadAll().then(()=>this.syncActors());this.syncActors();
    if(!this.timer)this.timer=setInterval(()=>this.tick(),4500)},
  /* 第一次進來：全景圖還沒好之前顯示「載入中」，名牌先藏起來也不能點，圖好了一起出現 */
  wait(){const s=this.el&&this.el.parentNode;if(s&&s.classList)s.classList.toggle('vo-wait',!this.ready)},
  setPeriod(p){if(!this.el||p===this.period)return;const first=!this.period;this.period=p;this.el.dataset.period=p;
    const url=`${VO_SCENE.dir}overview-${p}.webp`,im=new Image();
    const apply=(u,native)=>{if(this.period!==p)return;const L=this.el.querySelector('.hl-light'),old=L.querySelector('.vs-bg');
      const nu=old.cloneNode();nu.src=u;if(!this.ready)(nu.decode?nu.decode():Promise.resolve()).catch(()=>{}).then(()=>{this.ready=true;this.wait()});
      if(first||this.reduced())old.replaceWith(nu);else{nu.classList.add('vs-in');old.after(nu);nu.addEventListener('animationend',()=>{L.querySelectorAll('.vs-bg').forEach(x=>{if(x!==nu&&x.compareDocumentPosition(nu)&4)x.remove()});nu.classList.remove('vs-in')},{once:true})}
      // 時段圖載不到時，改用單一主圖加光色（幾何完全固定，光色為近似）
      if(native)delete L.dataset.period;else L.dataset.period=p;
      this.el.querySelectorAll('.vs-occ').forEach(o=>{o.style.backgroundImage=`url(${u})`;o.classList.toggle('vs-dim',!native&&p==='night')});this.src=u;Wx.scene(this.el,u)};
    im.onload=()=>apply(url,true);im.onerror=()=>{console.warn('時段圖載入失敗，改用主圖',p);apply(VO_SCENE.dir+'overview.webp',false)};im.src=url},

  /* ---------- 人物 ---------- */
  resetActors(){for(const s in this.actors){this.stop(this.actors[s]);this.actors[s].el.remove()}this.actors={};if(this.el&&this.el.isConnected)this.syncActors()},
  syncActors(){if(!this.el)return;for(const slot in Poses.data){if(this.actors[slot])continue;
      const b=document.createElement('button');b.type='button';b.className='vs-actor';b.tabIndex=-1;b.setAttribute('aria-hidden','true');b.dataset.slot=slot;b.innerHTML='<i></i><span><img alt="" draggable="false"><u></u></span>';
      const r=VO_ROOMS.find(x=>voPid(x)===slot);b.onclick=()=>voShow(r.id);
      const a=this.actors[slot]={slot,el:b,at:null,last:0};this.el.append(b);const[x,y,p,k]=VO_SCENE.home[slot][0];a.at='h0';this.place(a,x,y,p,k)}
    this.el.classList.toggle('vs-still',!this.motion());if(!this.motion())this.settle()},
  /* 腳底定位：腳點固定在 (x, y)，圖片依自己的腳點座標反推位置 */
  place(a,x,y,pose,k=1,flip=false){const q=Poses.data[a.slot][pose],S0=VO_SCENE,H=S0.w*S0.standH*S0.scale(y)*k*(pose==='sit'?S0.sitR:1),s=H/q.bh;
    Object.assign(a,{x,y,pose,k});const e=a.el,im=e.querySelector('img');e.dataset.pose=pose;
    e.style.left=this.pc(x,S0.w);e.style.top=this.pc(y,S0.h);e.style.width=this.pc(q.w*s,S0.w);e.style.zIndex=Math.round(y);
    const ga=pose==='walk'&&q.gait;e.classList.toggle('vs-ga',!!ga);if(ga){const G=e.querySelector('u'),m=G.style,dur=(VoGait.S*H/S0.speed).toFixed(2);m.width=(ga.cw/q.w*100)+'%';m.aspectRatio=ga.cw+'/'+ga.ch;m.left=((q.ax-ga.ax)/q.w*100)+'%';m.top=((q.ay-ga.ay)/q.h*100)+'%';m.backgroundImage=`url(${ga.url})`;m.backgroundSize=(ga.N*100)+'% 100%';m.animationDuration=dur+'s';m.animationTimingFunction=`steps(${ga.N},jump-none)`}
    if(im.src!==q.url)im.src=q.url;im.width=Math.round(q.w);im.height=Math.round(q.h);
    e.style.transform=`translate(${(-q.ax/q.w*100).toFixed(2)}%,${(-q.ay/q.h*100).toFixed(2)}%)`;
    e.style.setProperty('--ox',(q.ax/q.w*100).toFixed(2)+'%');e.style.setProperty('--oy',(q.ay/q.h*100).toFixed(2)+'%');e.style.setProperty('--flip',flip?-1:1)},
  stop(a){(a.timers||[]).forEach(clearTimeout);a.timers=[];if(a.anim){a.anim.cancel();a.anim=null}a.busy=false;a.el.classList.remove('vs-out')},
  later(a,f,ms){(a.timers=a.timers||[]).push(setTimeout(f,ms))},
  settle(){for(const s in this.actors){const a=this.actors[s];if(a.at==='h0'&&!a.busy)continue;this.stop(a);const[x,y,p,k]=VO_SCENE.home[s][0];a.at='h0';this.place(a,x,y,p,k)}},
  /* 換位置：淡出 → 定位 → 淡入（房間之間隔著牆，不直接穿牆走過去） */
  moveTo(a,at,x,y,pose,k){a.busy=true;a.at=at;a.last=Date.now();a.el.classList.add('vs-out');this.later(a,()=>{this.place(a,x,y,pose,k);a.el.classList.remove('vs-out');a.busy=false},420)},
  stroll(a,w,wi,rev){const S0=VO_SCENE,x0=rev?w.x1:w.x0,x1=rev?w.x0:w.x1;a.busy=true;a.at='w'+wi;a.last=Date.now();a.el.classList.add('vs-out');
    this.later(a,()=>{this.place(a,x0,w.y,'walk',1,rev);a.el.classList.remove('vs-out');const ms=Math.abs(x1-x0)/S0.speed*1000;
      a.anim=a.el.animate([{left:this.pc(x0,S0.w)},{left:this.pc(x1,S0.w)}],{duration:ms,easing:'linear',fill:'forwards'});
      this.later(a,()=>a.el.classList.add('vs-out'),ms-420);
      this.later(a,()=>{a.anim.cancel();a.anim=null;a.busy=false;this.goHome(a)},ms)},420)},
  goHome(a){const L=VO_SCENE.home[a.slot];let i=Math.floor(Math.random()*L.length);if(a.at==='h'+i)i=(i+1)%L.length;const[x,y,p,k]=L[i];this.moveTo(a,'h'+i,x,y,p,k)},
  /* 情境排程：一次只動一個人；離開自己房間的最多兩人，走動的最多一人 */
  tick(){if(!this.el||!this.el.isConnected)return;const c=$('#voClock');if(c)c.textContent=voNow();
    const p=VO_EXT.tod();if(p!==this.period){this.setPeriod(p);const t=$('#voTodTag');if(t)t.textContent=VO_TOD[p]}
    if(document.hidden||$('#mask')||!this.motion())return;
    const L=Object.values(this.actors).filter(a=>!a.busy);if(!L.length)return;
    const a=L.sort((m,n)=>m.last-n.last)[Math.floor(Math.random()*Math.min(3,L.length))];
    if(a.at[0]==='p'){if(Date.now()-a.last>14000)this.goHome(a);return}
    const all=Object.values(this.actors),out=all.filter(b=>b.at[0]!=='h').length,walking=all.some(b=>b.at[0]==='w'),r=Math.random();
    if(!walking&&r<.34){const i=Math.random()<.65?0:1;this.stroll(a,VO_SCENE.walk[i],i,Math.random()<.5)}
    else if(out<2&&r<.62){const used=all.map(b=>b.at),free=VO_SCENE.pub.map((s,i)=>i).filter(i=>!used.includes('p'+i));const i=free[Math.floor(Math.random()*free.length)],s=VO_SCENE.pub[i];this.moveTo(a,'p'+i,s.x,s.y,s.pose)}
    else this.goHome(a)},
};
/* 房間室內圖上的人物（腳點與高度為室內圖的比例） */
const VO_INSIDE={self:{x:.5,y:.965,h:.62,pose:'stand'},athena:{x:.25,y:.965,h:.64,pose:'stand'},edu:{x:.5,y:.93,h:.6,pose:'meeting'},org:{x:.5,y:.965,h:.6,pose:'talk'},biz:{x:.17,y:.965,h:.64,pose:'stand'},info:{x:.83,y:.95,h:.62,pose:'stand'},fin:{x:.52,y:.97,h:.62,pose:'read'}};
function voInside(slot){const q=slot&&Poses.data[slot]&&Poses.data[slot][VO_INSIDE[slot].pose];if(!q)return'';const c=VO_INSIDE[slot],s=c.h/q.bh; // s：每個人物像素佔室內圖高度的比例
  return`<span class="vo-in" style="left:${((c.x-q.ax*s*VO_SCENE.h/VO_SCENE.w)*100).toFixed(2)}%;top:${((c.y-q.ay*s)*100).toFixed(2)}%;height:${(q.h*s*100).toFixed(2)}%"><img src="${q.url}" alt="">${Fest.hi(slot,q)}</span>`}
