/* ========== Hannah：課程前一晚提醒轉發 LINE 通知 ==========
   ・設定在「教育訓練組 → 課表設定」：開關、提醒時間（預設 20:00）
   ・時間到：首頁出現 Hannah 的提醒卡、鈴鐺 +1、這台裝置跳出系統通知（要先允許）
   ・按「複製並標記已轉發」後，主管和教育訓練組都會看到已轉發
   ・連結 Google 行事曆後，同步過去的課程也會在前一晚同一時間跳 Google 提醒 */
"use strict";
function rmCfg(){const c=calCfg();c.remind=Object.assign({on:true,time:'20:00',sent:{}},c.remind||{});return c.remind}
function rmWho(){return ROLE==='boss'||ROLE==='edu'}
function rmMin(){const m=String(rmCfg().time||'20:00').match(/^(\d{1,2}):(\d{2})$/);return m?(+m[1])*60+(+m[2]):1200}
function rmNowMin(){const d=new Date();return d.getHours()*60+d.getMinutes()}
function rmTomorrow(){return addDays(today(),1)}
/* 現在要提醒的：明天有課、已到提醒時間、還沒轉發 */
function rmDue(){if(!rmWho())return null;const r=rmCfg();if(!r.on)return null;const tk=rmTomorrow();
  if(rmNowMin()<rmMin())return null;const t=noticeFor(tk,true);if(!t)return null;if(r.sent[tk])return null;return{ds:tk,text:t}}
function rmMark(ds){if(!can('edu')&&ROLE!=='boss'){toast('只有教育訓練組可以標記');return}const r=rmCfg();r.sent[ds]={at:new Date().toISOString(),by:roleName(ROLE)};
  const cut=addDays(today(),-60);for(const k of Object.keys(r.sent))if(k<cut)delete r.sent[k];log('已轉發 '+ds+' 課程通知');save();render()}
async function rmCopyMark(ds){const t=noticeFor(ds,ds===rmTomorrow());if(!t){toast('這天沒有課程');return}await copy(t);if(can('edu')||ROLE==='boss')rmMark(ds)}
function rmCard(){const d=rmDue();if(!d)return'';
  return`<div class="c b12" style="border-left:4px solid ${SLOT.edu.color}"><div class="ch">${avatar('edu',34)}<span style="margin-left:10px">${esc(pName('edu'))}：明天 ${fmtD(d.ds)} 有課，LINE 通知準備好了，請轉發到群組</span><span class="sp"></span><button class="btn sm p" onclick="rmCopyMark('${d.ds}')">複製並標記已轉發</button><button class="btn sm" onclick="TAB.edu='line';TAB.eduM='${d.ds.slice(0,7)}';go('edu')">看通知</button></div><pre class="rm-pre">${esc(d.text)}</pre></div>`}
function rmSentTag(ds){const s=rmCfg().sent[ds];return s?`<span class="tag ok">已轉發 ${new Date(s.at).toLocaleTimeString('zh-TW',{hour12:false,hour:'2-digit',minute:'2-digit'})}</span>`:''}
function rmSettings(ed){const r=rmCfg();const perm=typeof Notification==='undefined'?'unsupported':Notification.permission;
  return`<div class="card" style="margin-bottom:16px"><h3>${avatar('edu',30)}<span class="ttl">課程前一晚提醒</span></h3>
  <p class="mute" style="margin-top:0">明天有課的話，到了設定的時間，${esc(pName('edu'))} 會在首頁提醒你把 LINE 通知轉發到群組。主管和教育訓練組負責人都看得到，誰轉發了另一個人也會知道。</p>
  <div class="bar" style="margin:0"><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" ${r.on?'checked':''} ${ed?'':'disabled'} onchange="rmCfg().on=this.checked;save();render()"> 開啟提醒</label>
  提醒時間 <input type="time" value="${esc(r.time)}" ${ed?'':'disabled'} onchange="rmCfg().time=this.value||'20:00';save();render()" style="width:120px">
  <span class="sp"></span>${perm==='granted'?'<span class="tag ok">這台裝置會跳出通知</span>':perm==='denied'?'<span class="mute">這台裝置已封鎖通知，要到瀏覽器設定打開</span>':perm==='unsupported'?'':'<button class="btn sm" onclick="rmAskPerm()">允許這台裝置跳出通知</button>'}</div>
  <p class="mute" style="margin-bottom:0">網站要開著（分頁在背景也可以）才會跳通知。${typeof gcalOn==='function'&&gcalOn()?'已連結 Google 行事曆：同步過去的課程也會在同一時間跳 Google 提醒，網站沒開也收得到。':'連結 Google 行事曆後，網站沒開也能收到提醒。'}</p></div>`}
async function rmAskPerm(){if(typeof Notification==='undefined')return;const p=await Notification.requestPermission();toast(p==='granted'?'已允許通知':'沒有允許通知');render()}
/* 時間到時跳一次系統通知 */
function rmTick(){try{const d=rmDue();if(!d)return;const k='hl_rm_notified_'+d.ds;if(localStorage.getItem(k))return;localStorage.setItem(k,'1');
  if(typeof Notification!=='undefined'&&Notification.permission==='granted'){const n=new Notification(pName('edu')+'：明天有課，記得轉發 LINE 通知',{body:d.text.split('\n').slice(1,5).join('\n'),tag:'hl-remind-'+d.ds});n.onclick=()=>{window.focus();TAB.edu='line';TAB.eduM=d.ds.slice(0,7);go('edu');n.close()}}
  if(R==='dash')render()}catch(e){console.warn(e)}}
setInterval(rmTick,60*1000);setTimeout(rmTick,3000);
/* Google 行事曆提醒：課程開始前幾分鐘 = 前一天的提醒時間 */
function rmGcalMinutes(c){const r=rmCfg();if(!r.on)return null;const t=typeof gcalTime==='function'?gcalTime(c.time):null;const start=t?(+t.s.slice(0,2))*60+(+t.s.slice(3)):0;return start+(1440-rmMin())}
