/* ========== 秘書長 Athena：決策紀錄 ==========
   記下「決定了什麼、為什麼、什麼時候回頭看」，到了檢視日由 Athena 提醒。
   ・只存在單位主管的個人設定（user_settings「_decisions」），其他人看不到；轉成任務後，任務本身各組看得到
   ・採用的幕僚提案、會議記錄的討論事項可以一鍵帶入，不會自動寫入 */
"use strict";
const DEC_SLOT='_decisions';
const DEC_SRC=['主管決定','經管會議','幕僚提案','其他'];
const DEC_RES={ok:['有效，繼續','ok'],adj:['需要調整','w'],stop:['停止','bad']};
function decDb(){const d=Prefs.get(DEC_SLOT)||{};return{list:d.list||[],skip:d.skip||[]}}
const decDue=()=>decDb().list.filter(x=>!x.res&&x.review&&x.review<=today()).sort((a,b)=>a.review.localeCompare(b.review));
let decBusy=false;
/* 寫入前先抓雲端最新的一份，避免兩台裝置互相蓋掉；讀不到就不寫 */
async function decEdit(fn){if(decBusy)return false;decBusy=true;
  try{if(CLOUD&&ME){const all=await Cloud.getSettings();if(all[DEC_SLOT])Prefs.data[DEC_SLOT]=all[DEC_SLOT]}
    const db=JSON.parse(JSON.stringify(decDb()));fn(db);await Prefs.put(DEC_SLOT,db);return true}
  catch(e){toast('沒有存到，請再試一次：'+e.message,4500);return false}finally{decBusy=false}}

/* 可以補記的決定：最近 60 天採用的提案、會議記錄裡有寫結論的討論事項 */
function decHints(){const db=decDb(),used=new Set([...db.skip,...db.list.map(x=>x.ref).filter(Boolean)]),from=addDays(today(),-60),L=[];
  propDb().list.filter(p=>p.st==='ok'&&(p.done||p.day)>=from).forEach(p=>L.push({ref:'prop:'+p.id,src:'幕僚提案',date:p.done||p.day,title:p.title,why:p.why||'',groups:GK.includes(p.g)?[p.g]:[],tasks:p.tasks||(p.task?[p.task]:[])}));
  minList().filter(m=>m.date>=from&&m.date<=today()).forEach(m=>{const t=String(m.discussion||'').replace(/^三、[^：:]*[：:]/,'').trim();if(t&&!/^[(（]?待補/.test(t))L.push({ref:'min:'+m.id,src:'經管會議',date:m.date,title:t.length>40?(m.subject||'經管會議')+'的決議':t,why:t.length>40?t:'',groups:[],tasks:[]})});
  return L.filter(x=>!used.has(x.ref)).sort((a,b)=>b.date.localeCompare(a.date))}

function decForm(id,ref){const x=id?decDb().list.find(a=>a.id===id):ref?decHints().find(h=>h.ref===ref):null;if((id||ref)&&!x)return;const nid=id||uid();
  form(id?'編輯決策':'記一筆決策',[{k:'title',label:'決定了什麼',req:1,ph:'例如：早會改成每週二、四'},{k:'why',label:'為什麼這樣決定',type:'textarea',ph:'當時的情況和考量，之後回頭看才記得'},{k:'alt',label:'考慮過的其他做法（選填）',type:'textarea',rows:2},
    {k:'date',label:'決定日期',type:'date',req:1,half:1},{k:'review',label:'回頭檢視日期',type:'date',half:1},{k:'src',label:'來源',type:'select',opts:DEC_SRC},{k:'groups',label:'相關組別（可以選好幾組）',type:'multi',opts:GK.map(k=>[k,GROUPS[k].name])}],
    x||{date:today(),review:addDays(today(),30),src:DEC_SRC[0]},o=>{if(o.review&&o.review<o.date){toast('檢視日期要在決定日期之後');return false}
      decEdit(db=>{const i=db.list.findIndex(a=>a.id===nid);if(i>=0)db.list[i]={...db.list[i],...o};else db.list.push({id:nid,...o,tasks:x?.tasks||[],...(ref?{ref}:{})})}).then(ok=>{if(ok){closeModal();render();toast('已記下這個決策')}});return false},
    id?`<button class="btn danger-t" onclick="decDel('${id}')">刪除</button>`:'');
  if(!id&&ref){const r=$('#f_review');if(r&&!r.value)r.value=addDays(today(),30)}}
function decDel(id){confirmBox('確定刪除這筆決策？已經交辦的任務會保留。',()=>{decEdit(db=>{db.list=db.list.filter(x=>x.id!==id)}).then(ok=>ok&&render())})}
function decSkip(ref){decEdit(db=>{db.skip=[ref,...db.skip].slice(0,200)}).then(ok=>ok&&render())}
function decReview(id){const x=decDb().list.find(a=>a.id===id);if(!x)return;
  form('回頭檢視：'+x.title,[{k:'res',label:'結果如何',type:'select',opts:[...Object.entries(DEC_RES).map(([k,v])=>[k,v[0]]),['later','還看不出來，晚點再看']]},{k:'note',label:'學到什麼、接下來怎麼做',type:'textarea'},{k:'next',label:'下次檢視日期（選「晚點再看」時使用）',type:'date'}],{res:x.res||'ok',note:x.note||'',next:addDays(today(),30)},o=>{
    if(o.res==='later'&&!(o.next>today())){toast('請選今天之後的日期');return false}
    decEdit(db=>{const d=db.list.find(a=>a.id===id);if(!d)return;d.note=o.note;if(o.res==='later'){d.review=o.next;d.res='';d.resAt=''}else{d.res=o.res;d.resAt=today()}}).then(ok=>{if(ok){closeModal();render();toast(o.res==='later'?'好，到時候再提醒你':'已記下檢視結果')}});return false})}
function decTask(id){const x=decDb().list.find(a=>a.id===id);if(!x)return;
  form('交辦成任務',[{k:'title',label:'任務內容',req:1},{k:'groups',label:'交辦組別（可以選好幾組）',type:'multi',opts:GK.map(k=>[k,GROUPS[k].name+'（'+pName(k)+'）']),req:1},{k:'owner',label:'負責人（只派一組時可填）'},{k:'due',label:'期限',type:'date',half:1},{k:'pri',label:'優先',type:'select',opts:['一般','急'],half:1},{k:'note',label:'說明（各組看得到）',type:'textarea'}],{title:x.title,groups:x.groups||[],due:addDays(today(),7),pri:'一般'},o=>{
    const{groups,...r}=o;if(!taskOwnerOK(groups,r.owner))return false;const ids=taskAdd(groups,r);log('交辦任務：'+o.title);toast('已交辦給'+groupNames(groups));
    decEdit(db=>{const d=db.list.find(a=>a.id===id);if(d)d.tasks=[...(d.tasks||[]),...ids]}).then(ok=>ok&&render())})}

function decCard(x){const due=!x.res&&x.review&&x.review<=today(),R=DEC_RES[x.res],T=S.tasks.filter(t=>(x.tasks||[]).includes(t.id));
  return`<div class="card dec${due?' due':''}"><div class="dec-m"><span class="mute">${fmtD(x.date)}・${esc(x.src||'')}</span><span class="grow"></span>${R?`<span class="tag ${R[1]}">${R[0]}</span>`:due?'<span class="tag w">該檢視了</span>':'<span class="tag">執行中</span>'}</div>
    <div class="dec-t">${esc(x.title)}</div>${x.why?`<p><span class="mute">原因</span>${esc(x.why)}</p>`:''}${x.alt?`<p><span class="mute">其他做法</span>${esc(x.alt)}</p>`:''}${x.note?`<p><span class="mute">檢視</span>${esc(x.note)}${x.resAt?`・${fmtD(x.resAt)}`:''}</p>`:''}
    ${T.length?`<p><span class="mute">任務</span>${T.map(t=>`${esc(GUI[t.group]?.short||'')}：${esc(t.status)}`).join('、')}</p>`:''}
    <div class="dec-f">${(x.groups||[]).filter(g=>GUI[g]).map(g=>`<span class="mute"><span class="gdot" style="--gc:${SLOT[g].color}"></span>${GUI[g].short}</span>`).join('')}${!x.res&&x.review?`<span class="mute">${fmtD(x.review)} 檢視</span>`:''}</div>
    <div class="bar" style="margin:0"><button class="btn sm${due?' p':''}" onclick="decReview('${x.id}')">${x.res?'修改檢視':'檢視成效'}</button>${x.res?'':`<button class="btn sm" onclick="decTask('${x.id}')">交辦任務</button>`}<button class="btn sm" onclick="decForm('${x.id}')">編輯</button></div></div>`}
function decView(){const db=decDb(),q=(TAB.decQ||'').trim(),g=TAB.decG||'',H=decHints();
  const L=db.list.filter(x=>(!g||(x.groups||[]).includes(g))&&(!q||[x.title,x.why,x.alt,x.note].join(' ').toLowerCase().includes(q.toLowerCase()))).sort((a,b)=>b.date.localeCompare(a.date));
  const t=today(),isDue=x=>!x.res&&x.review&&x.review<=t,sec=(n,A)=>A.length?`<div class="sec-h">${n}（${A.length}）</div><div class="grid g2 dec-g">${A.map(decCard).join('')}</div>`:'';
  let h=`<div class="bar"><button class="btn gold" onclick="decForm()">${I('plus',15)}記一筆決策</button>${db.list.length?`<select aria-label="篩選組別" onchange="TAB.decG=this.value;render()"><option value="">全部組別</option>${GK.map(k=>`<option value="${k}"${k===g?' selected':''}>${GROUPS[k].name}</option>`).join('')}</select><input type="search" aria-label="搜尋決策" placeholder="搜尋，按 Enter" value="${esc(q)}" onchange="TAB.decQ=this.value;render()"><span class="sp"></span><button class="btn" onclick="decXlsx()">匯出 Excel</button>`:''}</div>`;
  if(H.length)h+=`<div class="card" style="margin-bottom:14px"><h3>${avatar('athena',30)}<span class="ttl">這些決定要不要記下來？</span></h3>${H.slice(0,5).map(x=>`<div class="rank dec-h"><span class="tag">${x.src}</span><span class="grow">${esc(x.title)} <span class="mute">${fmtD(x.date)}</span></span><button class="btn sm" onclick="decForm(null,'${x.ref}')">記下來</button><button class="btn sm ghost" onclick="decSkip('${x.ref}')">不用</button></div>`).join('')}${H.length>5?`<p class="mute">還有 ${H.length-5} 筆，處理完會接著出現。</p>`:''}</div>`;
  if(!db.list.length)h+=`<div class="card"><p style="margin:0 0 4px"><b>還沒有決策紀錄</b></p><p class="mute" style="margin:0">記下決定了什麼、為什麼，再選一個回頭檢視的日期。時間到了，${esc(pName('athena'))} 會在首頁提醒你看看效果如何。</p></div>`;
  else if(!L.length)h+=`<div class="card"><p class="mute" style="margin:0">沒有符合的決策。<a href="#" onclick="TAB.decQ='';TAB.decG='';render();return false">清除篩選</a></p></div>`;
  h+=sec('該檢視了',L.filter(isDue))+sec('執行中',L.filter(x=>!x.res&&!isDue(x)))+sec('已檢視',L.filter(x=>x.res));
  return h+`<p class="mute" style="margin-top:12px">決策紀錄只有你看得到。交辦成任務後，任務內容和說明各組看得到。</p>`}
function decXlsx(){xlsx('決策紀錄_'+today(),{name:'決策紀錄',head:['決定日期','決定','原因','其他做法','來源','相關組別','檢視日期','結果','檢視心得'],rows:decDb().list.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(x=>[x.date,x.title,x.why||'',x.alt||'',x.src||'',(x.groups||[]).map(g=>GROUPS[g]?.name||'').join('、'),x.review||'',x.res?DEC_RES[x.res][0]:'執行中',x.note||''])})}
function decNote(){if(ROLE!=='boss')return'';const L=decDue();if(!L.length)return'';
  return`<div class="note b12">${avatar('athena',28)}<span class="grow">Athena 提醒：有 <b>${L.length} 個決策</b>到了該回頭檢視的時候，例如「${esc(L[0].title)}」。</span><button class="btn sm gold" onclick="TAB.boss='dec';TAB.decQ='';TAB.decG='';go('boss')">看決策紀錄</button></div>`}
