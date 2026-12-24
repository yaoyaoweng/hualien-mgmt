/* ========== 秘書長：出差請款提醒（出差結束後兩個月內要送出） ==========
   ・只有單位主管本人看得到；紀錄存在個人設定（user_settings），不寫進團隊資料
   ・來源：Google「主管行事曆」與團隊行事曆，加上自己手動新增的出差
     - 行程名稱有「出差」→ 直接當成出差
     - 地點或名稱看起來在外縣市 → 公司行事曆不一定每場都去，先問「這是你的出差嗎？」
   ・出差結束隔天開始提醒，期限前 14 天加強，過期標紅；按「已送出」後停止
   ・紀錄 recs：{id,start,end,title,st}　st＝yes（是出差，還沒請款）／sent（已送出）／no（不是出差或不用請款） */
"use strict";
const TC_SLOT='_tripclaim',TC_SINCE='2026-12-24',TC_MONTHS=2,TC_SOON=14; /* TC_SINCE：功能上線日，那天以前就過期的舊行程不追 */
const TC_AWAY=/台北|臺北|新北|板橋|南港|松山|基隆|宜蘭|羅東|桃園|中壢|新竹|竹北|苗栗|台中|臺中|麗寶|彰化|南投|雲林|斗六|嘉義|台南|臺南|高雄|左營|屏東|墾丁|台東|臺東|澎湖|金門|馬祖|澳門|香港|上海|北京|深圳|日本|東京|大阪|韓國|首爾|新加坡|泰國|曼谷|越南|馬來西亞/;
const TC_HERE=/花蓮|連線|線上|視訊|直播/,TC_ROOM=/會議室|教室|辦公室|本處|zoom|meet|https?:/i;
const TCG={ev:[],key:'',at:0,busy:false,err:''};
function tcRecs(slot=TC_SLOT){const p=Prefs.get(slot);return(p&&Array.isArray(p.recs))?p.recs:[]}
function tcAddMonths(ds,n){const[y,m,d]=ds.split('-').map(Number);const last=new Date(y,m-1+n+1,0).getDate();return iso(new Date(y,m-1+n,Math.min(d,last)))}
function tcDeadline(end){return tcAddMonths(end,TC_MONTHS)}
function tcDays(a,b){return Math.round((new Date(b+'T00:00')-new Date(a+'T00:00'))/864e5)}
function tcSpan(x){return x.start===x.end?fmtD(x.start):fmtD(x.start)+'–'+fmtD(x.end)}
function tcLap(a,b){return a.start<=b.end&&b.start<=a.end}
function tcSame(a,b){return a.title===b.title&&tcLap(a,b)}
/* 讀行事曆：一次讀整段期間，每小時更新；失敗 10 分鐘後再試 */
function tcFrom(){const a=tcAddMonths(TC_SINCE,-TC_MONTHS),b=tcAddMonths(today(),-12);return a>b?a:b}
function tcLoad(force){if(ROLE!=='boss'||!gcalOn()||TCG.busy)return;const key=[gcfg().url,gbcfg().key,today()].join('|');
  if(!force&&TCG.key===key&&Date.now()-TCG.at<(TCG.err?6e5:36e5))return;
  TCG.busy=true;const q={from:tcFrom(),to:today(),own:1};
  Promise.allSettled([gcalCall('list',null,q),gbOn()?gcalCall('list',null,q,true):Promise.resolve({events:[]})]).then(rs=>{
    const bad=rs.find(r=>r.status==='rejected');TCG.err=bad?bad.reason.message:'';
    const ev=rs.flatMap((r,i)=>r.status==='fulfilled'?(r.value.events||[]).filter(e=>!e.own||String(e.title).includes('出差')).map(e=>i?{...e,boss:true}:e)/* 自己行事曆裡的私人行程不列入，只看寫明出差的 */:[]);if(!bad||ev.length)TCG.ev=ev;
    TCG.key=key;TCG.at=Date.now()}).finally(()=>{TCG.busy=false;tcRefresh();tcTick();acTick()})}
/* 出差請款單分頁裡有正在填的表單，只更新清單，不重畫整頁 */
function tcRefresh(){if(R==='dash')render();else{const b=$('#tcBox');if(b)b.innerHTML=tcInner();const a=$('#acBox');if(a)a.innerHTML=acInner()}}
function tcAway(e){const tx=e.title+' '+(e.loc||'');return!TC_HERE.test(tx)&&(TC_AWAY.test(tx)||(!!e.loc&&!TC_ROOM.test(e.loc)))}
/* 行事曆事件 → 行程：兩本行事曆重複的、連續幾天同名的，併成一趟 */
function tcCal(){const L=[];if(ROLE!=='boss'||!gcalOn())return L;
  for(const e of TCG.ev){if(e.hl||!e.title||!e.date)continue;let end=e.endDate||e.date;if(!e.allDay&&e.end==='00:00'&&end>e.date)end=addDays(end,-1);
    if(/請款|取消/.test(e.title)||mlIs(e))continue;
    const sure=e.title.includes('出差'),away=tcAway(e);
    if(sure||away)L.push({start:e.date,end,title:e.title.trim(),loc:e.loc||'',sure})}
  L.sort((a,b)=>a.start.localeCompare(b.start)||b.end.localeCompare(a.end));const out=[];
  for(const x of L){const p=out.find(o=>o.title===x.title&&x.start<=addDays(o.end,1));
    if(p){if(x.end>p.end)p.end=x.end;p.sure=p.sure||x.sure;p.loc=p.loc||x.loc}else out.push(x)}
  return out}
/* → {due:還沒請款, later:還沒結束, ask:要問的, done:已處理} */
function tcState(){const r={due:[],later:[],ask:[],done:[]};if(ROLE!=='boss')return r;const t=today(),cal=tcCal(),recs=tcRecs(),L=[];
  for(const x of recs){if(x.st!=='yes'){r.done.push(x);continue}const c=cal.find(c=>c.title===x.title&&tcLap(c,x));L.push(c?{...x,start:c.start,end:c.end}:x)}
  for(const c of cal){if(recs.some(x=>tcSame(x,c))||tcDeadline(c.end)<TC_SINCE)continue;if(c.sure)L.push(c);else if(c.end<t)r.ask.push(c)}
  for(const x of L){const dl=tcDeadline(x.end),left=tcDays(t,dl);(x.end<t?r.due:r.later).push({...x,dl,left,lv:left<0?'over':left<=TC_SOON?'soon':''})}
  r.due.sort((a,b)=>a.dl.localeCompare(b.dl));r.ask.sort((a,b)=>a.end.localeCompare(b.end));r.done.sort((a,b)=>b.end.localeCompare(a.end));return r}
function tcAlert(){return ROLE==='boss'?tcState().due.length:0}
/* 存檔前先讀雲端最新一份，避免蓋掉別台裝置的紀錄 */
async function tcMut(fn,slot=TC_SLOT){if(ROLE!=='boss')return false;
  try{if(CLOUD&&ME){const a=await Cloud.getSettings();if(a[slot])Prefs.data[slot]=a[slot]}
    const recs=tcRecs(slot).map(x=>({...x}));fn(recs);await Prefs.put(slot,{recs});return true}
  catch(e){toast('沒有存成功：'+(e.message||'請檢查網路')+'，請再試一次',4000);return false}
  finally{tcRefresh()}}
function tcPut(recs,x,st){const o=recs.find(r=>x.id?r.id===x.id:tcSame(r,x));const v={start:x.start,end:x.end,title:x.title,st,at:new Date().toISOString()};if(o)Object.assign(o,v);else recs.push({id:uid(),...v})}
let TC_SHOW=[];/* 畫面上那幾列，按鈕用編號對回來 */
function tcTag(x){return x.lv==='over'?`<span class="tag bad">已過期 ${-x.left} 天</span>`:x.left===0?'<span class="tag bad">今天到期</span>':x.lv==='soon'?`<span class="tag bad">剩 ${x.left} 天</span>`:`<span class="tag">剩 ${x.left} 天</span>`}
function tcRow(x){const i=TC_SHOW.push(x)-1;
  return`<div class="row" style="flex-wrap:wrap"><span class="grow" style="min-width:200px"><b>${esc(x.title)}</b><br><span class="mute">${tcSpan(x)} 出差・最晚 ${x.dl.slice(0,4)}/${fmtD(x.dl)} 送出</span></span>${tcTag(x)}<button class="btn sm p" onclick="tcFill(${i})">填請款單</button><button class="btn sm" onclick="tcSent(${i})">已送出</button><button class="btn sm" onclick="tcNo(${i})">不用請款</button></div>`}
async function tcSent(i){const x=TC_SHOW[i];if(x&&await tcMut(r=>tcPut(r,x,'sent')))toast('已記錄送出，不再提醒這趟')}
async function tcNo(i){const x=TC_SHOW[i];if(x&&await tcMut(r=>tcPut(r,x,'no')))toast('好，這趟不提醒')}
async function tcUndo(id){await tcMut(r=>{const x=r.find(a=>a.id===id);if(!x)return;if(x.st==='sent')x.st='yes';else r.splice(r.indexOf(x),1)})}
function tcFill(i){const x=TC_SHOW[i];if(!x)return;TAB.tcTrip={s:x.start,e:x.end,t:x.title};TAB.boss='tclaim';go('boss');setTimeout(()=>{const f=$('iframe.toolf');if(f)f.scrollIntoView({behavior:'smooth',block:'start'})},400)}
/* 帶進出差請款單的內容；表單載入後就清掉，之後重畫不會再帶 */
function tcHash(){const x=TAB.tcTrip;if(!x)return'';setTimeout(()=>{if(TAB.tcTrip===x)TAB.tcTrip=null},4000);return'#trip='+encodeURIComponent(JSON.stringify(x))}
function tcAskBar(n){return`<div class="row" style="flex-wrap:wrap"><span class="grow" style="min-width:200px">行事曆上有 <b>${n}</b> 個外縣市行程，哪些是你去出差的？</span><button class="btn sm gold" onclick="tcAsk()">勾選</button></div>`}
/* 首頁卡片 */
function tcCard(){if(ROLE!=='boss')return'';tcLoad();TC_SHOW=[];const s=tcState();if(!s.due.length&&!s.ask.length)return'';
  const hot=s.due.some(x=>x.lv),over=s.due.some(x=>x.lv==='over');
  return`<div class="c b12" style="border-left:4px solid ${over?'#793E49':hot?'#A67D5D':SLOT.athena.color}"><div class="ch">${avatar('athena',34)}<span style="margin-left:10px">${esc(pName('athena'))}：${s.due.length?`${s.due.length} 趟出差還沒請款${over?'，有的已經過期':hot?'，期限快到了':''}`:'確認一下出差行程，我才能提醒你請款'}</span><span class="sp"></span><a class="link" style="white-space:nowrap" onclick="TAB.boss='tclaim';go('boss')">全部</a></div>${s.due.slice(0,4).map(tcRow).join('')}${s.due.length>4?`<div class="row mute">還有 ${s.due.length-4} 趟，按「全部」查看</div>`:''}${s.ask.length?tcAskBar(s.ask.length):''}</div>`}
/* 出差請款單分頁上方的清單 */
function tcInner(){if(ROLE!=='boss')return'';TC_SHOW=[];const s=tcState();
  const st=!gcalOn()?'還沒連結 Google 行事曆，請到「設定」連結，或先手動新增出差。':TCG.busy&&!TCG.at?'讀取行事曆中…':TCG.err?`<span class="warn-t">行事曆讀取失敗：${esc(TCG.err)}</span>`:gbOn()?'':'目前只讀得到團隊行事曆。到「設定」把主管行事曆也連上，出差才不會漏。';
  return`<div class="card" style="margin-bottom:16px"><h3>${avatar('athena',30)}<span class="ttl">出差請款提醒</span><span class="sp"></span><button class="btn sm" onclick="tcAdd()">${I('plus',14)}新增出差</button></h3>
  <p class="mute" style="margin-top:0">出差結束後兩個月內要送出請款。結束隔天開始提醒，期限前兩週會加強，按「已送出」就停止。只有你看得到。${st?'<br>'+st:''}</p>
  ${s.due.map(tcRow).join('')||'<div class="empty-s">沒有還沒請款的出差</div>'}${s.ask.length?tcAskBar(s.ask.length):''}
  ${s.later.map(x=>`<div class="row"><span class="grow">${esc(x.title)}<br><span class="mute">${tcSpan(x)}，結束後開始提醒</span></span>${x.id?`<button class="btn sm" onclick="tcDel('${x.id}')">刪除</button>`:''}</div>`).join('')}
  ${s.done.length?`<details style="margin-top:10px"><summary class="mute" style="cursor:pointer">已處理 ${s.done.length} 筆</summary>${s.done.slice(0,40).map(x=>`<div class="row"><span class="grow">${esc(x.title)}<br><span class="mute">${tcSpan(x)}</span></span><span class="tag${x.st==='sent'?' ok':''}">${x.st==='sent'?'已送出':'不用請款'}</span><button class="btn sm" onclick="tcUndo('${x.id}')">復原</button></div>`).join('')}</details>`:''}</div>`}
function tcView(){tcLoad();return`<div id="tcBox">${tcInner()}</div>`}
async function tcDel(id){await tcMut(r=>{const i=r.findIndex(x=>x.id===id);if(i>=0)r.splice(i,1)})}
function tcAdd(){form('新增出差',[{k:'title',label:'出差事由',req:1,ph:'例如：台中主管會議'},{k:'start',label:'開始日期',type:'date',req:1,half:1},{k:'end',label:'結束日期',type:'date',req:1,half:1}],{start:today(),end:today()},o=>{
  if(o.end<o.start){toast('結束日期不能早於開始日期');return false}closeModal();tcMut(r=>r.push({id:uid(),...o,st:'yes',at:new Date().toISOString()})).then(ok=>ok&&toast('已加入，'+(o.end<today()?'最晚 '+fmtD(tcDeadline(o.end))+' 送出':'結束後開始提醒')));return false})}
/* 一次勾選哪些外縣市行程是自己的出差 */
function tcAsk(){const L=tcState().ask;if(!L.length)return;modal(`<h2>哪些是你去出差的？</h2><p class="mute" style="margin-top:-8px">有去的打勾，我會提醒你在兩個月內請款。沒打勾的不會再問。</p>
  <div style="max-height:55vh;overflow:auto">${L.map((x,i)=>`<label class="row" style="cursor:pointer"><input type="checkbox" data-tc="${i}" style="width:20px;height:20px;flex:none"><span class="grow"><b>${esc(x.title)}</b><br><span class="mute">${tcSpan(x)}${x.loc?'・'+esc(x.loc):''}・請款期限 ${fmtD(tcDeadline(x.end))}</span></span></label>`).join('')}</div>
  <div class="acts"><button class="btn" data-x="c">取消</button><button class="btn p" data-x="ok">確定</button></div>`,m=>{m.querySelector('[data-x=c]').onclick=closeModal;
    m.querySelector('[data-x=ok]').onclick=async e=>{e.target.disabled=true;const on=new Set([...m.querySelectorAll('[data-tc]')].filter(c=>c.checked).map(c=>+c.dataset.tc));
      if(await tcMut(r=>L.forEach((x,i)=>tcPut(r,x,on.has(i)?'yes':'no')))){closeModal();toast(on.size?`已記下 ${on.size} 趟出差`:'好，都不用請款')}else e.target.disabled=false}})}
/* 系統通知：每趟在開始提醒、剩兩週、過期時各跳一次（網站要開著） */
function tcNotify(pre,x,slot,name,first,open){if(typeof Notification==='undefined'||Notification.permission!=='granted')return;
  const k=pre+[x.start,x.end,x.title,x.lv||'new'].join('|');if(localStorage.getItem(k))return;localStorage.setItem(k,'1');
  const n=new Notification(pName(slot)+'：'+(x.lv==='over'?name+'已過期':x.lv?`${name}剩 ${x.left} 天`:first),{body:`${x.title}\n最晚 ${fmtD(x.dl)} 送出`,tag:k});n.onclick=()=>{window.focus();open();n.close()}}
function tcTick(){try{if(ROLE==='boss')for(const x of tcState().due)tcNotify('hl_tc_',x,'athena','出差請款','出差回來了，記得請款',tcBell)}catch(e){console.warn(e)}}
setInterval(()=>{tcLoad();tcTick()},10*60*1000);setTimeout(tcTick,5000);
function tcBell(){if(!tcAlert())return false;TAB.boss='tclaim';go('boss');return true}
