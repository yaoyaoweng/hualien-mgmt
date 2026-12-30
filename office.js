/* ========== 虛擬辦公室（第一階段） ==========
   只是既有功能的「另一個入口」：不另存資料、不另設權限。
   - 房間能不能進某個功能，一律用 app.js 的 canSee()（真正的限制在資料庫 RLS）。
   - 人物姓名與肖像一律用 personas.js 的 avatar()/pName()：單位主管看到自己的六位幕僚，其他人看到通用角色。
   - 所有數字（待辦、逾期、課程、榮耀榜…）都從 S 即時計算；沒有資料就顯示「尚無資料」，不放示意數字。
   - 全景、時段、人物、遮擋在 office-scene.js；素材在 office/v2/，替換方式見 office/README.md。 */
"use strict";

const VO_IMG='office/v2/overview.webp', VO_IMG_SM='office/v2/overview-1080.webp', VO_W=1672, VO_H=941;

/* 房間設定：x、y 取自素材包 rooms.json（全景圖的百分比座標，圖片不可裁切）；lx、ly 是名牌位置，避開人物
   interior：獨立室內圖（1672 × 941）；thumb：同一張的 640 寬版，給手機卡片用
   slot：對應 personas.js 的幕僚槽位；acts：[按鈕名稱, 路由, TAB 鍵, TAB 值, 額外條件]；plan：尚未開發的功能（只顯示，不可點） */
const VO_ROOMS=[
  {id:'my-office',name:'我的辦公室',en:'My Office',slot:null,accent:'#C6AF89',x:36.483,y:19.66,lx:36,ly:13.4,interior:'office/v2/rooms/my-office.webp',thumb:'office/v2/rooms/my-office-640.webp',
    acts:[['我的行程','cal'],['我的待辦','boss','boss','tasks',()=>voLead()],['我的報名','event'],['我的幕僚','ai'],['個人設定','settings']],
    plan:['個人布置與主題','音樂偏好']},
  {id:'athena',name:'秘書長辦公室',en:'Executive Office',slot:'athena',accent:'#244B43',x:61.902,y:19.66,lx:63.2,ly:13.2,interior:'office/v2/rooms/athena.webp',thumb:'office/v2/rooms/athena-640.webp',
    acts:[['任務交辦','boss','boss','tasks'],['各組進度','boss','boss','progress'],['每週摘要','boss','boss','week',()=>ROLE==='boss'],['每月稽核表','boss','boss','audit',()=>ROLE==='boss'],['公告','boss','boss','ann',()=>ROLE==='boss'],['行事曆','cal']],
    plan:['年度營運總覽','決策紀錄']},
  {id:'hannah',name:'教育訓練中心',en:'Learning Studio',slot:'edu',accent:'#A67D5D',x:18.541,y:36.132,lx:16.4,ly:25.3,interior:'office/v2/rooms/hannah.webp',thumb:'office/v2/rooms/hannah-640.webp',
    acts:[['月課表','edu','edu','courses'],['LINE 通知','edu','edu','line'],['年度預排','edu','edu','plan'],['主持／記錄抽籤','edu','edu','draw'],['值星表','edu','edu','duty'],['授課時數認證','edu','edu','hours',()=>voLead()],['課程報名','edu','edu','reg'],['課表設定','edu','edu','calset'],['會議記錄','fin','finSec','minutes']],
    plan:[]},
  {id:'lucas',name:'組織發展中心',en:'Growth Studio',slot:'org',accent:'#697F5A',x:84.928,y:33.475,lx:85,ly:25.2,interior:'office/v2/rooms/lucas.webp',thumb:'office/v2/rooms/lucas-640.webp',
    acts:[['每月追蹤','org','org','recruit'],['請款單','org','org','claims'],['活動企劃','org','org','events'],['活動報名與收費','event']],
    plan:[]},
  {id:'ryan',name:'業務推動榮耀室',en:'Performance & Honor',slot:'biz',accent:'#793E49',x:86.722,y:48.884,lx:77.6,ly:42,interior:'office/v2/rooms/ryan.webp',thumb:'office/v2/rooms/ryan-640.webp',
    acts:[['三強三傑榮耀榜','biz','biz','honor'],['業績排名','biz','biz','rank',()=>voLead()],['MDRT 追蹤與榮譽','biz','biz','mdrt'],['活動與文件','biz','biz','events'],['請款單','biz','biz','claims'],['抽獎','biz','biz','lottery']],
    plan:[]},
  {id:'alex',name:'資訊設計工作室',en:'Creative Studio',slot:'info',accent:'#344A65',x:17.943,y:57.386,lx:18,ly:49.6,interior:'office/v2/rooms/alex.webp',thumb:'office/v2/rooms/alex-640.webp',
    acts:[['FB 粉專發文','info','info','posts'],['行動投保率','info','info','mobile'],['媒體查核表','info','info','maudit'],['短影音','info','info','video']],
    plan:[]},
  {id:'elena',name:'總務財務室',en:'Finance & Admin',slot:'fin',accent:'#81728D',x:86.124,y:63.231,lx:83.6,ly:57.9,interior:'office/v2/rooms/elena.webp',thumb:'office/v2/rooms/elena-640.webp',
    acts:[['公基金','fin','finSec','公基金'],['營運基金','fin','finSec','營運基金'],['教育訓練費用','fin','finSec','教育訓練費用'],['活動收支','fin','finSec','events'],['同仁生日','fin','finSec','bday'],['會議記錄','fin','finSec','minutes']],
    plan:[]},
  {id:'meeting',name:'共用會議室',en:'Meeting Room',slot:null,accent:'#71665B',x:34.689,y:51.541,lx:35.5,ly:38.2,interior:'office/v2/rooms/meeting.webp',thumb:'office/v2/rooms/meeting-640.webp',
    acts:[['會議記錄','fin','finSec','minutes'],['行事曆','cal'],['活動與課程報名','event']],
    plan:['跨組協作','共用文件']},
  {id:'lounge',name:'中央花園與咖啡休憩區',en:'The Lounge',slot:null,accent:'#244B43',x:53.828,y:53.135,lx:50.2,ly:50.6,interior:'office/v2/rooms/lounge.webp',thumb:'office/v2/rooms/lounge-640.webp',
    acts:[['喝杯咖啡（3D）','@cafe','','',()=>Vo3.can()],['一分鐘呼吸','@breath'],['海浪聲','@waves'],['伸展','@stretch']], // @ 開頭每個人都能用：@cafe 到 3D 版喝咖啡，其他是 relax.js 的舒壓功能
    plan:['團隊交流']},
  {id:'reception',name:'接待大廳',en:'Reception',slot:null,accent:'#C6AF89',x:51.435,y:80.765,lx:50.9,ly:84.6,interior:'office/v2/rooms/reception.webp',thumb:'office/v2/rooms/reception-640.webp',
    acts:[['工作模式首頁','dash'],['公告','boss','boss','ann',()=>ROLE==='boss'],['活動與課程報名','event'],['行事曆','cal'],['人員名冊','roster'],['幕僚團隊','crew']],
    plan:[]},
  {id:'hall-of-fame',name:'團隊榮耀展示廊',en:'Hall of Fame',slot:null,accent:'#793E49',x:75.359,y:78.64,lx:77,ly:69.7,interior:'office/v2/rooms/hall-of-fame.webp',thumb:'office/v2/rooms/hall-of-fame-640.webp',
    acts:[['三強三傑榮耀榜','biz','biz','honor'],['MDRT 榮譽','biz','biz','mdrt']],
    plan:['活動照片牆']},
];
/* 房間的主人：幕僚房間是該幕僚，「我的辦公室」是使用者自己 */
const voPid=r=>r.slot||(r.id==='my-office'?SELF:null);
const VO_ROOM=Object.fromEntries(VO_ROOMS.map(r=>[r.id,r]));

/* ---------- 擴充層（時段、節日已接；天氣回傳 null 就不顯示。背景音樂在 music.js） ---------- */
const VO_EXT={
  // 時段：台北時間 07、13、17、21 時切換；個人設定 _prefs.voTod 可手動指定
  tod(){const f=(Prefs.get('_prefs')||{}).voTod;if(VO_TOD[f])return f;
    return voPeriodOf(+new Intl.DateTimeFormat('en-US',{hour:'numeric',hourCycle:'h23',timeZone:'Asia/Taipei'}).format(new Date()))},
  weather(){return null},   // 花蓮天氣：接上資料來源前不顯示，不放假資料
  festival(){return Fest.now()}, // 目前佈置的節日（festive.js）
};
const VO_TOD=Object.fromEntries(VO_PERIODS);
function voNow(){return new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date())}

/* ---------- 實際資料 ---------- */
function voLead(){return ROLE==='boss'||!!GROUPS[ROLE]}
function voTasks(slot){const t=today();const open=S.tasks.filter(x=>x.status!=='完成'&&(slot==='athena'||x.group===slot));
  return{open:open.length,overdue:open.filter(x=>x.due&&x.due<t).length,review:open.filter(x=>x.status==='待核').length,back:open.filter(x=>x.status==='退回').length}}
/* 幕僚工作狀態：只根據實際任務紀錄；沒有權限看任務的人不顯示狀態 */
function voStatus(slot){if(!voLead())return null;const k=voTasks(slot);
  if(slot==='athena'&&ROLE==='boss'&&k.review)return['w',`待你核可 ${k.review} 件`];
  if(k.overdue)return['bad',`逾期 ${k.overdue} 件`];
  if(slot!=='athena'&&k.back)return['w',`退回 ${k.back} 件`];
  if(k.open)return['busy',`處理中 ${k.open} 件`];
  return['ok','目前沒有待辦']}
/* 幕僚正在做的事：只取系統真實紀錄（任務、貼文審核、課表、請款、活動、提案），高清全景與 3D 版共用。
   kind 決定標籤顏色與 3D 版人物是否坐著工作；沒有任務時顯示該組例行資料，標「例行」 */
function voWork(slot){const L=[],add=(kind,tag,text)=>{if(text)L.push({kind,tag,text:String(text)})};
  if(!voLead()||(slot!=='athena'&&!canSee(slot)))return{kind:'none',list:[]};
  const t=today(),boss=ROLE==='boss',wait=boss?'等你核可':'等主管核可',by=(a,b)=>(a.due||'9').localeCompare(b.due||'9');
  const open=S.tasks.filter(x=>x.status!=='完成'&&(slot==='athena'||x.group===slot)).sort(by),grp=x=>slot==='athena'?GUI[x.group].short+'・':'',late=x=>x.due&&x.due<t&&x.status!=='待核';
  if(slot==='athena'){for(const x of open.filter(x=>x.status==='待核'))add('review',wait,grp(x)+x.title);for(const x of open.filter(late))add('over','追蹤逾期',grp(x)+x.title);
    if(boss&&typeof propOpen==='function'){const n=propOpen().length;if(n)add('review','幕僚提案',`${n} 則等你決定`)}
    const n=open.filter(x=>x.status!=='待核'&&!late(x)).length;if(n)add('busy','追蹤進度',`各組進行中 ${n} 件`)}
  else{for(const x of open.filter(late))add('over','逾期',x.title);for(const x of open.filter(x=>x.status==='退回'&&!late(x)))add('back','修改中',x.title);
    for(const x of open.filter(x=>x.status==='進行中'&&!late(x)))add('busy','處理中',x.title);for(const x of open.filter(x=>x.status==='待辦'&&!late(x)))add('busy','待辦',x.title);for(const x of open.filter(x=>x.status==='待核'))add('review',wait,x.title)}
  if(slot==='info'){const N={'退回':['back','改稿中'],'草稿':['busy','撰稿中'],'待主管審':['review',boss?'等你審稿':'等主管審稿'],'已審核':['busy','排程發文']};for(const p of S.info.posts.filter(p=>N[p.status]&&p.date>=addDays(t,-3)&&p.date<=addDays(t,14)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,6))add(...N[p.status],`${fmtShort(p.date)} ${p.topic||p.fest||p.kind||'貼文'}`)}
  if(slot==='edu'&&typeof dyGet==='function'){if(DY.busy)add('busy','整理中','今天的學習重點圖卡');else if(dyGet(t))add('routine','今日圖卡','學習重點已整理好')}
  if(slot==='edu'){const c=S.edu.courses.filter(c=>c.date>=t&&c.date<=addDays(t,14)&&c.status!=='已取消').sort((a,b)=>a.date.localeCompare(b.date))[0];if(c)add('routine','下一堂課',`${fmtShort(c.date)} ${c.topic||c.title||''}`)}
  if(slot==='org'||slot==='fin'){const n=(S.org.claims||[]).filter(c=>c.st==='已送出').length;if(n)add('busy',slot==='fin'?'待撥款':'請款中',`請款單 ${n} 張`)}
  if(slot==='biz')add('routine','榮耀榜',voHonor()[0]);
  for(const e of S.event.events.filter(e=>e.g===slot&&e.date>=t&&e.date<=addDays(t,21)).slice(0,2))add('routine','近期活動',`${fmtShort(e.date)} ${e.title}`);
  if(!L.length)add('routine','例行',slot==='athena'?`全中心未完成任務 ${open.length} 件`:moduleStat(slot));
  const o=['over','back','busy','review','routine'];L.sort((a,b)=>o.indexOf(a.kind)-o.indexOf(b.kind));return{kind:L[0].kind,list:L}}
/* 名牌上的短狀態：畫面上只放這幾個字，完整內容點了才看 */
function voShort(slot){const k=voWork(slot).kind;return{over:slot==='athena'?'有逾期':'逾期',back:'修改中',review:ROLE==='boss'?'等你確認':'等主管',busy:'處理中',routine:'例行'}[k]||''}
/* 3D 版：選了才下載（約 650 KB），載不到或裝置不支援就留在高清全景 */
const Vo3={m:null,bad:false,
  can(){if(this._c==null){try{this._c=!!document.createElement('canvas').getContext('webgl2')}catch(e){this._c=false}}return this._c},
  on(){return(Prefs.get('_prefs')||{}).voView==='3d'&&this.can()&&!this.bad},
  /* 3D 的檔案都用同一個版本號載入，改版後不會拿到舊檔；對照表一次涵蓋全部檔案，同一支程式才不會被載成兩份。
     檔案裡的 import 不要自己加 ?v=。瀏覽器不支援對照表時照原網址載入。 */
  load(){if(!this.map&&window.HTMLScriptElement&&HTMLScriptElement.supports&&HTMLScriptElement.supports('importmap')){this.map=true;const b=new URL('office3d/',document.baseURI).href,s=document.createElement('script');s.type='importmap';
      s.textContent=JSON.stringify({imports:Object.fromEntries(['main','world','people','decor','light','talk','three.office.min'].map(f=>[b+f+'.js',b+f+'.js?v='+VER]))});document.head.append(s)}
    return import('./office3d/main.js')},
  /* 從哪裡點「喝杯咖啡」都會到 3D 版，自己的角色走去咖啡吧 */
  async cafe(){closeModal();this.bad=false;if(R==='office'&&this.on()&&this.x)return this.x.goCafe();this.todo=1;if(R!=='office')go('office');if(!this.on())await setPref({voView:'3d'})},
  async mount(){const s=$('#vo3');if(!s)return;try{this.m=this.m||await this.load();const now=$('#vo3');if(now){this.x=this.m.mount(now);if(this.todo){this.todo=0;this.x.goCafe()}}}
    catch(e){console.warn('3D 版載入失敗，改用高清全景',e);this.bad=true;if(R==='office'){toast('3D 版這次沒有開成功，先顯示高清全景。可以再按「3D 互動」試一次（'+String(e&&e.message||e).slice(0,60)+'）');render()}}}};
function voBadge(r){if(!r.slot||!voLead())return 0;const k=voTasks(r.slot);return r.slot==='athena'?(ROLE==='boss'?k.review:0)+k.overdue:k.overdue+k.back}
function voHonor(){const m=ym();const hm=S.biz.months[m]?m:shiftM(m,-1);const hb=S.biz.months[hm];
  if(!hb||!((hb.strong||[])[0]?.dept||(hb.elite||[])[0]?.name))return[`${+hm.slice(5)} 月榮耀榜尚未公布`];
  return[`${+hm.slice(5)} 月榮耀榜`+(hb.st?`（${hb.st}）`:''),...((hb.strong||[])[0]?.dept?[`三強第一：${hb.strong[0].dept}`]:[]),...((hb.elite||[])[0]?.name?[`三傑第一：${hb.elite[0].name}`]:[])]}
function voSummary(r){const t=today();
  if(r.slot&&r.slot!=='athena'&&!canSee(r.slot))return['這個空間的資料只開放給組負責人與單位主管'];
  switch(r.id){
    case'my-office':{const L=[`今天 ${calItems(t,t).length} 項行程`];if(voLead()){const k=voTasks(GROUPS[ROLE]?ROLE:'athena');L.push(`待辦 ${k.open} 件`+(k.overdue?`，逾期 ${k.overdue} 件`:''))}
      if(ROLE==='member'&&CLOUD)L.push(`我的報名 ${S.event.events.filter(e=>e.regs.some(x=>x._by===ME.id)).length} 場`);return L}
    case'athena':{if(!voLead())return['任務與進度由各組負責人管理'];const k=voTasks('athena');return[`全中心未完成任務 ${k.open} 件`,`逾期 ${k.overdue} 件・待核可 ${k.review} 件`]}
    case'hannah':{const nx=S.edu.courses.filter(c=>c.date>=t&&c.status!=='已取消').sort((a,b)=>a.date.localeCompare(b.date))[0];return[moduleStat('edu'),nx?`下一堂：${fmtShort(nx.date)} ${nx.title||''}`.trim():'目前沒有排定的下一堂課']}
    case'lucas':return[moduleStat('org')];
    case'ryan':return[moduleStat('biz')];
    case'alex':return[moduleStat('info')];
    case'elena':return[moduleStat('fin')];
    case'meeting':{const L=[];if(seeFin())L.push(`會議記錄 ${(S.edu.minutes||[]).length} 份`);L.push(`今天 ${calItems(t,t).length} 項行程`);return L}
    case'lounge':return['累了就來坐一下：跟著呼吸、聽海浪、動一動，一分鐘就好'];
    case'reception':{const a=S.announcements.slice().sort((x,y)=>(y.pin?1:0)-(x.pin?1:0)||y.date.localeCompare(x.date))[0];const ev=S.event.events.filter(e=>e.date>=t).sort((x,y)=>x.date.localeCompare(y.date))[0];
      return[a?`公告：${a.text}`:'目前沒有公告',ev?`近期活動：${fmtShort(ev.date)} ${ev.title}`:'目前沒有即將舉行的活動']}
    case'hall-of-fame':return voHonor();
  }return[]}

/* ---------- 導覽 ---------- */
function voActs(r){const ok=[],hid=[];for(const[label,route,tk,tv,cond]of r.acts){if((route[0]==='@'||canSee(route))&&(!cond||cond()))ok.push([label,route,tk,tv]);else hid.push(label)}return{ok,hid}}
function voGo(route,tk,tv){if(route==='@cafe')return Vo3.cafe();if(route[0]==='@')return rxOpen(route.slice(1));closeModal();if(tk)TAB[tk]=tv;go(route)}
function voToggle(){const to=R==='office'?'dash':'office';setPref({mode:to==='office'?'office':'work'});go(to)}
function voWho(){return CLOUD?(ME.display_name||ME.email||''):ROLE==='boss'?(S.team.bossName||''):''}
function voHead(r,size){if(r.slot)return avatar(r.slot,size);
  if(r.id==='my-office'){const pic=selfPic('av',`width:${size}px;height:${size}px`);if(pic)return pic;const n=(voWho()||'我').trim().slice(0,1).toUpperCase();return`<span class="av mono" style="width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px;background:${r.accent}">${esc(n)}</span>`}
  return`<span class="av mono vo-ic" style="width:${size}px;height:${size}px;background:${r.accent}">${I(VO_ICON[r.id]||'home',Math.round(size*.5))}</span>`}
const VO_ICON={meeting:'users',lounge:'gift',reception:'bell','hall-of-fame':'chart'};
function voTitle(r){return r.slot?pName(r.slot):r.id==='my-office'&&voWho()?voWho().replace(/([\x21-\x7e])$/,'$1 ')+'的辦公室':r.name}

/* 房間內容：視窗與高清版的側欄共用 */
function voBody(r,edit){const st=r.slot?voStatus(r.slot):null,{ok,hid}=voActs(r),wk=r.slot?voWork(r.slot).list:[],note=r.id==='my-office'?((Prefs.get('myoffice')||{}).note||''):null;
  return`<div class="vo-rm-h">${voHead(r,52)}<div class="grow"><div class="vo-rm-t">${esc(voTitle(r))}</div><div class="mute">${esc(r.slot?(r.slot==='athena'?'秘書長・':GUI[r.slot].short+'・')+r.name:r.name)}<span class="vo-en">${esc(r.en)}</span></div></div>${st?`<span class="vo-st ${st[0]}">${esc(st[1])}</span>`:''}</div>
    <div class="vo-rm-s">${voSummary(r).map(s=>`<div>${esc(s)}</div>`).join('')}</div>
    ${wk.length?`<div class="vo-rm-k">正在進行</div><div class="vo-wk">${wk.slice(0,6).map(i=>`<div><b class="k-${i.kind}">${esc(i.tag)}</b>${esc(i.text)}</div>`).join('')}</div>`:''}
    ${ok.length?`<div class="vo-rm-k">功能入口</div><div class="vo-acts">${ok.map(([l,ro,tk,tv])=>`<button class="btn" onclick="voGo('${ro}',${tk?`'${tk}'`:'null'},${tv?`'${esc(tv)}'`:'null'})">${esc(l)}${I('right',14)}</button>`).join('')}</div>`:''}
    ${hid.length?`<p class="mute vo-small">${I('lock',13)} ${hid.length} 項功能需要對應組別權限</p>`:''}
    ${note===null?'':`<div class="vo-rm-k">我的筆記</div>`+(edit?`<textarea id="vo_note" rows="3" placeholder="只有你自己看得到">${esc(note)}</textarea><div style="margin-top:6px"><button class="btn sm" onclick="voSaveNote()">儲存筆記</button></div>`:`<div class="vo-note">${note?esc(note):'<span class="mute">還沒有筆記，只有你自己看得到</span>'}</div><button class="btn sm" onclick="voOpen('my-office')">${I('pen',14)}編輯筆記</button>`)}
    ${r.plan.length?`<div class="vo-rm-k">規劃中</div><div class="vo-plan">${r.plan.map(p=>`<span class="tag">${esc(p)}</span>`).join('')}</div>`:''}`}
/* 房間資訊卡（視窗）：3D 版、幕僚團隊頁與編輯筆記用 */
function voOpen(id){const r=VO_ROOM[id];if(!r)return;
  modal(`<div class="vo-rm" style="--ac:${r.accent}">
    <div class="vo-rm-img"><img src="${r.interior}" srcset="${r.thumb} 640w, ${r.interior} 1672w" sizes="(max-width:820px) 100vw, 760px" width="${VO_W}" height="${VO_H}" alt="${esc(r.name)}">${Fest.html(r.id)}${voInside(voPid(r))}<span class="vo-rm-en">${esc(r.en)}</span></div>
    ${voBody(r,true)}
    <div class="acts"><button class="btn" onclick="closeModal()">返回辦公室</button></div></div>`,m=>m.querySelector('.modal').classList.add('vo-modal'))}

/* ---------- 高清版：在同一個畫面切換全景與各間辦公室，不另外開視窗 ---------- */
let VO_AT='';                                   // 目前看哪一間；空字串＝全景
const VO_SEQ=['',...VO_ROOMS.map(r=>r.id)],VO_TAB={'my-office':'我的',athena:'秘書長',meeting:'會議室',lounge:'休憩區',reception:'大廳','hall-of-fame':'榮耀廊'};
const voTab=id=>!id?'全景':VO_TAB[id]||GUI[VO_ROOM[id].slot].short.replace(/組$/,''),voStep=d=>VO_SEQ[(VO_SEQ.indexOf(VO_AT)+d+VO_SEQ.length)%VO_SEQ.length];
function voStrip(){return`<nav class="vo-strip" aria-label="切換辦公室">${VO_SEQ.map(id=>{const r=VO_ROOM[id],b=r?voBadge(r):0,on=id===VO_AT;return`<button class="${on?'on':''}" ${on?'aria-current="true"':''} data-go="${id}" onclick="voShow('${id}')"><span class="vo-si">${r?voHead(r,28):`<span class="av mono vo-ic" style="width:28px;height:28px;background:var(--brand)">${I('building',15)}</span>`}${b?`<i class="vo-bd">${b}</i>`:''}</span>${esc(voTab(id))}</button>`}).join('')}</nav>`}
function voRoom(r){return`<div class="vo-room" style="--ac:${r.accent}"><div><div class="vo-ri"><img class="lo" src="${r.thumb}" alt=""><img src="${r.interior}" width="${VO_W}" height="${VO_H}" alt="${esc(r.name)}">${Fest.html(r.id)}${voInside(voPid(r))}<span class="vo-rm-en">${esc(r.en)}</span>
    ${[[-1,'l','左'],[1,'r','右']].map(([d,c])=>`<button class="vo-ar ${c}" onclick="voShow(voStep(${d}))" aria-label="${d<0?'上一間':'下一間'}：${esc(voTab(voStep(d)))}">${I('right',20)}</button>`).join('')}</div><p class="mute vo-tip"><span class="vo-kb">按鍵盤左右鍵換下一間，Esc 回全景</span><span class="vo-swipe">左右滑動圖片換下一間</span></p></div>
    <div class="c vo-rm vo-side">${voBody(r)}</div></div>`}
/* 換到某一間（空字串＝全景）；3D 版沿用原本的視窗 */
function voShow(id){if(id&&!VO_ROOM[id])return;if(R!=='office'||Vo3.on())return id&&voOpen(id);
  VO_AT=id;const v=$('#voView');if(!v)return render();const s=$('.vo-strip'),f=s.contains(document.activeElement);s.outerHTML=voStrip();v.innerHTML=voView();$('.vo-page').classList.toggle('in-room',!!id);
  const n=$('.vo-strip'),b=n.querySelector('.on');n.scrollLeft=b.offsetLeft-(n.clientWidth-b.offsetWidth)/2;if(f)b.focus({preventScroll:true});
  const top=n.getBoundingClientRect().top;if(top<0||top>innerHeight*.6)scrollTo(0,scrollY+top-70); // 從下方卡片點進來時，把畫面帶回上面
  voMount()}
/* 每次重畫後接上：全景放回場景；房間則接滑動手勢、補人物、先載好前後兩間 */
function voMount(){if(!VO_AT||Vo3.on())return VoScene.mount();const el=$('.vo-ri');if(!el)return;const at=VO_AT;
  let t=null;el.ontouchstart=e=>{t=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null};el.ontouchend=e=>{if(!t)return;const q=e.changedTouches[0],dx=q.clientX-t[0],dy=q.clientY-t[1];t=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)voShow(voStep(dx<0?1:-1))};
  const s=voPid(VO_ROOM[at]);if(s&&!Poses.data[s])Poses.loadAll().then(()=>{if(VO_AT===at&&Poses.data[s]&&el.isConnected&&!el.querySelector('.vo-in'))el.querySelector('.vo-rm-en').insertAdjacentHTML('beforebegin',voInside(s))});
  for(const d of[1,-1]){const r=VO_ROOM[voStep(d)];if(r)new Image().src=r.interior}}
document.addEventListener('keydown',e=>{if(R!=='office'||Vo3.on()||$('#mask')||e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||!(VO_AT||e.target.closest&&e.target.closest('.vo-strip')))return;
  const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();voShow(voStep(d))}else if(e.key==='Escape'&&VO_AT)voShow('')});

async function voSaveNote(){const v=$('#vo_note').value;try{await Prefs.put('myoffice',{...(Prefs.get('myoffice')||{}),note:v});toast('已儲存');if(R==='office'&&VO_AT==='my-office'){closeModal();voShow(VO_AT)}}catch(e){toast(e.message)}}

/* ---------- 畫面 ---------- */
/* 高清版主畫面：全景，或某一間辦公室 */
function voView(){if(VO_AT)return voRoom(VO_ROOM[VO_AT]);const has=Object.keys((Prefs.get('_poses')||{}).slots||{}).length>0;
  /* 按鈕中心＝rooms.json 座標（可點範圍）；名牌另外往上錯開，不蓋住人物 */
  const hs=r=>{const st=r.slot?voStatus(r.slot):null,wk=r.slot?voWork(r.slot).list[0]:null;const b=voBadge(r);
    return`<button class="vo-hs" data-room="${r.id}" style="left:${r.x}%;top:${r.y}%;--ac:${r.accent};--dx:${(r.lx-r.x).toFixed(2)};--dy:${((r.ly-r.y)*VO_H/VO_W).toFixed(2)}" onclick="voShow('${r.id}')" aria-label="${esc(r.name)}${st?'，'+esc(st[1]):''}"${wk?` title="${esc(wk.tag+'：'+wk.text)}"`:''}>
      <span class="vo-pill"><span class="vo-hs-a">${voHead(r,26)}${st?`<i class="vo-dot ${st[0]}"></i>`:''}</span><span class="vo-hs-t"><b>${esc(voTitle(r))}${wk?`<u class="k-${wk.kind}">${esc(voShort(r.slot))}</u>`:''}</b><small>${esc(r.en)}</small></span>${b?`<span class="vo-bd">${b}</span>`:''}</span></button>`};
  return`<div class="vo-scroll" tabindex="0" aria-label="辦公室全景，手機可左右滑動"><div class="vo-stage" style="aspect-ratio:${VO_W}/${VO_H}"><div id="voScene"></div>
    ${VO_ROOMS.map(hs).join('')}</div></div>
  <p class="mute vo-tip">點房間或上面的按鈕，直接切換到那一間<span class="vo-swipe">，左右滑動看全景</span>${has?'。人物動作是情境動畫，工作狀態以名牌與下方標籤為準':''}</p>`}
function vOffice(){const t=today(),pf=Prefs.get('_prefs')||{},tod=VO_EXT.tod(),wx=VO_EXT.weather(),fs=VO_EXT.festival();
  const cur=VO_TOD[pf.voTod]?pf.voTod:'',has=Object.keys((Prefs.get('_poses')||{}).slots||{}).length>0,mo=pf.voMotion!==false,d3=Vo3.on();
  const staff=VO_ROOMS.filter(r=>r.slot);const ti=calItems(t,t);
  let o=`<div class="vo-page${VO_AT&&!d3?' in-room':''}">
  <div class="vo-top"><div><div class="en-k">Hualien Team Virtual Office</div><h2 class="vo-h">花蓮業務中心・虛擬辦公室</h2></div><span class="sp"></span>
    <div class="vo-env"><span id="voClock">${esc(voNow())}</span><span class="tag" id="voTodTag">${VO_TOD[tod]}</span>${wx?`<span class="tag">${esc(wx.text)}</span>`:''}${fs?`<span class="tag">${esc(fs.name)}</span>`:''}</div>
    <button class="btn" onclick="voToggle()">${I('grid',16)}切換到工作模式</button></div>
  <div class="vo-ctl">${Vo3.can()?`<div class="vo-seg" role="group" aria-label="顯示方式">${[['hd','高清全景'],['3d','3D 互動']].map(([k,l])=>`<button class="${d3===(k==='3d')?'on':''}" aria-pressed="${d3===(k==='3d')}" onclick="Vo3.bad=false;setPref({voView:'${k}'})">${l}</button>`).join('')}</div>`:''}<div class="vo-seg vo-pn" role="group" aria-label="窗外時段">${[['','自動'],...VO_PERIODS].map(([k,l])=>`<button class="${cur===k?'on':''}" aria-pressed="${cur===k}" onclick="setPref({voTod:'${k}'})">${l}</button>`).join('')}</div>
    ${has||d3?`<div class="vo-seg vo-pn"><button class="${mo?'on':''}" aria-pressed="${mo}" onclick="setPref({voMotion:${!mo}})">人物動態${mo?'開':'關'}</button></div>`:''}${Fest.bar()}${Bgm.bar()}</div>
${d3?`<div class="v3-wrap"><div id="vo3" class="v3"><div class="v3-load">3D 辦公室載入中…</div></div></div>`:voStrip()+`<div id="voView">${voView()}</div>`}
  ${d3?`<p class="mute vo-tip">名牌上的狀態和房間螢幕是系統裡的真實紀錄，點房間或人物看詳細內容；走動和對話是情境動畫</p>`:''}
  <div class="vo-m"><div class="vo-cards">${VO_ROOMS.map((r,i)=>{const st=r.slot?voStatus(r.slot):null;const b=voBadge(r);return`<button class="vo-card" data-room="${r.id}" style="--ac:${r.accent}" onclick="voShow('${r.id}')"><span class="vo-cimg"><img src="${r.thumb}" width="640" height="360" alt="" loading="lazy"><em>${i+1}</em>${b?`<span class="vo-bd">${b}</span>`:''}</span>
      <span class="vo-cb">${voHead(r,30)}<span class="grow"><b>${esc(r.name)}</b><small>${esc((r.slot?pName(r.slot)+'・':'')+r.en)}</small></span></span>${st?`<span class="vo-st ${st[0]}">${esc(st[1])}</span>`:''}</button>`}).join('')}</div>
  </div>
  <div class="vo-bot">
    <div class="c vo-team"><div class="ch">團隊動態<span class="sp"></span><span class="mute">依實際任務紀錄</span></div><div class="vo-tl">${staff.map(r=>{const st=voStatus(r.slot);return`<button class="vo-tm" onclick="voShow('${r.id}')">${avatar(r.slot,40)}<b>${esc(pName(r.slot))}</b><small class="vo-st ${st?st[0]:''}">${st?esc(st[1]):esc(r.slot==='athena'?'秘書長':GUI[r.slot].short)}</small></button>`}).join('')}</div></div>
    <div class="c vo-today"><div class="ch">今日重點<span class="sp"></span><a class="link" onclick="go('cal')">行事曆</a></div>${ti.length?ti.slice(0,4).map(i=>`<div class="row"><b class="tm">${esc(i.time||'全天')}</b><span class="bar-v" style="background:${i.color}"></span><span class="grow">${esc(i.title)}</span></div>`).join(''):'<div class="empty-s">今天沒有排定的行程</div>'}</div>
  </div></div>`;
  return o}

/* 首頁上的入口卡 */
function voDashCard(){return`<div class="vo b4" role="button" tabindex="0" onclick="go('office')" onkeydown="if(event.key==='Enter')go('office')"><div class="en-k">VIRTUAL OFFICE</div><div class="vo-t">虛擬辦公室</div><div class="mute">十一個空間，點房間直接進入各組功能</div>
  <img class="vo-dimg" src="${VO_IMG_SM}" srcset="${VO_IMG_SM} 1080w, ${VO_IMG} 1672w" sizes="(max-width:820px) 100vw, 420px" width="${VO_W}" height="${VO_H}" alt="" loading="lazy"><div class="vo-f"><span class="link">進入虛擬辦公室 →</span></div></div>`}

/* 開啟網站時要不要直接進辦公室（個人偏好，不影響別人） */
function voStartRoute(){if(!location.hash&&(Prefs.get('_prefs')||{}).mode==='office')R='office'}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#mask .vo-modal'))closeModal()});
