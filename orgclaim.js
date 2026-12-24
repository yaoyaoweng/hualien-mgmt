/* ========== 組織發展組：請款單（公司格式，金額自動轉國字大寫）、企劃書匯出 Word ========== */
"use strict";
const PAYS=['','電匯','支票','現金','其他'];
let coLibP=null;function coLib(){if(window.JSZip&&window.CoDoc)return Promise.resolve(true);
  if(!coLibP)coLibP=Promise.all(['lib/jszip.min.js','lib/codoc.js'].map(src=>(src.includes('jszip')&&window.JSZip)||(src.includes('codoc')&&window.CoDoc)?true:new Promise(ok=>{const s=document.createElement('script');s.src=src;s.onload=()=>ok(true);s.onerror=()=>ok(false);document.head.appendChild(s)}))).then(r=>r.every(Boolean));return coLibP}
function clmTotal(c){return(c.rows||[]).reduce((s,r)=>s+(+String(r.a||0).replace(/,/g,'')||0),0)}
function clmLastHead(){const l=S.org.claims.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];return l?{dept:l.dept,payee:l.payee,bank:l.bank,acct:l.acct,pay:l.pay}:{dept:'花蓮',payee:'',bank:'',acct:'',pay:''}}
function clmNew(evId,src){const e=evId&&S.event.events.find(x=>x.id===evId);const c={id:uid(),date:today(),summary:e?e.title+' 活動費用':src?src.title+' 活動費用':'',...clmLastHead(),evId:evId||'',...(src?{srcId:src.id}:{}),st:'草稿',rows:[{d:e?e.date:src?src.date:'',text:'',a:''}]};
  S.org.claims.push(c);log('新增請款單');save();TAB.clm=c.id;if(R==='biz'||(ROLE==='biz'&&!can('org'))){TAB.biz='claims';go('biz')}else{TAB.org='claims';go('org')}}
function clmList(ed){const L=S.org.claims.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  let h=`<div class="bar">${ed?`<button class="btn p" onclick="clmNew()">${I('plus',15)}新增請款單</button>`:''}<span class="sp"></span><span class="mute">公司格式請款單，金額自動轉國字大寫，可下載 Word</span></div>`;
  if(ed&&typeof acView==='function')h=acView()+h;
  h+=table(['請款日期','交易摘要','相關活動','#金額','狀態',''],L.map(c=>{const e=c.evId&&S.event.events.find(x=>x.id===c.evId);const t=clmTotal(c);
    return[fmtD(c.date),`<b>${esc(c.summary||'（未填摘要）')}</b>`,e?esc(e.title):'<span class="mute">—</span>',`$${money(t)}`,`<span class="tag${c.st==='已送出'?' ok':c.st==='已撥款'?' gold':''}">${esc(c.st||'草稿')}</span>`,
      `<button class="btn sm" onclick="TAB.clm='${c.id}';render()">${ed?'編輯':'查看'}</button> <button class="btn sm p" onclick="clmDocx('${c.id}')">Word</button>`]}),'還沒有請款單');
  return h}
function clmEditor(c,ed){const t=clmTotal(c);const dis=ed?'':' disabled';
  const f=(k,lab,w,type)=>`<label class="f" style="flex:${w||1}"><span>${lab}</span><input data-ck="${k}" value="${esc(c[k]??'')}"${type?` type="${type}"`:''}${dis}></label>`;
  let h=`<div class="bar"><button class="btn" onclick="TAB.clm='';render()">${I('left',15)}返回列表</button><span class="sp"></span>${ed?`<select data-ck="st">${['草稿','已送出','已撥款'].map(s=>`<option${c.st===s?' selected':''}>${s}</option>`).join('')}</select><button class="btn danger-t" onclick="clmDel('${c.id}')">刪除</button>`:''}<button class="btn p" onclick="clmDocx('${c.id}')">下載 Word 請款單</button></div>`;
  h+=`<div class="card" id="clmBox" data-cid="${c.id}"><h3><span class="ttl">請款單資料</span></h3><div class="row2" style="display:flex;gap:12px;flex-wrap:wrap">${f('date','請款日期',1,'date')}${f('summary','交易摘要',3)}${f('dept','部門',1)}</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap">${f('payee','收款人名稱',2)}${f('bank','銀行分行',1.4)}${f('acct',CLOUD?'銀行帳號（只存在這台裝置）':'銀行帳號',1.4)}<label class="f" style="flex:1"><span>付款方式</span><select data-ck="pay"${dis}>${PAYS.map(p=>`<option value="${p}"${c.pay===p?' selected':''}>${p||'不勾選'}</option>`).join('')}</select></label></div>
    <label class="f"><span>相關活動（選填）</span><select data-ck="evId"${dis}><option value="">不指定</option>${S.event.events.filter(e=>['org','biz'].includes(e.g)).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(e=>`<option value="${e.id}"${c.evId===e.id?' selected':''}>${fmtShort(e.date)} ${esc(e.title)}</option>`).join('')}</select></label></div>`;
  h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">說明明細</span><span class="sp"></span><span class="mute">一列一筆，例如「12/20 新人說明會 場地費」</span></h3>
    <div class="tw"><table class="calt"><thead><tr><th style="width:48px">項次</th><th style="width:130px">日期</th><th>說明</th><th style="width:130px">金額</th>${ed?'<th style="width:44px"></th>':''}</tr></thead><tbody>
    ${(c.rows||[]).map((r,i)=>`<tr><td style="text-align:center">${i+1}</td><td><input type="date" data-cr="${i}" data-cf="d" value="${esc(r.d||'')}"${dis}></td><td><input data-cr="${i}" data-cf="text" value="${esc(r.text||'')}" placeholder="說明"${dis}></td><td><input data-cr="${i}" data-cf="a" value="${esc(r.a??'')}" inputmode="numeric" style="text-align:right"${dis}></td>${ed?`<td><button class="btn sm danger-t" aria-label="刪除第${i+1}列" onclick="clmRow('${c.id}',${i})">✕</button></td>`:''}</tr>`).join('')}
    </tbody></table></div>${ed?`<div class="bar"><button class="btn sm" onclick="clmRow('${c.id}')">${I('plus',14)}新增一列</button></div>`:''}
    <div class="clm-sum"><div><small>總計</small><b id="clmT">$ ${money(t)}</b></div><div class="grow"><small>新台幣（國字大寫）</small><b id="clmW">${esc(clmWords(t))}</b></div></div></div>`;
  return h}
function clmWords(n){return typeof twUpper==='function'?twUpper(Math.round(n)):(window.CoDoc?CoDoc.words(n):'')}
function clmText(r){const d=r.d?(+r.d.slice(5,7))+'/'+(+r.d.slice(8,10))+' ':'';return(d+(r.text||'')).trim()}
function clmFind(){const b=$('#clmBox');return b&&S.org.claims.find(x=>x.id===b.dataset.cid)}
function clmRefresh(c){const t=clmTotal(c);const a=$('#clmT'),w=$('#clmW');if(a)a.textContent='$ '+money(t);if(w)w.textContent=clmWords(t)}
document.addEventListener('input',e=>{const el=e.target;if(!el.dataset)return;const c=(el.dataset.ck||el.dataset.cf)&&clmFind();if(!c)return;
  if(el.dataset.ck){c[el.dataset.ck]=el.value}else if(el.dataset.cr!=null&&el.dataset.cf){const r=c.rows[+el.dataset.cr];if(r)r[el.dataset.cf]=el.value}
  clmRefresh(c);save()});
function clmRow(id,i){const c=S.org.claims.find(x=>x.id===id);if(i==null){const p=c.rows[c.rows.length-1];c.rows.push({d:p?p.d:'',text:'',a:''})}else{c.rows.splice(i,1);if(!c.rows.length)c.rows.push({d:'',text:'',a:''})}save();render()}
function clmDel(id){confirmBox('刪除這張請款單？',()=>{S.org.claims=S.org.claims.filter(x=>x.id!==id);TAB.clm='';log('刪除請款單')})}
async function clmDocx(id){const c=S.org.claims.find(x=>x.id===id);const rows=(c.rows||[]).filter(r=>r.text||r.a).map(r=>({text:clmText(r),a:+String(r.a||0).replace(/,/g,'')||0}));
  if(!rows.length){toast('請先填明細');return}if(!await coLib()){toast('載入失敗，請連上網路後再試');return}
  try{const out=await CoDoc.claimDocx({...c,date:c.date},rows);const[y,m,d]=(c.date||today()).split('-').map(Number);
    dl(`請款單_${y-1911}${pad(m)}${pad(d)}_${(c.summary||'').slice(0,20)}.docx`,new Blob([out],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));toast('已產生 Word')}
  catch(e){console.warn(e);toast('產生失敗，請再試一次')}}
function clmView(ed){const c=TAB.clm&&S.org.claims.find(x=>x.id===TAB.clm);return c?clmEditor(c,ed):clmList(ed)}
/* 企劃書 Word */
async function planDocxDl(eid){const p=S.event.events.find(x=>x.id===eid);if(!await coLib()){toast('載入失敗，請連上網路後再試');return}
  try{const out=await CoDoc.planDocx({...p,group:GROUPS[p.g]?.name||'',dateText:p.date?CoDoc.roc(p.date).replace(/ /g,''):'',budgetWords:p.budget&&typeof twUpper==='function'?twUpper(p.budget):'',deadline:p.deadline?fmtD(p.deadline):'',fillDate:today()});
    dl(`活動企劃書_${p.title.slice(0,20)}.docx`,new Blob([out],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));toast('已產生 Word')}
  catch(e){console.warn(e);toast('產生失敗，請再試一次')}}
