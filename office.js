/* ========== 虛擬辦公室（第一階段） ==========
   只是既有功能的「另一個入口」：不另存資料、不另設權限。
   - 房間能不能進某個功能，一律用 app.js 的 canSee()（真正的限制在資料庫 RLS）。
   - 人物姓名與肖像一律用 personas.js 的 avatar()/pName()：單位主管看到自己的六位幕僚，其他人看到通用角色。
   - 所有數字（待辦、逾期、課程、榮耀榜…）都從 S 即時計算；沒有資料就顯示「尚無資料」，不放示意數字。
   - 素材放在 office/；之後的第一人稱室內照填進 interior 欄位即可替換，不必改程式。 */
"use strict";

/* 手機也用原圖：縮圖在高解析手機上會被放大變糊。之後有多尺寸素材時改成 srcset */
const VO_IMG='office/overview.webp', VO_IMG_SM=VO_IMG, VO_W=1672, VO_H=941;

/* 房間設定：x、y 取自素材包 rooms.json（全景圖的百分比座標，圖片不可裁切）
   slot：對應 personas.js 的幕僚槽位；acts：[按鈕名稱, 路由, TAB 鍵, TAB 值, 額外條件]；plan：尚未開發的功能（只顯示，不可點） */
const VO_ROOMS=[
  {id:'my-office',name:'我的辦公室',en:'My Office',slot:null,accent:'#C6AF89',x:36.483,y:19.66,img:'office/rooms/my-office.webp',interior:null,
    acts:[['我的行程','cal'],['我的待辦','boss','boss','tasks',()=>voLead()],['我的報名','event'],['我的幕僚','ai'],['個人設定','settings']],
    plan:['個人布置與主題','音樂偏好']},
  {id:'athena',name:'秘書長辦公室',en:'Executive Office',slot:'athena',accent:'#244B43',x:61.902,y:19.66,img:'office/rooms/athena.webp',interior:null,
    acts:[['任務交辦','boss','boss','tasks'],['各組進度','boss','boss','progress'],['每週摘要','boss','boss','week',()=>ROLE==='boss'],['每月稽核表','boss','boss','audit',()=>ROLE==='boss'],['公告','boss','boss','ann',()=>ROLE==='boss'],['行事曆','cal']],
    plan:['年度營運總覽','決策紀錄']},
  {id:'hannah',name:'教育訓練中心',en:'Learning Studio',slot:'edu',accent:'#A67D5D',x:18.541,y:36.132,img:'office/rooms/hannah.webp',interior:null,
    acts:[['月課表','edu','edu','courses'],['LINE 通知','edu','edu','line'],['年度預排','edu','edu','plan'],['主持／記錄抽籤','edu','edu','draw'],['值星表','edu','edu','duty'],['授課時數認證','edu','edu','hours',()=>voLead()],['課程報名','edu','edu','reg'],['課表設定','edu','edu','calset'],['會議記錄','fin','finSec','minutes']],
    plan:[]},
  {id:'lucas',name:'組織發展中心',en:'Growth Studio',slot:'org',accent:'#697F5A',x:84.928,y:33.475,img:'office/rooms/lucas.webp',interior:null,
    acts:[['每月追蹤','org','org','recruit'],['請款單','org','org','claims'],['活動企劃','org','org','events'],['活動報名與收費','event']],
    plan:[]},
  {id:'ryan',name:'業務推動榮耀室',en:'Performance & Honor',slot:'biz',accent:'#793E49',x:86.722,y:48.884,img:'office/rooms/ryan.webp',interior:null,
    acts:[['三強三傑榮耀榜','biz','biz','honor'],['活動與文件','biz','biz','events'],['請款單','biz','biz','claims'],['抽獎','biz','biz','lottery']],
    plan:['MDRT 追蹤']},
  {id:'alex',name:'資訊設計工作室',en:'Creative Studio',slot:'info',accent:'#344A65',x:17.943,y:57.386,img:'office/rooms/alex.webp',interior:null,
    acts:[['FB 粉專發文','info','info','posts'],['行動投保率','info','info','mobile'],['媒體查核表','info','info','maudit'],['禁用詞檢查','info','info','check']],
    plan:[]},
  {id:'elena',name:'總務財務室',en:'Finance & Admin',slot:'fin',accent:'#81728D',x:86.124,y:63.231,img:'office/rooms/elena.webp',interior:null,
    acts:[['公基金','fin','finSec','公基金'],['營運基金','fin','finSec','營運基金'],['教育訓練費用','fin','finSec','教育訓練費用'],['活動收支','fin','finSec','events'],['同仁生日','fin','finSec','bday'],['會議記錄','fin','finSec','minutes']],
    plan:[]},
  {id:'meeting',name:'共用會議室',en:'Meeting Room',slot:null,accent:'#71665B',x:34.689,y:51.541,img:'office/rooms/meeting.webp',interior:null,
    acts:[['會議記錄','fin','finSec','minutes'],['行事曆','cal'],['活動與課程報名','event']],
    plan:['跨組協作','共用文件']},
  {id:'lounge',name:'中央花園與咖啡休憩區',en:'The Lounge',slot:null,accent:'#244B43',x:53.828,y:53.135,img:'office/rooms/lounge.webp',interior:null,
    acts:[],
    plan:['背景音樂','團隊交流']},
  {id:'reception',name:'接待大廳',en:'Reception',slot:null,accent:'#C6AF89',x:51.435,y:80.765,img:'office/rooms/reception.webp',interior:null,
    acts:[['工作模式首頁','dash'],['公告','boss','boss','ann',()=>ROLE==='boss'],['活動與課程報名','event'],['行事曆','cal'],['人員名冊','roster']],
    plan:[]},
  {id:'hall-of-fame',name:'團隊榮耀展示廊',en:'Hall of Fame',slot:null,accent:'#793E49',x:75.359,y:78.64,img:'office/rooms/hall-of-fame.webp',interior:null,
    acts:[['三強三傑榮耀榜','biz','biz','honor']],
    plan:['MDRT 榮譽','活動照片牆']},
];
const VO_ROOM=Object.fromEntries(VO_ROOMS.map(r=>[r.id,r]));

/* ---------- 擴充層（第四階段起逐一接上；目前只有時段是真的，其餘回傳 null 就不顯示） ---------- */
const VO_EXT={
  // 時段：Asia/Taipei 時鐘；個人設定 _prefs.voTod 可手動指定
  tod(){const f=(Prefs.get('_prefs')||{}).voTod;if(f)return f;
    const h=+new Intl.DateTimeFormat('en-US',{hour:'numeric',hourCycle:'h23',timeZone:'Asia/Taipei'}).format(new Date());
    return h>=6&&h<9?'morning':h>=9&&h<17?'day':h>=17&&h<19?'dusk':'night'},
  weather(){return null},   // 花蓮天氣：接上資料來源前不顯示，不放假資料
  festival(){return null},  // 節慶布置層：回傳圖片網址後疊在全景上
  music(){return null},     // 背景音樂：需合法授權，預設不自動播放
};
const VO_TOD={morning:'晨間',day:'日間',dusk:'夕陽',night:'夜間'};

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
function voBadge(r){if(!r.slot||!voLead())return 0;const k=voTasks(r.slot);return r.slot==='athena'?(ROLE==='boss'?k.review:0)+k.overdue:k.overdue+k.back}
function voHonor(){const m=ym();const hm=S.biz.months[m]?m:shiftM(m,-1);const hb=S.biz.months[hm];
  if(!hb||!((hb.strong||[])[0]?.dept||(hb.elite||[])[0]?.name))return[`${+hm.slice(5)} 月榮耀榜尚未公布`];
  return[`${+hm.slice(5)} 月榮耀榜`+(hb.st?`（${hb.st}）`:''),...((hb.strong||[])[0]?.dept?[`三強第一：${hb.strong[0].dept}`]:[]),...((hb.elite||[])[0]?.name?[`三傑第一：${hb.elite[0].name}`]:[])]}
function voSummary(r){const t=today();
  if(r.slot&&r.slot!=='athena'&&!canSee(r.slot))return['這個空間的資料只開放給該組負責人與單位主管'];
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
    case'lounge':return['休憩區功能規劃中'];
    case'reception':{const a=S.announcements.slice().sort((x,y)=>(y.pin?1:0)-(x.pin?1:0)||y.date.localeCompare(x.date))[0];const ev=S.event.events.filter(e=>e.date>=t).sort((x,y)=>x.date.localeCompare(y.date))[0];
      return[a?`公告：${a.text}`:'目前沒有公告',ev?`近期活動：${fmtShort(ev.date)} ${ev.title}`:'目前沒有即將舉行的活動']}
    case'hall-of-fame':return voHonor();
  }return[]}

/* ---------- 導覽 ---------- */
function voActs(r){const ok=[],hid=[];for(const[label,route,tk,tv,cond]of r.acts){if(canSee(route)&&(!cond||cond()))ok.push([label,route,tk,tv]);else hid.push(label)}return{ok,hid}}
function voGo(route,tk,tv){closeModal();if(tk)TAB[tk]=tv;go(route)}
function voToggle(){const to=R==='office'?'dash':'office';setPref({mode:to==='office'?'office':'work'});go(to)}
function voWho(){return CLOUD?(ME.display_name||ME.email||''):ROLE==='boss'?(S.team.bossName||''):''}
function voHead(r,size){if(r.slot)return avatar(r.slot,size);
  if(r.id==='my-office'){const n=(voWho()||'我').trim().slice(0,1).toUpperCase();return`<span class="av mono" style="width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px;background:${r.accent}">${esc(n)}</span>`}
  return`<span class="av mono vo-ic" style="width:${size}px;height:${size}px;background:${r.accent}">${I(VO_ICON[r.id]||'home',Math.round(size*.5))}</span>`}
const VO_ICON={meeting:'users',lounge:'gift',reception:'bell','hall-of-fame':'chart'};
function voTitle(r){return r.slot?pName(r.slot):r.id==='my-office'&&voWho()?voWho()+' 的辦公室':r.name}
function voSub(r){return r.slot||r.id==='my-office'?r.name:r.en}

/* 房間資訊卡 */
function voOpen(id){const r=VO_ROOM[id];if(!r)return;const st=r.slot?voStatus(r.slot):null;const{ok,hid}=voActs(r);
  const note=id==='my-office'?((Prefs.get('myoffice')||{}).note||''):null;
  modal(`<div class="vo-rm" style="--ac:${r.accent}">
    <div class="vo-rm-img"><img src="${r.interior||r.img}" alt="${esc(r.name)}" onload="voFitImg(this)"><span class="vo-rm-en">${esc(r.en)}</span></div>
    <div class="vo-rm-h">${voHead(r,52)}<div class="grow"><div class="vo-rm-t">${esc(voTitle(r))}</div><div class="mute">${esc(r.slot?(r.slot==='athena'?'秘書長・':GUI[r.slot].short+'・')+r.name:r.name)}</div></div>${st?`<span class="vo-st ${st[0]}">${esc(st[1])}</span>`:''}</div>
    <div class="vo-rm-s">${voSummary(r).map(s=>`<div>${esc(s)}</div>`).join('')}</div>
    ${ok.length?`<div class="vo-rm-k">功能入口</div><div class="vo-acts">${ok.map(([l,ro,tk,tv])=>`<button class="btn" onclick="voGo('${ro}',${tk?`'${tk}'`:'null'},${tv?`'${esc(tv)}'`:'null'})">${esc(l)}${I('right',14)}</button>`).join('')}</div>`:''}
    ${hid.length?`<p class="mute vo-small">${I('lock',13)} ${hid.length} 項功能需要對應組別權限</p>`:''}
    ${note!==null?`<div class="vo-rm-k">我的筆記</div><textarea id="vo_note" rows="3" placeholder="只有你自己看得到">${esc(note)}</textarea><div style="margin-top:6px"><button class="btn sm" onclick="voSaveNote()">儲存筆記</button></div>`:''}
    ${r.plan.length?`<div class="vo-rm-k">規劃中</div><div class="vo-plan">${r.plan.map(p=>`<span class="tag">${esc(p)}</span>`).join('')}</div>`:''}
    <div class="acts"><button class="btn" onclick="closeModal()">返回辦公室</button></div></div>`,m=>m.querySelector('.modal').classList.add('vo-modal'))}
/* 低解析圖最多放大 1.4 倍，高清室內圖則會自然填滿 */
function voFitImg(im){im.style.width=Math.round(im.naturalWidth*1.4)+'px'}
async function voSaveNote(){const v=$('#vo_note').value;try{await Prefs.put('myoffice',{...(Prefs.get('myoffice')||{}),note:v});toast('已儲存')}catch(e){toast(e.message)}}

/* ---------- 畫面 ---------- */
function vOffice(){const t=today();const tod=VO_EXT.tod(),wx=VO_EXT.weather(),fest=VO_EXT.festival();
  const d=new Date();const now=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hour12:false}).format(d);
  const hs=r=>{const st=r.slot?voStatus(r.slot):null;const b=voBadge(r);
    return`<button class="vo-hs" style="left:${r.x}%;top:${r.y}%;--ac:${r.accent}" onclick="voOpen('${r.id}')" aria-label="${esc(r.name)}">
      <span class="vo-hs-a">${voHead(r,34)}${st?`<i class="vo-dot ${st[0]}"></i>`:''}</span><span class="vo-hs-t"><b>${esc(voTitle(r))}</b><small>${esc(voSub(r))}</small></span>${b?`<span class="vo-bd">${b}</span>`:''}</button>`};
  const staff=VO_ROOMS.filter(r=>r.slot);const ti=calItems(t,t);
  let o=`<div class="vo-page">
  <div class="vo-top"><div><div class="en-k">Hualien Team Virtual Office</div><h2 class="vo-h">花蓮業務中心・虛擬辦公室</h2></div><span class="sp"></span>
    <div class="vo-env"><span>${esc(now)}</span><span class="tag">${VO_TOD[tod]}</span>${wx?`<span class="tag">${esc(wx.text)}</span>`:''}</div>
    <button class="btn" onclick="voToggle()">${I('grid',16)}切換到工作模式</button></div>
  <div class="vo-stage" data-tod="${tod}" style="aspect-ratio:${VO_W}/${VO_H}">
    <img class="vo-bg" src="${VO_IMG}" width="${VO_W}" height="${VO_H}" alt="花蓮業務中心虛擬辦公室全景" decoding="async">
    <div class="vo-layer vo-tod"></div>${fest?`<img class="vo-layer" src="${fest}" alt="">`:''}
    ${VO_ROOMS.map(hs).join('')}</div>
  <div class="vo-m">
    <div class="vo-thumb"><img src="${VO_IMG_SM}" alt="辦公室全景" loading="lazy">${VO_ROOMS.map((r,i)=>`<button class="vo-pin" style="left:${r.x}%;top:${r.y}%;background:${r.accent}" onclick="voOpen('${r.id}')" aria-label="${esc(r.name)}">${i+1}</button>`).join('')}</div>
    <div class="vo-cards">${VO_ROOMS.map((r,i)=>{const st=r.slot?voStatus(r.slot):null;const b=voBadge(r);return`<button class="vo-card" style="--ac:${r.accent}" onclick="voOpen('${r.id}')"><span class="vo-cimg"><img src="${r.img}" alt="" loading="lazy"><em>${i+1}</em>${b?`<span class="vo-bd">${b}</span>`:''}</span>
      <span class="vo-cb">${voHead(r,30)}<span class="grow"><b>${esc(r.name)}</b><small>${esc(r.slot?pName(r.slot):r.en)}</small></span></span>${st?`<span class="vo-st ${st[0]}">${esc(st[1])}</span>`:''}</button>`}).join('')}</div>
  </div>
  <div class="vo-bot">
    <div class="c vo-team"><div class="ch">團隊動態<span class="sp"></span><span class="mute">依實際任務紀錄</span></div><div class="vo-tl">${staff.map(r=>{const st=voStatus(r.slot);return`<button class="vo-tm" onclick="voOpen('${r.id}')">${avatar(r.slot,40)}<b>${esc(pName(r.slot))}</b><small class="vo-st ${st?st[0]:''}">${st?esc(st[1]):esc(r.slot==='athena'?'秘書長':GUI[r.slot].short)}</small></button>`}).join('')}</div></div>
    <div class="c vo-today"><div class="ch">今日重點<span class="sp"></span><a class="link" onclick="go('cal')">行事曆</a></div>${ti.length?ti.slice(0,4).map(i=>`<div class="row"><b class="tm">${esc(i.time||'全天')}</b><span class="bar-v" style="background:${i.color}"></span><span class="grow">${esc(i.title)}</span></div>`).join(''):'<div class="empty-s">今天沒有排定的行程</div>'}</div>
  </div></div>`;
  return o}

/* 首頁上的入口卡 */
function voDashCard(){return`<div class="vo b4" role="button" tabindex="0" onclick="go('office')" onkeydown="if(event.key==='Enter')go('office')"><div class="en-k">VIRTUAL OFFICE</div><div class="vo-t">虛擬辦公室</div><div class="mute">十一個空間，點房間直接進入各組功能</div>
  <img class="vo-dimg" src="${VO_IMG_SM}" alt="" loading="lazy"><div class="vo-f"><span class="link">進入虛擬辦公室 →</span></div></div>`}

/* 開啟網站時要不要直接進辦公室（個人偏好，不影響別人） */
function voStartRoute(){if(!location.hash&&(Prefs.get('_prefs')||{}).mode==='office')R='office'}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#mask .vo-modal'))closeModal()});
