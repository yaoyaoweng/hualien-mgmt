/* ========== 3D 虛擬辦公室：畫面、操作、人物行程 ==========
   資料與權限一律用 office.js 的 voWork()／voSummary()／voOpen()，這裡不另外讀寫資料。
   名牌上的狀態與房間螢幕＝系統真實紀錄；走動和對話＝情境動畫（依有沒有待辦決定坐著工作或走動，對話內容在 talk.js）。 */
import * as T from './three.office.min.js';
import {buildWorld,NAV,ROOM,BOUND,SEATS} from './world.js';
import {makeLights} from './light.js';
import {makePerson} from './people.js';
import {Talk} from './talk.js';
import {makeDecor} from './decor.js';
const PI=Math.PI,{clamp,lerp}=T.MathUtils,rand=(a,b)=>a+Math.random()*(b-a),pick=L=>L[Math.floor(Math.random()*L.length)];
const lite=()=>matchMedia('(max-width:820px),(pointer:coarse)').matches;

/* 站位：[x, z, 面向, 姿勢, 動作, 墊高（高腳椅才有）]；desk 是自己的座位，room 是自己房間內的其他位置 */
const arc=(cx,cz,r,a)=>[cx+Math.sin(a)*r,cz+Math.cos(a)*r,a+PI];
const SPOT={
  athena:{desk:[4.1,-9.22,0,'sit','type'],room:[[2,-9.5,.5,'stand','read'],[2.72,-6.62,2.5,'sit','read'],[6.4,-7.5,.4,'stand','phone']]},
  edu:{desk:[-8.12,-3.75,-PI/2,'sit','type'],room:[[-9.9,-3.3,.1,'stand','present'],[-8.5,-.9,-1.2,'stand','read']]},
  org:{desk:[13.6,-2.6,PI/2,'sit','type'],room:[[...arc(11.6,-3,1.7,PI),'sit','talk'],[9.2,-1.75,.3,'stand','phone'],[...arc(11.6,-3,1.7,2.6),'sit','read']]},
  biz:{desk:[13.6,1.3,PI/2,'sit','type'],room:[[10.9,.12,.25,'stand','present'],[9.3,.2,PI,'stand','read'],[9,2.2,.5,'stand','phone']]},
  info:{desk:[-11.4,2.84,PI,'sit','type'],room:[[-12.58,5.3,1.4,'sit','read'],[-13.7,4.5,-.6,'stand','read']]},
  fin:{desk:[13.6,5.1,PI/2,'sit','type'],room:[[10.2,4,PI*.8,'stand','read'],[10.35,6,PI,'sit','read'],[12.9,4,-.5,'stand','phone']]},
};
const SHARED=[[5.6,2.6,-1.1,'stand','stretch'],[-1.2,-1.5,.9,'stand','stretch'],[4.4,-1.2,.6,'stand','cup'],[5.6,-1.05,-.6,'stand','cup'],[6.06,-2.15,PI,'sit','cup',.18],[...arc(1.5,1.9,1.95,2.62),'sit','cup'],[...arc(1.5,1.9,1.95,3.66),'sit','talk'],[-.43,3.18,2.1,'sit','read'],[3.38,3.18,-2.1,'sit','cup'],[8.5,9,PI,'stand','idle'],[-1.4,10.3,1.2,'stand','talk'],[-.2,10.3,-1.2,'stand','cup'],
  ...[0,1,2,3,4].map(i=>[...arc(-4.8,.9,1.12,.95+i*1.257),'sit',i%2?'talk':'read']),[-6.3,-3,.4,'stand','cup'],[-3,5.4,.2,'stand','read']];
const MINE=[-4.1,-9.2,0,'sit','type'],BREW=[4.85,-2.38,PI]; // 自己的座位；煮咖啡時站的地方
const COLOR={over:'#B0475A',back:'#B07A3B',review:'#B07A3B',busy:'#C99A3E',routine:'#6E9A5E',none:'#9AA59A'};

let X=null; // 只建立一次，切換頁面再回來不用重載
export function mount(slot){if(!X)X=create();slot.replaceWith(X.el);X.resume();return X}

function create(){
  const LT=lite(),el=document.createElement('div');el.className='v3';el.innerHTML='<canvas class="v3-c" tabindex="0" aria-label="3D 虛擬辦公室，可拖曳旋轉、縮放，點房間進入"></canvas><div class="v3-l"></div><div class="v3-ui"><div class="v3-btns"><button data-a="look" title="換自己角色的造型" hidden>換造型</button><button data-a="walk" title="用自己的角色走進辦公室">走進去</button><button data-a="in" aria-label="放大">＋</button><button data-a="out" aria-label="縮小">−</button><button data-a="home">全景</button></div><div class="v3-acts" role="group" aria-label="自己的角色"></div><div class="v3-hint"></div><div class="v3-card" hidden></div></div>';
  const cv=el.querySelector('canvas'),lay=el.querySelector('.v3-l'),card=el.querySelector('.v3-card'),hint=el.querySelector('.v3-hint'),acts=el.querySelector('.v3-acts');
  const R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});let dpr=Math.min(devicePixelRatio||1,LT?1.75:2);R.setPixelRatio(dpr);R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.toneMapping=T.NeutralToneMapping;
  const scene=new T.Scene(),W=buildWorld(scene,{lite:LT}),light=makeLights(scene,R,W,{lite:LT}),deco=makeDecor(scene,W,{lite:LT});
  const cam=new T.PerspectiveCamera(32,16/9,.5,700),ctl=new T.OrbitControls(cam,cv);ctl.enableDamping=true;ctl.dampingFactor=.09;ctl.minDistance=4;ctl.minPolarAngle=.2;ctl.maxPolarAngle=1.38;ctl.screenSpacePanning=false;ctl.rotateSpeed=.6;ctl.zoomSpeed=.8;ctl.enableZoom=false;ctl.touches={ONE:1,TWO:3};
  let w=1,h=1,dirty=true,fly=null,walk=false,focus=null,here=null,trail=null,alive=false,last=0,clock=0;
  const home=()=>{const a=w/h,f=Math.tan(cam.fov*PI/360),d=Math.max((a>1.2?34:26)/(2*f*a),(a>1.2?17:15)/f*.62);return{t:new T.Vector3(0,0,a>1.2?.5:.8),d,p:a>1.2?.84:.74,a:0}};
  const posOf=v=>new T.Vector3(v.t.x+v.d*Math.sin(v.p)*Math.sin(v.a),v.t.y+v.d*Math.cos(v.p),v.t.z+v.d*Math.sin(v.p)*Math.cos(v.a));
  const goView=(v,ms=1100)=>{trail=null;const q=posOf(v);if(!ms){cam.position.copy(q);ctl.target.copy(v.t);ctl.update();fly=null;dirty=true;return}fly={p0:cam.position.clone(),t0:ctl.target.clone(),p1:q,t1:v.t,k:0,ms};ctl.enabled=false};
  /* 詳情卡佔掉一塊畫面時，把主角移到剩下的畫面中間：電腦往右、手機往上 */
  let ox=0,oy=0;const shift=dt=>{let x=0,y=0;if(!card.hidden){const a=card.offsetWidth,b=card.offsetHeight;if(a<w*.62){x=-(a+14)/2;y=-14}else y=Math.max(0,(b-42)/2)}else if(!walk&&!here&&h<470)y=-36; // 小螢幕看全景時往下一點，最後面那排不要被按鈕蓋住
    if(x===ox&&y===oy)return;const k=1-Math.exp(-6*dt);ox+=(x-ox)*k;oy+=(y-oy)*k;if(Math.abs(x-ox)+Math.abs(y-oy)<.4){ox=x;oy=y}look()};
  const look=()=>{if(ox||oy)cam.setViewOffset(w,h,ox,oy,w,h);else cam.clearViewOffset();dirty=true};
  const size=()=>{const r=el.getBoundingClientRect();if(!r.width)return;const nw=Math.round(r.width),nh=Math.round(r.height);if(nw===w&&nh===h)return;const first=w===1;w=nw;h=nh;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w/h>1.2?32:38;look();W.halo.uniforms.h.value=h*dpr/(2*Math.tan(cam.fov*PI/360));ctl.maxDistance=home().d*1.3;if(first)goView(home(),0);dirty=true};
  new ResizeObserver(size).observe(el);

  /* ---------- 人物 ---------- */
  const slots=['athena','edu','org','biz','info','fin'],P={},all=[];
  for(const s of[...slots,'me']){const p=P[s]=makePerson(s,{lite:LT});all.push(p);scene.add(p.root);p.work={kind:'none',list:[]}}
  const ring=new T.Mesh(new T.RingGeometry(.36,.44,40),new T.MeshBasicMaterial({color:'#d9a94e',transparent:true,opacity:.9,depthWrite:false}));ring.rotation.x=-PI/2;ring.position.y=.03;scene.add(ring);
  const mark=new T.Mesh(new T.RingGeometry(.16,.24,32),new T.MeshBasicMaterial({color:'#fff3d6',transparent:true,opacity:0,depthWrite:false}));mark.rotation.x=-PI/2;scene.add(mark);
  const sitDown=(p,s)=>{p.yawT=s[2];p.act=s[4];if(s[3]==='sit'){p.up=s[5]||0;p.slide={x:s[0],z:s[1],k:0,x0:p.x,z0:p.z};p.sitT=1}else p.sitT=0};
  const place=(p,s)=>{p.path=null;p.slide=null;p.speed=0;p.set(s[0],s[1],s[2]);p.act=s[4];p.up=s[5]||0;p.sitT=p.sit=s[3]==='sit'?1:0;p.spot=s};
  const goSpot=(p,s,carry)=>{ // 起身 → 走到座位旁 → 坐下
    const a=NAV.nearest(s[0],s[1]),bx=NAV.x0+(a[0]+.5)*NAV.s,bz=NAV.z0+(a[1]+.5)*NAV.s,b=s[3]==='sit'?[bx,bz]:[s[0],s[1]];p.spot=s;p.act=carry?'read':'idle';
    const start=()=>{const L=NAV.path(p.x,p.z,b[0],b[1]);if(!L){place(p,s);return}p.go(L,()=>sitDown(p,s))};
    if(p.sit>.4||p.sitT){p.sitT=0;const f=NAV.nearest(p.x,p.z);p.slide={x:NAV.x0+(f[0]+.5)*NAV.s,z:NAV.z0+(f[1]+.5)*NAV.s,k:0,x0:p.x,z0:p.z,then:start}}else start()};
  const busyKind=k=>k==='over'||k==='back'||k==='busy';
  const same=(a,b,d=.5)=>!!a&&!!b&&Math.hypot(a[0]-b[0],a[1]-b[1])<d,taken=s=>all.some(p=>p.spot===s)||same(me.spot,s);
  const deskOf=s=>SPOT[s].desk;
  const next=p=>{if(p.back){p.back=false;p.until=clock+rand(16,34);if(!taken(deskOf(p.slot)))return goSpot(p,deskOf(p.slot))} // 找同事講完話就回座位
    const k=p.work.kind,S0=SPOT[p.slot],r=Math.random(),atDesk=p.spot===S0.desk;
    if(k==='review'&&p.slot!=='athena'&&atDesk&&r<.45){p.until=clock+rand(12,18);const s=[5.6,-6,PI+.3,'stand','read'];if(!all.some(q=>q!==p&&Math.hypot(q.x-5.6,q.z+6)<1.2))return goSpot(p,s,true)} // 拿文件去秘書長辦公室等核可
    if(busyKind(k)||k==='review'){if(!atDesk){p.until=clock+rand(40,75);return goSpot(p,S0.desk,p.act==='read')}p.until=clock+rand(12,20);const L=S0.room.filter(s=>!taken(s));return L.length&&r<.6&&goSpot(p,pick(L),true)}
    if(!atDesk&&r<.5&&!taken(S0.desk)){p.until=clock+rand(24,44);return goSpot(p,S0.desk)}
    const L=(r>.72?S0.room:SHARED).filter(s=>!taken(s)&&s!==p.spot);if(L.length){p.until=clock+rand(14,26);goSpot(p,pick(L))}};
  const start=()=>{const free=slots.filter(s=>!busyKind(P[s].work.kind)&&P[s].work.kind!=='review');slots.forEach((s,i)=>{const p=P[s];place(p,SPOT[s].desk);p.until=rand(6,40)});
    if(motion())free.slice().sort(()=>Math.random()-.5).slice(0,Math.max(0,free.length-2)).forEach((s,i)=>{if(i===0){P[s].until=.6;return}const L=(i%2?SHARED:SPOT[s].room).filter(q=>!taken(q));place(P[s],pick(L));P[s].until=rand(8,24)});
    place(P.me,MINE)};
  const motion=()=>VoScene.motion();
  const direct=dt=>{let walking=slots.filter(s=>P[s].path||P[s].slide).length;for(const s of slots){const p=P[s];if(p.path||p.slide||p.chat||p.say)continue;if(clock>p.until){if(walking>=3){p.until=clock+rand(2,5);continue}next(p);if(p.path||p.slide)walking++}}
    for(const s of slots){const p=P[s];p.lookAt=null;if(p.path)continue;if(p.chat){if(p.chat.i>=0)p.lookAt=p.chat.a===p?p.chat.b:p.chat.a;continue}let best=2.3;for(const q of all){if(q===p||(p.act==='type'&&q!==P.me))continue;const d=Math.hypot(q.x-p.x,q.z-p.z);if(d<best&&(q===P.me||p.act==='talk'||p.act==='cup')){best=d;p.lookAt=q}}
      const near=p.lookAt===P.me&&(walk||P.me.path);if(near&&!p.greet){p.greet=clock+2.4;speak(p,Talk.hello(coffee?'cafe':X?X.tod:'day'));if(p.act!=='type'){p.keep=p.act;p.act='wave'}}if(p.greet&&clock>p.greet&&p.act==='wave')p.act=p.keep;if(p.greet&&!near&&clock>p.greet+6)p.greet=0}};
  /* ---------- 日常對話：同一時間只有一組，一次只有一個人開口 ---------- */
  let coffee=false,brewAt=0; // 自己手上有沒有咖啡；什麼時候開始煮
  let chat=null,chatAt=rand(3,5),soloAt=rand(9,14);
  const speak=(p,t)=>{const L=slots.map(k=>P[k]).filter(q=>q.say&&q!==p);if(L.length>=3){if(!p.chat)return;hush(L.filter(q=>!q.chat).sort((a,b)=>a.sayT-b.sayT)[0]||L[0])}p.say=t;p.sayT=clock+1.5+t.length*.15;bubble(p.slot)},hush=p=>{if(p.say){p.say='';bubble(p.slot)}};
  const roomOf=(x,z)=>Object.keys(ROOM).find(k=>{const q=ROOM[k].r;return x>q[0]&&x<q[2]&&z>q[1]&&z<q[3]});
  /* 同事座位旁邊、看得到對方臉的空位 */
  const beside=h=>{let best=null,bs=9;const rm=roomOf(h.x,h.z);for(let i=0;i<24;i++)for(const r of[1.3,1.55,1.8]){const a=i*PI/12,x=h.x+Math.sin(a)*r,z=h.z+Math.cos(a)*r;if(!NAV.free(x,z)||roomOf(x,z)!==rm||all.some(q=>q!==h&&Math.hypot(q.x-x,q.z-z)<.8))continue;const d=h.sitT?Math.abs(Math.atan2(Math.sin(a-h.yaw),Math.cos(a-h.yaw))):.5;if(d>1.45)continue;const k=Math.max(0,d-.7)*2+Math.max(0,.5-d)+(r-1.3);if(k<bs){bs=k;best=[x,z,a+PI,'stand','idle']}}return best};
  const endChat=()=>{const c=chat;chat=null;chatAt=clock+rand(2,6);if(!c)return;for(const p of[c.a,c.b]){p.chat=null;hush(p);if(c.i>=0)p.act=p.keep2;p.until=Math.max(p.until,clock+3)}if(c.visit){c.a.back=true;c.a.act='idle';c.a.until=clock+rand(.8,2);c.a.went=clock+rand(35,70)}};
  const plan=()=>{const L=slots.map(s=>P[s]).filter(p=>!p.path&&!p.slide&&!p.greet&&!p.back&&!p.say),duo=[];
    for(const a of L)for(const b of L)if(a!==b&&a.act!=='type'&&b.act!=='type'&&a.act!=='phone'&&b.act!=='phone'&&Math.hypot(a.x-b.x,a.z-b.z)<2.5&&roomOf(a.x,a.z)===roomOf(b.x,b.z))duo.push([a,b]);
    if(duo.length&&Math.random()<.75){const[a,b]=pick(duo);return{a,b,lines:Talk.casual(X.tod),i:-1}}
    if(slots.filter(s=>P[s].path||P[s].slide).length>2)return null;
    const seat=L.filter(p=>p.spot===deskOf(p.slot)?p.sit>.9:p.act==='cup'||p.act==='talk'||p.act==='idle'||p.act==='stretch');if(!seat.length)return null; // 在座位上的談工作，在休憩區的就閒聊
    const zoom=cam.position.distanceTo(ctl.target)<16,far=p=>Math.hypot(p.x-ctl.target.x,p.z-ctl.target.z);
    const b=zoom&&Math.random()<.7?seat.slice().sort((p,q)=>far(p)-far(q))[0]:pick(seat),C=L.filter(p=>p!==b&&clock>(p.went||0));if(!C.length)return null;
    const wait=C.filter(p=>p.work.kind==='review'),near=C.slice().sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z)).slice(0,3),a=b.slot==='athena'&&wait.length?pick(wait):pick(near),s=beside(b);if(!s||!NAV.path(a.x,a.z,s[0],s[1]))return null;
    const rest=b.spot!==deskOf(b.slot);if(rest)s[4]=b.act==='stretch'?'stretch':'cup';goSpot(a,s,!rest&&Math.random()<.5);return{a,b,visit:true,rest,lines:rest?Talk.casual(b.act==='stretch'?'stretch':X.tod):Talk.work(a.slot,b.slot,a.work.kind,b.work.kind),i:-1,limit:clock+45}};
  const talk=()=>{for(const s of slots)if(P[s].say&&clock>P[s].sayT)hush(P[s]);
    if(!chat){if(clock>chatAt){chat=plan();if(chat)chat.a.chat=chat.b.chat=chat;else chatAt=clock+rand(1.5,3)}}
    else{const c=chat;if(c.i<0){if(c.a.path||c.a.slide){if(clock>c.limit)endChat();return}for(const s of slots)hush(P[s]);for(const p of[c.a,c.b]){p.keep2=p.act;const o=p===c.a?c.b:c.a;if(!p.sitT)p.yawT=Math.atan2(o.x-p.x,o.z-p.z)}c.t=clock+.6;c.i=0} // 站著的人轉身面對對方
      else if(clock>c.t){if(c.i>=c.lines.length)return endChat();const me2=c.i%2?c.b:c.a,o=c.i%2?c.a:c.b;speak(me2,c.lines[c.i++]);c.t=me2.sayT+.35;
        for(const p of[me2,o])p.act=p.keep2==='cup'?'cup':p===me2?'talk':p.keep2==='read'?'read':'idle'}}
    if(clock>soloAt){soloAt=clock+rand(8,15);if((!chat||chat.i<0)&&!slots.some(s=>P[s].say)){const L=slots.map(s=>P[s]).filter(p=>!p.chat&&!p.path&&!p.slide&&!p.greet&&(p.act==='type'||p.act==='phone'));if(L.length){const p=pick(L);speak(p,Talk.solo(p.slot,p.act))}}}};
  const settle=()=>{endChat();for(const s of slots){hush(P[s]);P[s].back=false}for(const s of slots)if(P[s].spot!==SPOT[s].desk||P[s].path||P[s].slide)place(P[s],SPOT[s].desk);for(const p of all)p.pose(.6)};
  const slides=dt=>{for(const p of all){const s=p.slide;if(!s)continue;s.k=Math.min(1,s.k+dt/.7);const e=s.k*s.k*(3-2*s.k);p.x=lerp(s.x0,s.x,e);p.z=lerp(s.z0,s.z,e);if(s.k>=1){p.slide=null;s.then&&s.then()}}};

  /* ---------- 標籤 ---------- */
  const tag=(cls,html,on)=>{const b=document.createElement('button');b.type='button';b.className=cls;b.innerHTML=html;b.onclick=on;lay.append(b);return b};
  const rl={},pl={};for(const r of VO_ROOMS)rl[r.id]=tag('v3-r','',()=>openRoom(r.id));const cafeL=tag('v3-r v3-cf','喝咖啡',()=>goCafe());for(const s of slots)pl[s]=tag('v3-p','',()=>openPerson(s));
  /* 開口時名牌暫時換成對話泡泡，說完換回名字與狀態 */
  const bubble=s=>{const e=pl[s],t=P[s].say||'';e.classList.toggle('say',!!t);let q=e.querySelector('q');if(t){if(!q){q=document.createElement('q');e.append(q)}q.textContent=t}else if(q)q.remove();e._m='';dirty=true};
  /* 名牌排版：先算每個名牌原本的位置，再依「人物 → 對話泡泡 → 房間」的順序找空位。
     按鈕、詳情卡和已經放好的名牌都要避開；真的沒位子就先收起來，全景的人物名牌和正在看的人一定會顯示。 */
  const v=new T.Vector3(),tagAt=(e,x,y,z,show,side=1.04)=>{v.set(x,y,z).project(cam);const on=show&&v.z<1&&Math.abs(v.x)<side&&Math.abs(v.y)<1.04;if(!on){if(e._on!==false){e._on=false;e.style.display='none'}return false}
    e._ax=(v.x+1)*w/2;e._ay=(1-v.y)*h/2;e._z=v.z;if(!e._on){e._on=true;e._ox=null;e.style.display=''}return true};
  const moves=(X,Y,k)=>X.flatMap(x=>Y.map(y=>[x,y,Math.abs(x)*k+Math.abs(y)])).sort((a,b)=>a[2]-b[2]); // [左右移幾個自己的寬度, 上下移幾像素, 移動的代價]
  const MP=[...moves([0,.2,-.2,.4,-.4],[0,-7,-14,-21,-28,-35,-42,-56,-70,-84,-98,-112],46),...moves([.6,-.6,.8,-.8,1,-1,1.25,-1.25],[0,-14,-28,-42,-56],46),
      ...moves([0,.3,-.3,.6,-.6,.9,-.9,1.2,-1.2],[14,24,34,46,58,72],46).map(m=>[m[0],m[1],m[2]+30])].sort((a,b)=>a[2]-b[2]), // 往上、往旁邊；上面被按鈕擋住時才往下
    MR=moves([0,.2,-.2,.4,-.4,.6,-.6,.8,-.8],[0,8,-8,16,-16,24,-24,34,-34,46,-46],52);
  const boxOf=e=>e&&e.offsetWidth?[e.offsetLeft-6,e.offsetTop-6,e.offsetLeft+e.offsetWidth+6,e.offsetTop+e.offsetHeight+6]:null,over=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  const btns=el.querySelector('.v3-btns');let mode='';
  const labels=snap=>{const D=cam.position.distanceTo(ctl.target),near=D<16,far=D>home().d*.8;const md=(near?'n':'')+(far?'f':'')+w;if(md!==mode){mode=md;lay.classList.toggle('near',near);lay.classList.toggle('far',far)}
    const cb=card.hidden?null:boxOf(card),used=[boxOf(btns),boxOf(acts),cb].filter(Boolean),ui=used.length,todo=[];
    for(const s of slots){const p=P[s],e=pl[s];if(!tagAt(e,p.x,lerp(p.H+.2,p.H-.3,p.sit),p.z,true,far?1.35:1.04))continue;if(cb&&e._ax>cb[0]&&e._ax<cb[2]&&e._ay>cb[1]&&e._ay<cb[3]){e._on=false;e.style.display='none';continue} // 人被詳情卡擋住時，名牌也不要露出來
      todo.push([e,MP,trail&&trail.p===p?-1e5:p.say?1e4-e._ay:-e._ay,far||trail&&trail.p===p,true])}
    if(tagAt(cafeL,4.85,1.62,-3,cafeTag()))todo.push([cafeL,MR,2e4,false]);
    for(const r of VO_ROOMS){const L=ROOM[r.id].label;if(tagAt(rl[r.id],L[0],L[1],L[2],!walk&&(!near||here===r.id)))todo.push([rl[r.id],MR,(here===r.id?3e4:4e4)-rl[r.id]._ay,false])}
    for(const[e]of todo)if(e._m!==mode){e._w=e.offsetWidth;e._h=e.offsetHeight;e._m=mode;e._i=0}
    todo.sort((a,b)=>a[2]-b[2]);
    for(const[e,M,,keep,who]of todo){const hw=e._w/2,H=e._h,at=m=>{const x=clamp(e._ax+m[0]*e._w,hw+6,w-hw-6),y=clamp(e._ay+m[1],H+6,h-6);return[x,y,[x-hw-3,y-H-3,x+hw+3,y+3]]},ok=q=>!used.some(b=>over(q[2],b));
      let i=M.findIndex(m=>ok(at(m)));if(e._i>i&&i>=0&&M[e._i][2]-M[i][2]<12&&ok(at(M[e._i])))i=e._i; // 差不多好的位置就留在原地，不要跳來跳去
      const q=at(M[Math.max(0,i)]),hid=i<0&&(!keep||used.slice(0,ui).some(b=>over(q[2],b)));e._i=Math.max(0,i);if(e._hid!==hid){e._hid=hid;e.style.visibility=hid?'hidden':''}if(hid)continue;used.push(q[2]);
      const tx=q[0]-e._ax,ty=q[1]-e._ay;if(e._ox==null||snap){e._ox=tx;e._oy=ty}else{e._ox+=(tx-e._ox)*.28;e._oy+=(ty-e._oy)*.28;if(Math.abs(tx-e._ox)+Math.abs(ty-e._oy)>.6)dirty=true}
      const x=e._ax+e._ox,y=e._ay+e._oy;e._x=x;e._y=y;e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;if(who){e.style.setProperty('--px',clamp(-e._ox,14-hw,hw-14).toFixed(1)+'px');e.style.zIndex=String(Math.round((1-e._z)*1e4))}}};
  const cut=(t,n)=>{t=String(t||'');return t.length>n?t.slice(0,n)+'…':t};

  /* ---------- 房間裡的螢幕：畫系統真實資料 ---------- */
  const F='"Noto Sans TC","Inter",sans-serif';
  const wrap=(g,t,x,y,W0,lh,max)=>{let l='',n=0;for(const ch of String(t)){if(g.measureText(l+ch).width>W0){if(n===max-1){g.fillText(l.slice(0,-1)+'…',x,y);return y+lh}g.fillText(l,x,y);y+=lh;l=ch;n++}else l+=ch}g.fillText(l,x,y);return y+lh};
  const draw=s=>{const g=s.c.getContext('2d'),W0=s.c.width,H0=s.c.height,r=VO_ROOM[s.id],m=H0*.09;g.textBaseline='top';
    if(s.part==='sign'){g.fillStyle='#d9d2c6';g.fillRect(0,0,W0,H0);g.textAlign='center';g.fillStyle='#8a6a34';g.font=`600 ${H0*.42}px ${F}`;g.fillText('花蓮業務中心',W0/2,H0*.16);g.font=`500 ${H0*.13}px "Playfair Display",serif`;g.fillText('H U A L I E N   T E A M',W0/2,H0*.68);g.textAlign='left';s.t.needsUpdate=true;return}
    const work=r.slot?P[r.slot].work:null;g.fillStyle='#131a20';g.fillRect(0,0,W0,H0);const q=g.createLinearGradient(0,0,W0,H0);q.addColorStop(0,'rgba(255,255,255,.08)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,W0,H0);g.fillStyle=r.accent;g.fillRect(0,0,W0,H0*.035);
    let title=r.name,L=[];if(s.part==='wall')L=s.id==='meeting'?(calItems(today(),today()).slice(0,4).map(i=>(i.time||'全天')+' '+i.title)):voSummary(r);
    else if(s.part==='side1'&&canSee('info')&&voLead()){title='近期貼文';L=S.info.posts.filter(p=>p.date>=today()&&p.status!=='取消').sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4).map(p=>fmtShort(p.date)+' '+(p.topic||p.kind))}
    else if(s.part==='side2'){title='本月進度';L=voSummary(r)}
    else if(work&&work.list.length){title=work.list[0].tag;L=work.list.slice(0,3).map(i=>i.text)}else L=voSummary(r).slice(0,2);
    if(s.id==='meeting'){title='今天的行程';if(!L.length)L=['今天沒有排定的行程']}if(!L.length)L=['目前沒有資料'];
    g.fillStyle='#f3e6cd';g.font=`600 ${H0*.115}px ${F}`;g.fillText(cut(title,14),m,m*1.1);g.font=`400 ${H0*.088}px ${F}`;let y=H0*.32;const lh=H0*.125;for(const t of L.slice(0,4)){if(y>H0-lh)break;g.fillStyle=r.accent;g.beginPath();g.arc(m+H0*.015,y+H0*.05,H0*.014,0,7);g.fill();g.fillStyle='#e4e9ec';y=wrap(g,t,m+H0*.055,y,W0-m*2-H0*.05,lh,2)+H0*.02}s.t.needsUpdate=true};

  /* ---------- 資料更新 ---------- */
  let sig='';
  const sync=()=>{light.set(VO_EXT.tod(),false,Wx.kind());const g=JSON.stringify([slots.map(s=>[voWork(s),pName(s),Portraits.urls[s]]),VO_ROOMS.map(r=>[voSummary(r),voBadge(r),voTitle(r)]),today()]);if(g===sig)return;const first=!sig;sig=g;
    for(const s of slots){const k=P[s].work=voWork(s),i=k.list[0];pl[s].style.setProperty('--c',SLOT[s].color);pl[s].style.setProperty('--k',i?COLOR[k.kind]:'transparent');pl[s].innerHTML=`${avatar(s,24)}<span><b>${esc(pName(s))}</b>${i?`<small><i style="background:${COLOR[k.kind]}"></i>${esc(voShort(s))}</small>`:''}</span>`;pl[s].title=i?i.tag+'：'+i.text:'';bubble(s);pl[s].setAttribute('aria-label',pName(s)+(i?'，'+i.tag+'：'+i.text:''))}
    for(const r of VO_ROOMS){const b=voBadge(r);rl[r.id].innerHTML=`<i style="background:${r.accent}"></i><span>${esc(r.id==='my-office'?voTitle(r):r.name)}<em>${esc(r.en)}</em></span>${b?`<span class="vo-bd">${b}</span>`:''}`}
    W.screens.forEach(draw);if(first){start();setLook((Prefs.get('_prefs')||{}).voMe||(Prefs.get(SELF)||{}).look3d)}if(focus)info(focus);for(const e of[...Object.values(pl),...Object.values(rl)])e._m='';dirty=true};
  document.fonts&&document.fonts.ready.then(()=>{W.screens.forEach(draw);mode='';dirty=true});

  /* ---------- 房間卡 ---------- */
  const info=id=>{const r=VO_ROOM[id];focus=here=id;const k=r.slot?P[r.slot].work:null,st=r.slot?voStatus(r.slot):null,{ok}=voActs(r);
    card.innerHTML=`<div class="v3-ch">${r.slot||(r.id==='my-office'&&Portraits.urls[SELF])?voHead(r,38):`<i style="background:${r.accent}"></i>`}<div class="grow"><b>${esc(voTitle(r))}</b><small>${r.slot?`<span>${esc(r.name)}</span>`:''}<span>${esc(r.en)}</span></small></div>${st?`<span class="vo-st ${st[0]}">${esc(st[1])}</span>`:''}<button class="v3-x" aria-label="關閉">✕</button></div>`+
      (k&&k.list.length?`<ul>${k.list.slice(0,4).map(i=>`<li><span style="color:${COLOR[i.kind]}">${esc(i.tag)}</span>${esc(i.text)}</li>`).join('')}</ul>`:`<p>${voSummary(r).map(esc).join('<br>')}</p>`)+
      `<div class="v3-ca">${ok.slice(0,3).map((a,i)=>`<button class="btn sm" data-i="${i}">${esc(a[0].replace('（3D）',''))}</button>`).join('')}<button class="btn sm pri" data-i="more">全部功能</button></div>`;
    card.hidden=false;card.querySelector('.v3-x').onclick=()=>{close();if(!walk){here=null;goView(home())}};card.querySelectorAll('.v3-ca button').forEach(b=>b.onclick=()=>{if(b.dataset.i==='more')voOpen(id);else{const[,ro,tk,tv]=ok[+b.dataset.i];voGo(ro,tk,tv)}});dirty=true};
  const close=()=>{focus=null;trail=null;card.hidden=true;dirty=true};
  const openRoom=id=>{info(id);if(walk)return;const[x,y,z,d]=ROOM[id].view;goView({t:new T.Vector3(x,y,z+(w/h<1.2?.6:0)),d:d*(w/h>1.2?1.1:1.3),p:.88,a:x*-.018})};
  const openPerson=s=>{const p=P[s],r=VO_ROOMS.find(r=>r.slot===s);info(r.id);if(!walk)goView({t:new T.Vector3(p.x,1,p.z),d:w/h>1.2?8:9.4,p:1,a:clamp(p.sit>.5?Math.sin(p.yaw)*.75:0,-.9,.9)});if(!walk)trail={p,x:p.x,z:p.z};if(motion()&&!p.chat&&!p.path&&!p.slide){speak(p,Talk.hello(X.tod));if(p.act!=='type'&&p.act!=='wave'){p.keep=p.act;p.act='wave';p.greet=clock+2.2}}};

  /* ---------- 自己的角色 ---------- */
  let me=P.me;const LK=['me','me2','me3'];const setLook=(k,keep)=>{if(!LK.includes(k)||me.look0===k)return;const n=makePerson(k,{lite:LT});n.slot='me';n.look0=k;scene.remove(me.root);me.free();scene.add(n.root);all[all.indexOf(me)]=n;n.work=me.work;n.set(me.x,me.z,me.yaw);n.sit=n.sitT=me.sitT;n.act=me.act;n.spot=me.spot;n.up=me.up;n.sip=me.sip-me.t+n.t;P.me=me=n;me.pose(.03);deco.hat(me);dirty=true;if(keep)Prefs.put('_prefs',{...(Prefs.get('_prefs')||{}),voMe:k}).catch(()=>{})};me.look0='me';
  /* 自己的角色換動作；live：關掉「人物動態」時，還要繼續畫到什麼時候 */
  let live=0;const meAct=a=>{me.act=a;live=clock+4.5;dirty=true},hold=()=>coffee?'cup':'idle',cell=(x,z)=>{const a=NAV.nearest(x,z);return[NAV.x0+(a[0]+.5)*NAV.s,NAV.z0+(a[1]+.5)*NAV.s]};
  const rise=then=>{me.sitT=0;const f=cell(me.x,me.z);me.slide={x:f[0],z:f[1],k:0,x0:me.x,z0:me.z,then}};
  const meGo=(x,z,then)=>{x=clamp(x,BOUND[0]+.4,BOUND[2]-.4);z=clamp(z,BOUND[1]+.4,BOUND[3]-.4);const run=()=>{const L=NAV.path(me.x,me.z,x,z);if(L){meAct(hold());me.keyed=false;me.go(L,then);const e=L[L.length-1];mark.position.set(e[0],.035,e[1]);mark.material.opacity=.95}};me.max=1.9;me.spot=null;brewAt=0;back();
    if(me.sit>.3||me.sitT)rise(run);else if(me.slide)me.slide.then=run;else run();bar()};

  /* ---------- 坐下、喝咖啡 ---------- */
  for(const q of SEATS){q.room=roomOf(q[0],q[1]);q.own=slots.find(k=>same(deskOf(k),q,.4));const c=cell(q[0],q[1]);q.shut=!q.own&&(roomOf(...c)!==q.room||Math.hypot(c[0]-q[0],c[1]-q[1])>1.3)} // own：幕僚自己的座位；shut：走不進去的位子（接待櫃台裡面）
  const mine=q=>same(q,MINE,.4),onIt=q=>!!me.sitT&&same(me.spot,q,.3),full=q=>all.some(p=>p!==me&&(same(p.spot,q)&&p.spot[3]==='sit'||p.sitT&&same([p.x,p.z],q)));
  let close2=false;const az=()=>Math.atan2(cam.position.x-ctl.target.x,cam.position.z-ctl.target.z),back=()=>{if(!close2)return;close2=false;if(walk)goView({t:new T.Vector3(me.x,1.25,me.z),d:7.5,p:1.02,a:az()},800)}; // 坐下時鏡頭靠近，站起來再退開
  const stand=()=>{if(!me.sitT)return;rise();me.spot=null;meAct(hold());back();bar()};
  const sitOn=(q,t)=>{if(onIt(q))return stand();if(q.own)return say(`這是 ${pName(q.own)} 的座位，換一張坐吧`);if(q.shut)return say('這張椅子走不進去，換一張坐吧');if(full(q))return say('這個位子有人坐了，換一張吧');
    if(!walk)setWalk(true,1);const c=cell(q[0],q[1]);meGo(c[0],c[1],()=>{sitDown(me,q);if(mine(q)){coffee=false;meAct('type')}else{meAct(hold());if(coffee)me.sip=me.t+1.3}
      close2=true;const away=Math.cos(q[2])<-.3;goView({t:new T.Vector3(q[0],1+(q[5]||0),q[1]),d:w/h>1.2?5.6:6.4,p:q.room==='meeting'?.72:1.08,a:away?(q[0]<0?.8:-.8):clamp(Math.sin(q[2])*.75,-.9,.9)},1200);if(w<1000)close();bar()});me.spot=q;say(t||'走過去坐下，再點一次椅子就會站起來')};
  const freeSeat=(L,x,z)=>L.filter(q=>!q.own&&!q.shut&&!full(q)&&!onIt(q)).sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z))[0];
  const goCafe=()=>{if(!walk)setWalk(true,1);coffee=false;meGo(BREW[0],BREW[1],()=>{me.yawT=BREW[2];meAct('idle');brewAt=clock;say('咖啡沖煮中…',2600);bar()});say('去咖啡吧煮一杯')};
  const cafe=()=>{const k=brewAt?clock-brewAt:-1;W.brew(k,clock);if(k<0)return;live=clock+1;dirty=true;if(k>2.3&&me.act!=='reach')meAct('reach');if(k<3.1)return;brewAt=0;W.brew(-1,clock);coffee=true;meAct('cup');
    const L=SEATS.filter(q=>q.room==='lounge'),q=freeSeat(L.filter(q=>q.h<.6),1.5,-.1)||freeSeat(L,1.5,-.1);if(q)sitOn(q,'咖啡好了，坐下慢慢喝。想坐別張，點那張椅子就好');else{say('咖啡好了，休憩區坐滿了，點其他椅子坐吧');bar()}};
  const bar=()=>{const L=!walk?[]:[...(me.sitT?[]:[['sit','坐下']]),...(coffee?[['sip','喝一口'],['done','喝完了']]:brewAt?[]:[['cafe','喝咖啡']]),...(me.sitT?[['up','站起來']]:[])].map(([k,t])=>`<button data-a="${k}">${t}</button>`).join('');if(acts._h!==L){acts._h=L;acts.innerHTML=L||''}};
  acts.onclick=e=>{const a=e.target.dataset.a;if(a==='sit'){const q=freeSeat(SEATS.filter(q=>q.room===roomOf(me.x,me.z)),me.x,me.z)||freeSeat(SEATS,me.x,me.z);q&&sitOn(q)}else if(a==='up')stand();else if(a==='cafe')goCafe();else if(a==='sip'){me.sip=me.t;meAct('cup')}else if(a==='done'){coffee=false;meAct('idle');bar()}};
  /* 可以坐的椅子上放一個小圓圈；離自己太遠、有人坐、幕僚自己的座位不放 */
  const rg=(a,b,c)=>{const g=new T.RingGeometry(a,b,26),k=new T.Color(c);g.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:g.attributes.position.count},()=>[k.r,k.g,k.b]).flat(),3));return g}; // 白圈外面加一圈金邊，淺色和深色椅子上都看得到
  const dots=new T.InstancedMesh(T.mergeGeometries([rg(.065,.105,'#fffaf0'),rg(.105,.128,'#b98427')]),new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.95,depthWrite:false}),SEATS.length);dots.frustumCulled=false;dots.renderOrder=5;scene.add(dots);let hot=null;
  const can=q=>walk?Math.hypot(q[0]-me.x,q[1]-me.z)<7:q.room===here,_m=new T.Matrix4(),_q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-PI/2),_p=new T.Vector3(),_s=new T.Vector3();
  const dot=()=>SEATS.forEach((q,i)=>{const k=can(q)&&!q.own&&!q.shut&&!full(q)&&!onIt(q)?(walk?1:1.3)*(hot===q?1.6:1):0;dots.setMatrixAt(i,_m.compose(_p.set(q[0],q.h+.03,q[1]),_q,_s.setScalar(k)));dots.instanceMatrix.needsUpdate=true});
  const cafeTag=()=>!coffee&&!brewAt&&(walk?Math.hypot(BREW[0]-me.x,BREW[1]-me.z)<8:here==='lounge');
  /* 畫面上這個點是哪一張椅子（或咖啡機） */
  const seatAt=(x,y)=>{let hit=null,bd=1e9;const f=.42*h/(2*Math.tan(cam.fov*PI/360)),chk=(q,X0,Y0,Z0)=>{v.set(X0,Y0,Z0);const d=cam.position.distanceTo(v);v.project(cam);if(v.z>1)return;const e=Math.hypot((v.x+1)*w/2-x,(1-v.y)*h/2-y);if(e<Math.max(LT?20:13,f/d)&&e<bd){bd=e;hit=q}};
    for(const q of SEATS)if(can(q)||onIt(q))chk(q,q[0],q.h+.06,q[1]);if(walk||here==='lounge')chk('cafe',4.85,1.22,-2.95);return hit};
  cv.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||e.buttons)return;const b=cv.getBoundingClientRect(),q=walk||here?seatAt(e.clientX-b.left,e.clientY-b.top):null;if(q!==hot){hot=q;cv.style.cursor=q?'pointer':'';dirty=true}});

  let zone='';const setWalk=(on,keep)=>{walk=on;close();here=null;zone=on?roomOf(me.x,me.z)||'':''; // 記住現在這一間，走到別間才開詳情卡
    const b=el.querySelector('[data-a=walk]');b.classList.toggle('on',on);b.textContent=on?'離開走動':'走進去';el.querySelector('[data-a=look]').hidden=!on;ctl.minAzimuthAngle=-Infinity;ctl.maxAzimuthAngle=Infinity;
    close2=false;if(on){if(!keep&&onIt(MINE))meGo(-4.1,-4.6);goView({t:new T.Vector3(me.x,1.25,me.z),d:7.5,p:1.02,a:0});say(LT?'點地板走過去，點椅子坐下，兩指可轉動視角':'點地板或按方向鍵走動，點椅子坐下，拖曳可轉動視角')}else goView(home());bar()};
  const keys={};cv.addEventListener('keydown',e=>{const k={ArrowUp:'u',w:'u',ArrowDown:'d',s:'d',ArrowLeft:'l',a:'l',ArrowRight:'r',d:'r'}[e.key];if(k&&walk){keys[k]=1;e.preventDefault()}});addEventListener('keyup',e=>{const k={ArrowUp:'u',w:'u',ArrowDown:'d',s:'d',ArrowLeft:'l',a:'l',ArrowRight:'r',d:'r'}[e.key];if(k)keys[k]=0});cv.addEventListener('blur',()=>{for(const k in keys)keys[k]=0});
  const drive=()=>{const x=(keys.r?1:0)-(keys.l?1:0),y=(keys.d?1:0)-(keys.u?1:0);if(!x&&!y){if(me.keyed){me.keyed=false;me.path=null}return}if(me.sitT)return stand();if(me.slide)return;if(brewAt||me.spot){brewAt=0;me.spot=null;bar()}const a=Math.atan2(cam.position.x-ctl.target.x,cam.position.z-ctl.target.z),l=Math.hypot(x,y),dx=(x*Math.cos(a)+y*Math.sin(a))/l,dz=(-x*Math.sin(a)+y*Math.cos(a))/l;
    for(const t of[0,.5,-.5,1,-1]){const qx=dx*Math.cos(t)-dz*Math.sin(t),qz=dx*Math.sin(t)+dz*Math.cos(t);if(NAV.free(me.x+qx*.3,me.z+qz*.3)&&NAV.free(me.x+qx*.55,me.z+qz*.55)){me.max=1.9;me.keyed=true;me.act=hold();me.path=[[me.x,me.z],[me.x+qx*1.2,me.z+qz*1.2]];me.pi=1;me.done=null;return}}me.path=null};
  const zones=()=>{const r=roomOf(me.x,me.z)||'';if(r!==zone){zone=r;if(r)info(r);else close()}};

  /* ---------- 點擊 ---------- */
  let dn=null;const ray=new T.Raycaster(),fl=new T.Plane(new T.Vector3(0,1,0),0),nd=new T.Vector2();
  cv.addEventListener('pointerdown',e=>{ctl.enableZoom=true;dn=dn?null:{x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId};cv.focus({preventScroll:true})});el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')ctl.enableZoom=false});
  addEventListener('pointerup',e=>{const d=dn;if(!d||e.pointerId!==d.id){dn=null;return}dn=null;if(e.target!==cv||Math.hypot(e.clientX-d.x,e.clientY-d.y)>7||performance.now()-d.t>500)return;tap(e.clientX,e.clientY)});
  const tap=(cx,cy)=>{const b=cv.getBoundingClientRect(),x=cx-b.left,y=cy-b.top;let hit=null,bd=1e9;for(const s of slots){const p=P[s];v.set(p.x,p.H*(.55-.12*p.sit),p.z);const dist=cam.position.distanceTo(v);v.project(cam);const px=(v.x+1)*w/2,py=(1-v.y)*h/2,r=Math.max(16,.62*h/(2*Math.tan(cam.fov*PI/360))/dist),q=Math.hypot(px-x,(py-y)*.6);if(q<r&&q<bd){bd=q;hit=s}}if(hit)return openPerson(hit);const q=seatAt(x,y);if(q)return q==='cafe'?goCafe():sitOn(q);
    ray.setFromCamera(nd.set(x/w*2-1,1-y/h*2),cam);const o=ray.ray.intersectPlane(fl,v);if(!o)return;const X0=o.x,Z0=o.z,r=Object.keys(ROOM).find(k=>{const q=ROOM[k].r;return X0>q[0]&&X0<q[2]&&Z0>q[1]-.6&&Z0<q[3]});if(!walk&&r&&r!==here)return openRoom(r);close();if(X0>BOUND[0]&&X0<BOUND[2]&&Z0>BOUND[1]&&Z0<BOUND[3])meGo(X0,Z0)};
  el.querySelector('.v3-btns').onclick=e=>{const a=e.target.dataset.a;if(a==='walk')setWalk(!walk);else if(a==='look')setLook(LK[(LK.indexOf(me.look0)+1)%LK.length],true);else if(a==='home'){if(walk)setWalk(false);else{close();here=null;goView(home())}}else if(a){const d=cam.position.clone().sub(ctl.target),k=clamp(d.length()*(a==='in'?.72:1.38),ctl.minDistance,ctl.maxDistance);d.setLength(k);fly={p0:cam.position.clone(),t0:ctl.target.clone(),p1:ctl.target.clone().add(d),t1:ctl.target.clone(),k:0,ms:350}}};
  let hintT=0;const say=(t,ms=5200)=>{hint.textContent=t;hint.classList.add('on');clearTimeout(hintT);hintT=setTimeout(()=>hint.classList.remove('on'),ms)};
  ctl.addEventListener('change',()=>dirty=true);ctl.addEventListener('start',()=>trail=null);

  /* ---------- 每一格 ---------- */
  let slow=0,cnt=0,acc=0,eco=0;const _d=new T.Vector3();
  const update=dt=>{clock+=dt;direct(dt);talk();if(walk)drive();cafe();slides(dt);for(const p of all){p.step(dt,all);p.pose(dt)}W.tick(clock);light.rain.tick(clock);if(walk)zones();if(mark.material.opacity>0)mark.material.opacity=Math.max(0,mark.material.opacity-dt*(me.path?.25:1.6))};
  const step=(dt,mv)=>{
    shift(dt);    if(light.tick(dt))dirty=true;if(VO_EXT.tod()!==X.tod){X.tod=VO_EXT.tod();light.set(X.tod)}if(Wx.kind()!==X.wx){X.wx=Wx.kind();light.set(VO_EXT.tod(),false,X.wx);dirty=true}light.far(cam.position.distanceTo(ctl.target));
    const mx=me.x,mz=me.z;if(mv){update(dt);dirty=true}else{if(X.mv!==false)settle();clock+=dt;if(walk)drive();cafe();if(me.path||me.slide||me.sit!==me.sitT||clock<live){slides(dt);me.step(dt,all);me.pose(dt);if(walk)zones();dirty=true}}X.mv=mv;
    if(walk&&!fly&&(me.x!==mx||me.z!==mz)){_d.set(me.x-ctl.target.x,0,me.z-ctl.target.z).multiplyScalar(1-Math.exp(-6*dt));ctl.target.add(_d);cam.position.add(_d);dirty=true}
    if(trail){_d.set(trail.p.x-trail.x,0,trail.p.z-trail.z);trail.x=trail.p.x;trail.z=trail.p.z;if(_d.x||_d.z){for(const q of fly?[fly.p0,fly.p1,fly.t0,fly.t1]:[cam.position,ctl.target])q.add(_d);dirty=true}} // 點了人之後，那個人走動時鏡頭跟著走，直到使用者自己轉動畫面
    if(fly){fly.k=Math.min(1,fly.k+dt*1000/fly.ms);const e=fly.k<.5?4*fly.k**3:1-(-2*fly.k+2)**3/2;cam.position.lerpVectors(fly.p0,fly.p1,e);ctl.target.lerpVectors(fly.t0,fly.t1,e);cam.lookAt(ctl.target);dirty=true;if(fly.k>=1){fly=null;ctl.enabled=true;ctl.update()}}
    else{ctl.update();const t=ctl.target,cx=clamp(t.x,BOUND[0],BOUND[2])-t.x,cz=clamp(t.z,BOUND[1],BOUND[3])-t.z;if(cx||cz){t.x+=cx;t.z+=cz;cam.position.x+=cx;cam.position.z+=cz}}};
  const paintNow=snap=>{dirty=false;ring.position.set(me.x,.03,me.z);ring.visible=(walk||!!me.path)&&!me.sitT;dot();if(eco){R.shadowMap.autoUpdate=false;if(++cnt%4===0)R.shadowMap.needsUpdate=true}R.render(scene,cam);labels(snap)};
  const frame=now=>{if(!alive)return;requestAnimationFrame(frame);if(!el.isConnected){alive=false;return}if(document.hidden||document.querySelector('#mask')){last=now;return}
    const raw=(now-last)/1000;last=now;const dt=Math.min(.05,Math.max(0,raw)),mv=motion();
    step(dt,mv);
    if(!dirty)return;paintNow();
    // 跑不順時自動降低解析度與陰影更新頻率
    acc+=raw;if(++slow===45){const f=acc/45;slow=0;acc=0;if(f>.042&&f<1){if(dpr>1){dpr=Math.max(1,dpr-.35);R.setPixelRatio(dpr);R.setSize(w,h,false);W.halo.uniforms.h.value=h*dpr/(2*Math.tan(cam.fov*PI/360))}else eco=1}}};
  /* 節日佈置：回到這一頁或改了設定時檢查要不要換 */
  const dress=()=>{if(deco.set(Fest.id())){for(const p of all)deco.hat(p);dirty=true}};
  return{el,P,W,cam,deco,ctl,scene,R,NAV,ROOM,SPOT,SHARED,sync,openRoom,openPerson,meGo,setWalk,SEATS,sitOn,stand,goCafe,seatAt,full,get coffee(){return coffee},get brewing(){return brewAt>0},get me(){return me},goView,home,update,get walk(){return walk},get focus(){return focus},get here(){return here},
    resume(){size();sync();dress();this.tod=VO_EXT.tod();this.wx=Wx.kind();dirty=true;if(!alive){alive=true;last=performance.now();requestAnimationFrame(frame)}if(!this.said){this.said=1;say(LT?'單指平移、兩指縮放與旋轉，點房間或人物看詳情':'拖曳旋轉、點一下後可用滾輪縮放，點房間或人物看詳情',7000)}},
    pause(){alive=false},
    /* 檢查用：不等真實時間，直接往前推 sec 秒再畫一格 */
    advance(sec){for(let t=0;t<sec;t+=1/30)step(1/30,motion());paintNow(true)}}
}
