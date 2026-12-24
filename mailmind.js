/* ========== 秘書長：信件提醒 ==========
   ・Claude 的「Gmail 每日自動整理」每天早上挑出要主管處理的信，寫成主管自己 Google 行事曆上的全天行程：
     有期限的名稱以「📧」開頭、日期是期限；沒有期限的以「📩」開頭、日期是收到那天；地點放那封信的 Gmail 連結
   ・平台只從行事曆讀這些行程，不連 Gmail、不讀信件內容；只有單位主管看得到
   ・按「處理好了」只記在主管個人設定（user_settings「_mailmind」），不會改信件或行事曆 */
"use strict";
const ML_SLOT='_mailmind',ML_MARK=/^(📧|📩)\uFE0F?\s*/u,ML_BACK=30,ML_AHEAD=60;
const ML={ev:[],key:'',at:0,busy:false,err:''};
let ML_SHOW=[];
const mlIs=e=>ML_MARK.test(String(e&&e.title||'').trim());
function mlRecs(){const p=Prefs.get(ML_SLOT);return(p&&Array.isArray(p.recs))?p.recs:[]}
function mlLink(s){try{const u=new URL(String(s||'').trim());return u.protocol==='https:'&&u.hostname==='mail.google.com'?u.href:''}catch(e){return''}}
/* 同一封信用連結辨認；沒有連結才用日期加名稱 */
const mlId=x=>x.link||x.date+'|'+x.title;
/* 讀行事曆：每 30 分鐘更新；失敗 10 分鐘後再試 */
function mlLoad(){if(!gbOn()||ML.busy)return;const key=[gcfg().url,gbcfg().key,today()].join('|');
  if(ML.key===key&&Date.now()-ML.at<(ML.err?6e5:18e5))return;ML.busy=true;
  gcalCall('list',null,{from:addDays(today(),-ML_BACK),to:addDays(today(),ML_AHEAD),own:1},true)
    .then(j=>{ML.ev=(j.events||[]).filter(e=>e.own&&mlIs(e));ML.err=''}).catch(e=>{ML.err=e.message})
    .finally(()=>{ML.key=key;ML.at=Date.now();ML.busy=false;if(R==='dash')render()})}
function mlState(){if(!gbOn())return[];const done=new Set(mlRecs().map(r=>r.id)),seen=new Set(),t=today(),L=[];
  for(const e of ML.ev){const x={title:e.title.trim().replace(ML_MARK,''),open:e.title.trim().startsWith('📩'),date:e.date,link:mlLink(e.loc)};const id=mlId(x);if(!x.title||done.has(id)||seen.has(id))continue;seen.add(id);L.push({...x,id,left:tcDays(t,x.date)})}
  return L.sort((a,b)=>a.date.localeCompare(b.date))}
function mlAlert(){return mlState().filter(x=>x.left<=3).length}
function mlTag(x){return x.open?`<span class="tag">${x.left<0?`放了 ${-x.left} 天`:'新的'}</span>`:x.left<0?`<span class="tag bad">已過 ${-x.left} 天</span>`:x.left===0?'<span class="tag bad">今天</span>':`<span class="tag${x.left<=3?' bad':''}">剩 ${x.left} 天</span>`}
function mlRow(x){const i=ML_SHOW.push(x)-1;
  return`<div class="row" style="flex-wrap:wrap"><span class="grow" style="min-width:200px"><b>${esc(x.title)}</b><br><span class="mute">${x.open?fmtD(x.date)+' 收到':'期限 '+fmtD(x.date)}</span></span>${mlTag(x)}${x.link?`<a class="btn sm p" href="${esc(x.link)}" target="_blank" rel="noopener">打開信件</a>`:''}<button class="btn sm" onclick="mlDone(${i})">處理好了</button></div>`}
/* 首頁卡片 */
function mlCard(){if(!gbOn())return'';mlLoad();ML_SHOW=[];const L=mlState();if(!L.length)return'';
  const n=TAB.mlAll?L.length:4,hot=L.some(x=>x.left<=3);
  return`<div class="c b12" id="mlCard" style="border-left:4px solid ${hot?'#A67D5D':SLOT.athena.color}"><div class="ch">${avatar('athena',34)}<span style="margin-left:10px">${esc(pName('athena'))}：有 ${L.length} 封信要你處理</span><span class="sp"></span><span class="mute" style="white-space:nowrap">只有你看得到</span></div>${L.slice(0,n).map(mlRow).join('')}${L.length>n?`<div class="row"><a class="link" onclick="TAB.mlAll=1;render()">還有 ${L.length-n} 封，全部顯示</a></div>`:''}</div>`}
/* 存檔前先讀雲端最新一份，避免蓋掉別台裝置的紀錄 */
async function mlMut(fn){try{if(CLOUD&&ME){const a=await Cloud.getSettings();if(a[ML_SLOT])Prefs.data[ML_SLOT]=a[ML_SLOT]}
    const old=addDays(today(),-120);await Prefs.put(ML_SLOT,{recs:fn(mlRecs().filter(r=>r.at>=old))});return true}
  catch(e){toast('沒有存成功：'+(e.message||'請檢查網路')+'，請再試一次',4000);return false}
  finally{render()}}
async function mlDone(i){const x=ML_SHOW[i];if(!x)return;if(await mlMut(r=>[...r.filter(a=>a.id!==x.id),{id:x.id,at:today()}]))toast('好，這封不再提醒')}
function mlBell(){if(!mlAlert())return false;go('dash');setTimeout(()=>{const c=$('#mlCard');if(c)c.scrollIntoView({behavior:'smooth',block:'center'})},100);return true}
