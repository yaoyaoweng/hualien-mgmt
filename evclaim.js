/* ========== 活動請款提醒（客說會、策略會議、說明會等，辦完兩個月內要送出） ==========
   ・主管、組織發展組、業務推動組看得到；期限算法、顯示方式和出差請款提醒（tripclaim.js）相同
   ・來源：
     - 系統裡的活動（組發、業推主辦）、組發「每月追蹤」登記的客說會／OPP 說明會／軟性活動 → 辦完直接提醒
     - 團隊 Google 行事曆上像活動的行程（主管才讀）→ 不一定要請款，先問
     - AC_SINCE 以前辦的活動可能早就請過款 → 也先問，不直接當成沒請款
   ・活動的請款單都改成「已送出／已撥款」就自動停止；也可以直接按「已送出」「不用請款」
   ・處理結果：系統活動記在該筆資料的 clmSt（todo／sent／no），行事曆活動記在主管個人設定 */
"use strict";
const AC_SLOT='_evclaim',AC_SINCE=TC_SINCE;
const AC_WORD=/客說|說明會|策略會議|OPP|尾牙|春酒|旅遊|聚餐|餐敘|感恩|表揚|頒獎|講座|論壇|家庭日|共識營|茶會|活動/i;
function acCan(){return can('org')||can('biz')}
function acClaims(id){return S.org.claims.filter(c=>c.evId===id||c.srcId===id)}
/* 團隊行事曆上的活動；外縣市的歸出差、系統裡已有的不重複列 */
function acCal(own){if(ROLE!=='boss'||!gcalOn())return[];const out=[];
  for(const e of TCG.ev.slice().sort((a,b)=>a.date.localeCompare(b.date))){if(e.boss||e.hl||!e.title||!AC_WORD.test(e.title)||/請款|取消|連線|線上|視訊|出差/.test(e.title)||tcAway(e))continue;
    let end=e.endDate||e.date;if(!e.allDay&&end>e.date&&e.end<='06:00')end=addDays(end,-1);
    const x={k:'cal',title:e.title.trim(),start:e.date,end,loc:e.loc||''};
    if(own.some(o=>tcLap(o,x)&&(o.title.includes(x.title)||x.title.includes(o.title)||(o.type&&x.title.includes(o.type)))))continue;
    const p=out.find(o=>o.title===x.title&&x.start<=addDays(o.end,1));if(p){if(x.end>p.end)p.end=x.end}else out.push(x)}
  return out}
function acOwn(){const L=S.event.events.filter(e=>['org','biz'].includes(e.g)&&e.date).map(e=>({k:'ev',id:e.id,o:e,title:e.title||'（未命名活動）',start:e.date,end:e.date,loc:e.place||''}));
  if(can('org'))for(const r of S.org.recruits)if(ORG_SESS.includes(r.t)&&r.date&&!L.some(x=>x.start===r.date&&x.title.includes(ORG_T[r.t].split(' ').pop())))
    L.push({k:'rec',id:r.id,o:r,type:ORG_T[r.t],title:ORG_T[r.t]+(r.name?'：'+r.name:''),start:r.date,end:r.date,loc:''});
  return L}
/* → {due:還沒請款, ask:要問的, done:手動標過的} */
function acState(){const r={due:[],ask:[],done:[]};if(!acCan())return r;const t=today(),own=acOwn(),recs=ROLE==='boss'?tcRecs(AC_SLOT):[];
  const put=(x,st)=>{const cl=x.id?acClaims(x.id):[],draft=cl.find(c=>!c.st||c.st==='草稿');
    if(st==='sent'||st==='no'){r.done.push({...x,st});return}
    if(cl.length&&!draft)return;if(x.end>=t)return;const dl=tcDeadline(x.end);
    if(!st&&!draft){if(dl<AC_SINCE)return;if(x.k==='cal'||x.end<AC_SINCE){r.ask.push(x);return}}
    const left=tcDays(t,dl);r.due.push({...x,draft:draft&&draft.id,dl,left,lv:left<0?'over':left<=TC_SOON?'soon':''})};
  for(const x of own)put(x,x.o.clmSt);
  for(const x of recs)put({k:'cal',id:x.id,title:x.title,start:x.start,end:x.end,loc:''},x.st==='yes'?'todo':x.st);
  for(const x of acCal(own))if(!recs.some(o=>tcSame(o,x)))put(x,'');
  r.due.sort((a,b)=>a.dl.localeCompare(b.dl));r.ask.sort((a,b)=>a.end.localeCompare(b.end));r.done.sort((a,b)=>b.end.localeCompare(a.end));return r}
function acAlert(){return acState().due.length}
/* 一次改多筆：系統活動寫回團隊資料，行事曆活動寫主管個人設定 */
async function acPut(list){const cal=list.filter(([x])=>x.k==='cal');
  if(cal.length&&!await tcMut(r=>{for(const[x,st]of cal)tcPut(r,x,st==='todo'?'yes':st)},AC_SLOT))return false;
  const own=list.filter(([x])=>x.k!=='cal');for(const[x,st]of own){if(st)x.o.clmSt=st;else delete x.o.clmSt}
  for(const[x,st]of list)if(st==='sent'&&x.id)for(const c of acClaims(x.id))if(!c.st||c.st==='草稿')c.st='已送出';
  save();render();return true}
let AC_SHOW=[];
function acRow(x){const i=AC_SHOW.push(x)-1;
  return`<div class="row" style="flex-wrap:wrap"><span class="grow" style="min-width:200px"><b>${esc(x.title)}</b><br><span class="mute">${tcSpan(x)} 活動・最晚 ${x.dl.slice(0,4)}/${fmtD(x.dl)} 送出</span></span>${tcTag(x)}<button class="btn sm p" onclick="acFill(${i})">${x.draft?'繼續填請款單':'填請款單'}</button><button class="btn sm" onclick="acSet(${i},'sent')">已送出</button><button class="btn sm" onclick="acSet(${i},'no')">不用請款</button></div>`}
async function acSet(i,st){const x=AC_SHOW[i];if(!x)return;if(await acPut([[x,st]])){log('活動請款「'+x.title+'」→ '+(st==='sent'?'已送出':'不用請款'));save();toast(st==='sent'?'已記錄送出，不再提醒這場':'好，這場不提醒')}}
function acUndo(i){const x=AC_SHOW[i];if(x)acPut([[x,'todo']])}
function acOpen(){TAB.clm='';if(ROLE==='biz'){TAB.biz='claims';go('biz')}else{TAB.org='claims';go('org')}}
function acFill(i){const x=AC_SHOW[i];if(!x)return;if(x.draft){acOpen();TAB.clm=x.draft;render();return}clmNew(x.k==='ev'?x.id:'',x.k==='ev'?null:{id:x.id,title:x.title,date:x.start})}
function acAskBar(n){return`<div class="row" style="flex-wrap:wrap"><span class="grow" style="min-width:200px">有 <b>${n}</b> 場辦過的活動，哪些還沒請款？</span><button class="btn sm gold" onclick="acAsk()">勾選</button></div>`}
function acWho(){return ROLE==='boss'?'athena':ROLE}
function acCard(){if(!acCan())return'';tcLoad();AC_SHOW=[];const s=acState();if(!s.due.length&&!s.ask.length)return'';
  const hot=s.due.some(x=>x.lv),over=s.due.some(x=>x.lv==='over'),w=acWho();
  return`<div class="c b12" style="border-left:4px solid ${over?'#793E49':hot?'#A67D5D':SLOT[w].color}"><div class="ch">${avatar(w,34)}<span style="margin-left:10px">${esc(pName(w))}：${s.due.length?`${s.due.length} 場活動還沒請款${over?'，有的已經過期':hot?'，期限快到了':''}`:'確認一下辦過的活動，我才能提醒請款'}</span><span class="sp"></span><a class="link" style="white-space:nowrap" onclick="acOpen()">全部</a></div>${s.due.slice(0,4).map(acRow).join('')}${s.due.length>4?`<div class="row mute">還有 ${s.due.length-4} 場，按「全部」查看</div>`:''}${s.ask.length?acAskBar(s.ask.length):''}</div>`}
/* 請款單列表上方 */
function acInner(){AC_SHOW=[];const s=acState(),w=acWho();
  return`<div class="card" style="margin-bottom:16px"><h3>${avatar(w,30)}<span class="ttl">活動請款提醒</span></h3>
  <p class="mute" style="margin-top:0">活動辦完後兩個月內要送出請款。隔天開始提醒，請款單改成「已送出」就停止。主管、組織發展組、業務推動組看得到。</p>
  ${s.due.map(acRow).join('')||'<div class="empty-s">沒有還沒請款的活動</div>'}${s.ask.length?acAskBar(s.ask.length):''}
  ${s.done.length?`<details style="margin-top:10px"><summary class="mute" style="cursor:pointer">已處理 ${s.done.length} 筆</summary>${s.done.slice(0,40).map(x=>`<div class="row"><span class="grow">${esc(x.title)}<br><span class="mute">${tcSpan(x)}</span></span><span class="tag${x.st==='sent'?' ok':''}">${x.st==='sent'?'已送出':'不用請款'}</span><button class="btn sm" onclick="acUndo(${AC_SHOW.push(x)-1})">復原</button></div>`).join('')}</details>`:''}</div>`}
function acView(){if(!acCan())return'';tcLoad();return`<div id="acBox">${acInner()}</div>`}
function acAsk(){const L=acState().ask;if(!L.length)return;modal(`<h2>哪些活動還沒請款？</h2><p class="mute" style="margin-top:-8px">還沒請款的打勾，我會提醒在兩個月內送出。沒打勾的不會再問。</p>
  <div style="max-height:55vh;overflow:auto">${L.map((x,i)=>`<label class="row" style="cursor:pointer"><input type="checkbox" data-ac="${i}" style="width:20px;height:20px;flex:none"><span class="grow"><b>${esc(x.title)}</b><br><span class="mute">${tcSpan(x)}${x.loc?'・'+esc(x.loc):''}・請款期限 ${fmtD(tcDeadline(x.end))}</span></span></label>`).join('')}</div>
  <div class="acts"><button class="btn" data-x="c">取消</button><button class="btn p" data-x="ok">確定</button></div>`,m=>{m.querySelector('[data-x=c]').onclick=closeModal;
    m.querySelector('[data-x=ok]').onclick=async e=>{e.target.disabled=true;const on=new Set([...m.querySelectorAll('[data-ac]')].filter(c=>c.checked).map(c=>+c.dataset.ac));
      if(await acPut(L.map((x,i)=>[x,on.has(i)?'todo':'no']))){closeModal();toast(on.size?`已記下 ${on.size} 場活動`:'好，都不用請款')}else e.target.disabled=false}})}
function acBell(){if(!acAlert())return false;acOpen();return true}
function acTick(){try{if(!acCan())return;for(const x of acState().due)tcNotify('hl_ac_',x,acWho(),'活動請款','活動辦完了，記得請款',acOpen)}catch(e){console.warn(e)}}
setInterval(acTick,10*60*1000);setTimeout(acTick,6000);
