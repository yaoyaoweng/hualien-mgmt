/* ========== Google 行事曆「公勝花蓮」串接 ==========
   透過主管自己帳號部署的 Google Apps Script 網頁應用程式讀寫行事曆：
   ・讀：行事曆頁、首頁「今日行程」顯示 Google 上的行程
   ・寫：主管跟秘書長說、並按過確認的行程，寫進主管自己的主要行事曆（見 athena-say.js）
   ・寫：教育訓練組月課表的課程自動同步到 Google（只動本系統建立的事件，不會碰你手動建立的行程） */
"use strict";
const GCAL_TZ='Asia/Taipei',GCAL_SV=4,GCAL_WV=3; /* 程式版本：4 起可以挑選主管帳號裡的其他行事曆來看；3 起把主管確認過的行程寫進主管自己的主要行事曆（「公勝行事曆」是公司的，主管只能看） */
function gcfg(){S.settings.gcal=Object.assign({url:'',key:'',calName:'公勝花蓮'},S.settings.gcal||{});return S.settings.gcal}
function gcalOn(){const g=gcfg();return!!(g.url&&g.key)}
const GC={months:{},loading:{},err:'',last:''};const GB={months:{},loading:{},err:''};

function gbcfg(){return Object.assign({key:'',calName:'公勝行事曆',extra:['公勝教育訓練']},(typeof Prefs!=='undefined'&&Prefs.get('_gcal_boss'))||{})}
function gbExtra(){return JSON.stringify(gbcfg().extra||[])}
function gbOn(){return ROLE==='boss'&&gcalOn()&&!!gbcfg().key}
async function gcalCall(action,body,q,asBoss){const g={...gcfg()};if(!gcalOn())throw new Error('尚未設定 Google 行事曆');if(asBoss){g.key=gbcfg().key;q={...(q||{}),which:'boss'}}
  let r;
  if(body){r=await fetch(g.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...body,action,key:g.key})})}
  else{r=await fetch(g.url+(g.url.includes('?')?'&':'?')+new URLSearchParams({action,key:g.key,...(q||{})}))}
  if(!r.ok)throw new Error('Google 連線失敗（'+r.status+'）');
  let j;try{j=await r.json()}catch(e){throw new Error('Google 回覆格式不正確，請確認部署時「誰可以存取」選了「所有人」')}
  if(!j.ok)throw new Error(j.error==='key'?'金鑰不符，請重新產生程式碼並部署':j.error||'Google 回覆錯誤');
  return j}

/* --- 讀取 --- */
function gcalLoadMonth(m,force){if(!gcalOn()||GC.loading[m]||(!force&&GC.months[m]))return;GC.loading[m]=true;
  const dim=new Date(+m.slice(0,4),+m.slice(5),0).getDate();
  gcalCall('list',null,{from:m+'-01',to:m+'-'+pad(dim)}).then(j=>{GC.months[m]=j.events||[];GC.err='';GC.calTitle=j.cal||''}).catch(e=>{GC.err=e.message;GC.months[m]=GC.months[m]||[]}).finally(()=>{delete GC.loading[m];if(R==='cal'||R==='dash')render()})}
function gbLoadMonth(m){if(!gbOn()||GB.loading[m]||GB.months[m])return;GB.loading[m]=true;const dim=new Date(+m.slice(0,4),+m.slice(5),0).getDate();
  gcalCall('list',null,{from:m+'-01',to:m+'-'+pad(dim),own:1,extra:gbExtra()},true).then(j=>{GB.months[m]=j.events||[];GB.err='';GB.old=!j.x;GB.miss=j.miss||[]/* 舊版程式不會回傳 x */}).catch(e=>{GB.err=e.message;GB.months[m]=GB.months[m]||[]}).finally(()=>{delete GB.loading[m];if(R==='cal'||R==='dash'||R==='boss')render()})}
/* 公司的「公勝行事曆」（boss）與主管自己的行事曆（own）：平台上只有單位主管看得到 */
function gbItems(from,to){const L=[];if(!gbOn())return L;
  for(let m=from.slice(0,7);m<=to.slice(0,7);m=shiftM(m,1)){gbLoadMonth(m);
    for(const e of GB.months[m]||[]){if(e.src&&R!=='cal')continue;/* 另外挑選的行事曆只在行事曆頁顯示 */let d=e.date;const end=e.endDate||e.date;
      while(d<=end){if(d>=from&&d<=to&&d.slice(0,7)===m)L.push({date:d,time:e.allDay?'':e.start,title:e.title,kind:'主管行程',cat:e.own?'own':e.src?'x:'+e.src:'boss',color:e.own?'#2F7D6B':e.src?gbColor(e.src):'#8A63A8',go:`gcalOpen('${d}')`});d=addDays(d,1)}}}
  return L}
function gbColor(n){const C=['#B7791F','#3B8EA5','#A8577E','#6B7A2F','#5B6BB5','#8C5A3C'];return C[Math.max(0,(gbcfg().extra||[]).indexOf(n))%C.length]}
/* 挑選主管帳號裡的其他行事曆 */
async function gbPickCals(){if(!gbOn())return;let j;toast('讀取你的行事曆清單…');try{const p=await gcalCall('ping',null,null,true);if((p.v||1)<4){gcalUpdate();return}j=await gcalCall('cals',null,null,true)}catch(e){toast(e.message,5000);return}
  const cur=gbcfg().extra||[],L=[...new Set([...(j.cals||[]),...cur])].filter(n=>n!==gcfg().calName&&n!==gbcfg().calName);
  modal(`<h2>選擇其他 Google 行事曆</h2><p class="mute" style="margin-top:0">只讀取，平台上只有你看得到。加入後會出現在左邊的勾選清單。</p><div class="calx">${L.map((n,i)=>`<label><input type="checkbox" data-i="${i}"${cur.includes(n)?' checked':''}><span class="grow">${esc(n)}</span></label>`).join('')||'<div class="empty-s">沒有其他行事曆</div>'}</div><div class="acts"><button class="btn" data-x="c">取消</button><button class="btn p" data-x="ok">儲存</button></div>`,m=>{
    m.querySelector('[data-x=c]').onclick=closeModal;m.querySelector('[data-x=ok]').onclick=async e=>{e.target.disabled=true;const extra=[...m.querySelectorAll('input:checked')].map(x=>L[+x.dataset.i]);
      try{await Prefs.put('_gcal_boss',{...gbcfg(),extra});GB.months={};SAY.cache={};closeModal();render()}catch(err){e.target.disabled=false;toast('沒有存成功：'+err.message,4500)}}})}
function gcalItems(from,to){const L=gbItems(from,to);if(!gcalOn())return L;
  for(let m=from.slice(0,7);m<=to.slice(0,7);m=shiftM(m,1)){gcalLoadMonth(m);
    for(const e of GC.months[m]||[]){if(e.hl)continue;/* 本系統同步上去的課程，已用「課程」顯示 */
      let d=e.date;const end=e.endDate||e.date;
      while(d<=end){if(d>=from&&d<=to&&d.slice(0,7)===m)L.push({date:d,time:e.allDay?'':e.start,title:e.title,kind:'Google',color:'#4C6E9E',go:`gcalOpen('${d}')`});d=addDays(d,1)}}}
  return L}
function gcalOpen(d){window.open('https://calendar.google.com/calendar/r'+(/^\d{4}-\d{2}-\d{2}$/.test(d||'')?'/day/'+d.replace(/-0?/g,'/'):''),'_blank','noopener')}

/* --- 寫入（課程同步） --- */
function gcalTime(t){const m=String(t||'').match(/(\d{1,2}):(\d{2})(?:\s*[–\-~～]\s*(\d{1,2}):(\d{2}))?/);if(!m)return null;
  const s=pad(+m[1])+':'+m[2];let e;if(m[3])e=pad(+m[3])+':'+m[4];else{const x=(+m[1])*60+(+m[2])+60;e=pad(Math.floor(x/60)%24)+':'+pad(x%60)}return{s,e}}
function gcalCourseItems(from,to){return S.edu.courses.filter(c=>c.date>=from&&c.date<=to&&c.status!=='已取消'&&!calHolidays()[c.date]&&(c.topic||c.teacher)).map(c=>{const t=gcalTime(c.time);const host=hostOf(c);
  const first=dayCourses(c.date).filter(x=>filledC(x)&&x.status!=='已取消')[0]===c;const nt=first?noticeFor(c.date,true):'';
  return{hlid:c.id,date:c.date,start:t?t.s:'',end:t?t.e:'',rem:typeof rmGcalMinutes==='function'?rmGcalMinutes(c):null,title:'【課程】'+catTopic(c)+(c.teacher?'｜'+c.teacher:''),loc:c.venue||c.place||'',
    desc:[c.teacher&&'講師：'+c.teacher,host&&'主持：'+host,c.venue&&'主場：'+c.venue,c.time&&'時間：'+c.time,'（由花蓮營運平台・教育訓練組同步，請在平台修改）',nt&&'\n—— 前一晚轉發到 LINE 群組 ——\n'+nt].filter(Boolean).join('\n')}})}
async function gcalSync(from,to,quiet){if(!gcalOn()){if(!quiet)gcalSetup();return}
  if(!can('edu')){if(!quiet)toast('只有教育訓練組可以同步課程');return}
  GC.syncing=true;if(!quiet)toast('正在同步到 Google 行事曆…');
  try{const j=await gcalCall('sync',{from,to,items:gcalCourseItems(from,to)});GC.last=new Date().toISOString();GC.err='';
    for(let m=from.slice(0,7);m<=to.slice(0,7);m=shiftM(m,1))delete GC.months[m];
    if(!quiet)toast(`已同步：新增 ${j.created}、更新 ${j.updated}、移除 ${j.deleted}`,3500)}
  catch(e){GC.err=e.message;toast('同步失敗：'+e.message,4000)}
  finally{GC.syncing=false;if(R==='edu'||R==='cal')render()}}
function gcalSyncMonth(m){const dim=new Date(+m.slice(0,4),+m.slice(5),0).getDate();return gcalSync(m+'-01',m+'-'+pad(dim))}
function gcalSyncYear(y){return gcalSync(y+'-01-01',y+'-12-31')}
/* 課表一有修改，3 秒後自動同步那個月 */
const gq={ms:new Set(),t:0};
function gcalQueue(ds){if(!gcalOn()||!ds||!can('edu'))return;gq.ms.add(ds.slice(0,7));clearTimeout(gq.t);
  gq.t=setTimeout(async()=>{const ms=[...gq.ms].sort();gq.ms.clear();for(const m of ms){const dim=new Date(+m.slice(0,4),+m.slice(5),0).getDate();await gcalSync(m+'-01',m+'-'+pad(dim),true)}},3000)}
function gcalStatus(){if(!gcalOn())return'';return GC.syncing?'同步中…':GC.err?`<span class="warn-t">Google 同步失敗：${esc(GC.err)}</span>`:GC.last?'已同步到 Google 行事曆 '+new Date(GC.last).toLocaleTimeString('zh-TW',{hour12:false,hour:'2-digit',minute:'2-digit'}):'修改後會自動同步到 Google 行事曆'}

/* --- 主管設定 --- */
function gcalScript(key,name,bkey,bname){return`/* 花蓮營運平台 ⇄ Google 行事曆「${name}」
   這段程式在你自己的 Google 帳號執行，只會讀寫「${name}」這個行事曆；
   「${bname}」只讀取，你在平台上另外挑選的行事曆也只讀取；你自己的主要行事曆會讀取，並加入你在平台上按過確認的行程，也只能刪除這樣加入的行程。
   這兩個都只有單位主管本人的金鑰能用。 */
const CAL_NAME=${JSON.stringify(name)};
const KEY=${JSON.stringify(key)};
const BOSS_CAL=${JSON.stringify(bname)};
const BOSS_KEY=${JSON.stringify(bkey)};
const TZ='${GCAL_TZ}';
function cal_(n){n=n||CAL_NAME;const c=CalendarApp.getCalendarsByName(n)[0];if(!c)throw new Error('找不到行事曆：'+n);return c}
function out_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function d_(s,t){return new Date(s+'T'+(t||'00:00')+':00+08:00')}
function f_(d,p){return Utilities.formatDate(d,TZ,p)}
function doGet(e){try{const p=e.parameter;const boss=!!BOSS_KEY&&p.key===BOSS_KEY;if(p.key!==KEY&&!boss)return out_({ok:false,error:'key'});
  const isB=boss&&p.which==='boss';const c=isB?cal_(BOSS_CAL):cal_();if(p.action==='ping')return out_({ok:true,cal:c.getName(),v:${GCAL_SV},own:isB?CalendarApp.getDefaultCalendar().getName():''});
  if(p.action==='cals'){if(!isB)return out_({ok:false,error:'key'});const me=CalendarApp.getDefaultCalendar().getId();return out_({ok:true,cals:CalendarApp.getAllCalendars().filter(k=>k.getId()!==me).map(k=>k.getName())})}
  const get=(k,own)=>k.getEvents(d_(p.from),new Date(d_(p.to).getTime()+864e5)).map(ev=>row_(ev,own));const more=[],miss=[];if(isB&&p.extra)JSON.parse(p.extra).slice(0,12).forEach(n=>{const k=CalendarApp.getCalendarsByName(n)[0];if(!k){miss.push(n);return}get(k,false).forEach(r=>{r.src=n;more.push(r)})});const mine=isB&&p.own?CalendarApp.getDefaultCalendar():null;
  return out_({ok:true,x:1,miss,cal:c.getName(),events:(mine&&mine.getId()===c.getId()?[]:get(c,false)).concat(mine?get(mine,true):[],more)})}
  catch(err){return out_({ok:false,error:String(err.message||err)})}}
function row_(ev,own){const ad=ev.isAllDayEvent();const s=ad?ev.getAllDayStartDate():ev.getStartTime();const en=ad?new Date(ev.getAllDayEndDate().getTime()-864e5):ev.getEndTime();
  return{own,title:ev.getTitle(),date:f_(s,'yyyy-MM-dd'),endDate:f_(en,'yyyy-MM-dd'),start:ad?'':f_(s,'HH:mm'),end:ad?'':f_(en,'HH:mm'),allDay:ad,loc:ev.getLocation(),hl:ev.getTag('hlid')||''}}
function doPost(e){const lock=LockService.getScriptLock();lock.waitLock(30000);try{const b=JSON.parse(e.postData.contents);if(b.key!==KEY&&!(BOSS_KEY&&b.key===BOSS_KEY))return out_({ok:false,error:'key'});
  if(b.action==='bossAdd'||b.action==='bossDel'){if(!BOSS_KEY||b.key!==BOSS_KEY)return out_({ok:false,error:'key'});const bc=CalendarApp.getDefaultCalendar();
    if(b.action==='bossDel'){const ev=bc.getEventById(b.id);if(!ev||!ev.getTag('hlbid'))return out_({ok:false,error:'找不到這個行程，可能已經刪除'});ev.deleteEvent();return out_({ok:true})}
    if(!b.title||!b.date||!b.rid)return out_({ok:false,error:'行程資料不完整'});
    bc.getEvents(d_(b.date),new Date(d_(b.date).getTime()+864e5)).forEach(ev=>{if(ev.getTag('hlbid')===b.rid)ev.deleteEvent()});
    const op={location:b.loc||''};const ed=b.endDate||b.date;
    const ev=b.start?bc.createEvent(b.title,d_(b.date,b.start),d_(ed,b.end),op):ed>b.date?bc.createAllDayEvent(b.title,d_(b.date),new Date(d_(ed).getTime()+864e5),op):bc.createAllDayEvent(b.title,d_(b.date),op);
    ev.setTag('hlbid',b.rid);return out_({ok:true,id:ev.getId()})}
  if(b.action!=='sync')return out_({ok:false,error:'unknown action'});
  const c=cal_();const have={};
  c.getEvents(d_(b.from),new Date(d_(b.to).getTime()+864e5)).forEach(ev=>{const id=ev.getTag('hlid');if(id){if(have[id])ev.deleteEvent();else have[id]=ev}});
  let created=0,updated=0,deleted=0;const keep={};
  (b.items||[]).forEach(it=>{keep[it.hlid]=1;let ev=have[it.hlid];const timed=!!it.start;
    if(ev&&ev.isAllDayEvent()===timed){ev.deleteEvent();ev=null}
    const rem_=()=>{if(it.rem==null)return false;const pr=ev.getPopupReminders();if(pr.length===1&&pr[0]===it.rem)return false;ev.removeAllReminders();ev.addPopupReminder(it.rem);return true};
    if(!ev){ev=timed?c.createEvent(it.title,d_(it.date,it.start),d_(it.date,it.end),{location:it.loc,description:it.desc}):c.createAllDayEvent(it.title,d_(it.date),{location:it.loc,description:it.desc});ev.setTag('hlid',it.hlid);rem_();created++;return}
    let ch=rem_();
    if(ev.getTitle()!==it.title){ev.setTitle(it.title);ch=true}
    if(ev.getLocation()!==it.loc){ev.setLocation(it.loc);ch=true}
    if(ev.getDescription()!==it.desc){ev.setDescription(it.desc);ch=true}
    if(timed){const s=d_(it.date,it.start),en=d_(it.date,it.end);if(ev.getStartTime().getTime()!==s.getTime()||ev.getEndTime().getTime()!==en.getTime()){ev.setTime(s,en);ch=true}}
    else if(f_(ev.getAllDayStartDate(),'yyyy-MM-dd')!==it.date){ev.setAllDayDate(d_(it.date));ch=true}
    if(ch)updated++});
  Object.keys(have).forEach(id=>{if(!keep[id]){have[id].deleteEvent();deleted++}});
  return out_({ok:true,created,updated,deleted})}
  catch(err){return out_({ok:false,error:String(err.message||err)})}finally{lock.releaseLock()}}
`}
function gcalSetup(){if(ROLE!=='boss'){toast('請單位主管到「設定」連結 Google 行事曆');return}
  const g=gcfg();const rk=()=>Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,'0')).join('');const key=g.key||rk();const gb=gbcfg();const bkey=gb.key||rk();
  modal(`<h2>連結 Google 行事曆</h2>
  <p class="mute" style="margin-top:0">只要做一次。要用擁有「${esc(g.calName)}」行事曆的 Google 帳號操作。</p>
  <label class="f"><span>團隊行事曆（大家看得到，課程會同步過去）</span><input id="gcName" value="${esc(g.calName)}"></label>
  <label class="f"><span>主管行事曆（只讀取，平台上只有你看得到；跟秘書長說的行程會排進你自己的 Google 行事曆）</span><input id="gbName" value="${esc(gb.calName)}"></label>
  <ol class="steps">
  <li>按下面「複製程式碼」。</li>
  <li>打開 <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com 新專案</a>，把裡面原本的字全部刪掉，貼上程式碼，按上方💾儲存。</li>
  <li>右上角「部署」→「新增部署作業」→ 左邊齒輪選「網頁應用程式」。</li>
  <li>「執行身分」選<b>我</b>，「誰可以存取」選<b>所有人</b>，按「部署」。</li>
  <li>跳出授權時按「授權存取」→ 選你的帳號。若看到「Google 尚未驗證這個應用程式」，按「進階」→「前往（不安全）」→「允許」。這是你自己寫的程式，所以 Google 會這樣提醒。</li>
  <li>複製「網頁應用程式網址」（https://script.google.com/macros/s/…/exec），貼到下面，按「測試並儲存」。</li>
  </ol>
  <div class="bar"><button class="btn gold" id="gcCopy">複製程式碼</button></div>
  <label class="f"><span>網頁應用程式網址</span><input id="gcUrl" value="${esc(g.url)}" placeholder="https://script.google.com/macros/s/…/exec"></label>
  <div class="acts">${gcalOn()?'<button class="btn danger-t" id="gcOff">取消連結</button><span class="sp"></span>':''}<button class="btn" data-x="c">取消</button><button class="btn p" id="gcSave">測試並儲存</button></div>`,m=>{
    m.querySelector('[data-x=c]').onclick=closeModal;
    m.querySelector('#gcCopy').onclick=()=>copy(gcalScript(key,$('#gcName').value.trim()||'公勝花蓮',$('#gbName').value.trim()?bkey:'',$('#gbName').value.trim()));
    const off=m.querySelector('#gcOff');if(off)off.onclick=()=>{Object.assign(gcfg(),{url:'',key:''});GC.months={};save();closeModal();render();toast('已取消連結')};
    m.querySelector('#gcSave').onclick=async()=>{const url=$('#gcUrl').value.trim();const name=$('#gcName').value.trim()||'公勝花蓮';
      if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)){toast('網址要像 https://script.google.com/macros/s/…/exec');return}
      const old={...gcfg()};Object.assign(gcfg(),{url,key,calName:name});
      try{const j=await gcalCall('ping');GC.months={};GC.err='';save();
        const bn=$('#gbName').value.trim();let bmsg='';
        if(bn){const prev=gbcfg();await Prefs.put('_gcal_boss',{...prev,key:bkey,calName:bn});
          try{const jb=await gcalCall('ping',null,null,true);GB.months={};GB.err='';bmsg='、主管行事曆「'+jb.cal+'」'}
          catch(e){await Prefs.put('_gcal_boss',prev.key?prev:{key:'',calName:bn});toast('團隊行事曆已連結；主管行事曆失敗：'+e.message+'（請確認貼的是最新複製的程式碼）',6000);closeModal();render();return}}
        else{await Prefs.put('_gcal_boss',{key:'',calName:''});GB.months={}}
        closeModal();log('連結 Google 行事曆 '+j.cal);render();toast('已連結 Google 行事曆「'+j.cal+'」'+bmsg,4000)}
      catch(e){Object.assign(gcfg(),old);toast(e.message,5000)}}})}
/* 已連結過的人更新程式碼：網址和金鑰都不變 */
function gcalUpdate(){if(ROLE!=='boss'||!gbOn()){gcalSetup();return}const g=gcfg(),gb=gbcfg();
  modal(`<h2>更新行事曆程式</h2><p class="mute" style="margin-top:0">做一次就好，大約 3 分鐘。更新後，跟秘書長說的行程按確認就會直接排進你自己的 Google 行事曆；行事曆頁也能顯示「個人」和你挑選的其他行事曆，只讀取，只有你看得到。請用當初連結的 Google 帳號、在電腦上操作。</p>
  <ol class="steps"><li>按下面「複製新程式碼」。</li>
  <li>打開 <a href="https://script.google.com/home" target="_blank" rel="noopener">script.google.com</a>，點進當初建立的行事曆專案，把裡面的字全部刪掉，貼上新程式碼，按上方💾儲存。</li>
  <li>右上角「部署」→「管理部署作業」→ 按✏️鉛筆 →「版本」選<b>「新版本」</b>→ 按「部署」。如果要求授權，跟第一次一樣按允許。</li>
  <li>回到這裡按「檢查」。網址不用改。</li></ol>
  <div class="bar"><button class="btn gold" id="guCopy">複製新程式碼</button></div>
  <div class="acts"><button class="btn" data-x="c">關閉</button><button class="btn p" id="guChk">檢查</button></div>`,m=>{
    m.querySelector('[data-x=c]').onclick=closeModal;m.querySelector('#guCopy').onclick=()=>copy(gcalScript(g.key,g.calName,gb.key,gb.calName));
    m.querySelector('#guChk').onclick=async e=>{const b=e.target;b.disabled=true;try{const j=await gcalCall('ping',null,null,true);if((j.v||1)>=GCAL_SV){SAY.ver=j.v;SAY.cache={};GB.months={};closeModal();render();toast('更新好了，跟秘書長說的行程會直接排進去，也看得到其他行事曆了',4500)}else toast('還是舊版本：請確認第 3 步有選「新版本」再部署',5000)}catch(err){toast(err.message,6000)}finally{b.disabled=false}}})}
function gcalSettingsCard(){if(ROLE!=='boss')return'';const g=gcfg();
  return`<div class="card gold-b"><h3><span class="ttl">Google 行事曆</span></h3><p class="mute" style="margin-top:0">${gcalOn()?`已連結「${esc(g.calName)}」。行事曆頁會顯示 Google 上的行程，教育訓練組的課程會自動同步過去。${gbOn()?`主管行事曆「${esc(gbcfg().calName)}」也已連結，只有你看得到。`:''}`:`連結「${esc(g.calName)}」後，行事曆頁會顯示 Google 上的行程，教育訓練組排的課程也會自動同步到 Google。`}</p><div class="bar" style="margin:0"><button class="btn${gcalOn()?'':' gold'}" onclick="gcalSetup()">${gcalOn()?'重新設定':'連結 Google 行事曆'}</button>${gbOn()?'<button class="btn" onclick="gcalUpdate()">更新行事曆程式</button>':''}${gcalOn()&&can('edu')?`<button class="btn" onclick="gcalSyncYear('${ym().slice(0,4)}')">同步今年全部課程</button><button class="btn" onclick="gcalSyncYear('${+ym().slice(0,4)+1}')">同步明年全部課程</button>`:''}</div></div>`}
