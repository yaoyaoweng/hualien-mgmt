/* ========== 活動文件：企劃書、結案報告（成果報告書）、業務連繫單、請款單（公司公版）＋ 總務活動收支 ========== */
"use strict";
const EV_DOCS=[['plan','活動企劃書'],['close','結案報告'],['liaison','業務連繫單'],['claim','請款單']];
const evNum=v=>+String(v??'').replace(/[,\s$]/g,'')||0;
const evM=v=>(v<0?'-$':'$')+money(Math.abs(v));
function evSum(items,k){return(items||[]).reduce((s,x)=>s+evNum(x[k]),0)}
function evPrep(e){e.host=e.host??'花蓮業務中心';e.budgetItems=e.budgetItems||[];e.actualItems=e.actualItems||[];e.liaison=Object.assign({unit:'花蓮',dept:'',applicant:'',phone:'',subject:'',body:'',attach:''},e.liaison||{});return e}
function evRegIncome(e){return e.fee?e.regs.filter(r=>r.paid).length*e.fee:0}
function evDocsPanel(e){if(!(ROLE==='boss'||GROUPS[ROLE]))return'';evPrep(e);const ed=canEvent();const tab=TAB.evDoc||'plan';const dis=ed?'':' disabled';
  const inp=(k,lab,o={})=>`<label class="f"${o.flex?` style="flex:${o.flex}"`:''}><span>${lab}</span>${o.area?`<textarea data-ef="${k}" rows="${o.area}"${dis}>${esc(e[k]??'')}</textarea>`:`<input data-ef="${k}" value="${esc(e[k]??'')}"${o.ph?` placeholder="${o.ph}"`:''}${dis}>`}</label>`;
  const lz=(k,lab,o={})=>`<label class="f"${o.flex?` style="flex:${o.flex}"`:''}><span>${lab}</span>${o.area?`<textarea data-el="${k}" rows="${o.area}"${dis}>${esc(e.liaison[k]??'')}</textarea>`:`<input data-el="${k}" value="${esc(e.liaison[k]??'')}"${dis}>`}</label>`;
  const row=(...x)=>`<div style="display:flex;gap:12px;flex-wrap:wrap">${x.join('')}</div>`;
  const items=(key,unit)=>{const L=e[key];const cols=unit?[['item','項目'],['unit','單位'],['price','單價'],['qty','數量'],['inc','收入'],['exp','支出']]:[['item','項目'],['price','單價'],['qty','數量'],['inc','收入'],['exp','支出']];
    return`<div class="tw"><table class="calt"><thead><tr><th style="width:48px">項次</th>${cols.map(([k,l])=>`<th${k==='item'?'':' style="width:110px"'}>${l}</th>`).join('')}${ed?'<th style="width:44px"></th>':''}</tr></thead><tbody>${L.map((x,i)=>`<tr><td style="text-align:center">${i+1}</td>${cols.map(([k])=>`<td><input data-ei="${key}|${i}|${k}" value="${esc(x[k]??'')}"${k==='item'||k==='unit'?'':' inputmode="numeric" style="text-align:right"'}${dis}></td>`).join('')}${ed?`<td><button class="btn sm danger-t" aria-label="刪除" onclick="evItem('${e.id}','${key}',${i})">✕</button></td>`:''}</tr>`).join('')||`<tr><td colspan="8" class="empty-s">還沒有項目</td></tr>`}</tbody></table></div>
    <div class="bar">${ed?`<button class="btn sm" onclick="evItem('${e.id}','${key}')">${I('plus',14)}新增項目</button>`:''}<span class="sp"></span><span class="mute" id="evTot_${key}">收入 $${money(evSum(L,'inc'))}・支出 $${money(evSum(L,'exp'))}・餘額 ${evM(evSum(L,'inc')-evSum(L,'exp'))}</span></div>`};
  let h=`<div class="card" id="evDocs" data-eid="${e.id}" style="margin-top:14px"><h3><span class="ttl">活動文件（公司公版）</span><span class="sp"></span><span class="mute">業務推動、組織發展、教育訓練共用；總務財務組可查看收支</span></h3>${tabs('evDoc',EV_DOCS,'plan')}`;
  if(tab==='plan'){h+=row(inp('method','活動辦法',{area:2,flex:2}),inp('speaker','講師介紹',{area:2,flex:2}))+row(inp('headcount','活動人數',{ph:e.cap?e.cap+' 人':''}),inp('host','主辦單位'),inp('cohost','協辦單位'),inp('maker','製表人'))+`<div class="sec-h" style="margin-top:6px">經費預算</div>`+items('budgetItems',true)+inp('remark','備註',{area:2})
    +`<p class="mute">活動名稱、緣起與目的、日期、地點、對象、流程，會從上面的活動資料帶入（按「編輯活動」修改）。</p><div class="bar"><button class="btn p" onclick="evDocDl('${e.id}','plan')">下載 Word 活動企劃書</button></div>`}
  if(tab==='close'){h+=row(inp('actualCount','實際參加人數',{ph:e.regs.length+' 人（報名人數）'}),inp('maker','製表人'))+inp('result','成果描述',{area:5})+`<div class="sec-h" style="margin-top:6px">收支結算</div>`+items('actualItems',false)
    +`<div class="bar">${ed?`<button class="btn sm" onclick="evPullActual('${e.id}')">從預算和報名費帶入</button>`:''}<span class="sp"></span><button class="btn p" onclick="evDocDl('${e.id}','close')">下載 Word 結案報告</button></div>`}
  if(tab==='liaison'){h+=row(lz('unit','發文單位'),lz('dept','事業部'),lz('applicant','申請人'),lz('phone','申請人電話'))+lz('subject','主旨')+lz('body','內文（扼要說明）',{area:6})+lz('attach','附件（例如：課程表及簽到表）')
    +`<div class="bar">${ed?`<button class="btn sm" onclick="evLiaisonDraft('${e.id}')">用活動資料產生草稿</button>`:''}<span class="sp"></span><button class="btn p" onclick="evDocDl('${e.id}','liaison')">下載 Word 業務連繫單</button></div>`}
  if(tab==='claim'){const L=S.org.claims.filter(c=>c.evId===e.id);const canC=can('org')||can('biz');
    h+=table(['請款日期','交易摘要','#金額','狀態',''],L.map(c=>[fmtD(c.date),esc(c.summary||''),'$'+money(clmTotal(c)),`<span class="tag${c.st==='已送出'?' ok':c.st==='已撥款'?' gold':''}">${esc(c.st||'草稿')}</span>`,`${can('org')||can('biz')?`<button class="btn sm" onclick="TAB.clm='${c.id}';if(ROLE==='biz'){TAB.biz='claims';go('biz')}else{TAB.org='claims';go('org')}">編輯</button> `:''}<button class="btn sm p" onclick="clmDocx('${c.id}')">Word</button>`]),'這個活動還沒有請款單')
      +`<div class="bar">${canC?`<button class="btn p" onclick="clmNew('${e.id}')">${I('plus',15)}建立請款單</button>`:''}<span class="sp"></span><span class="mute">請款單合計 $${money(L.reduce((s,c)=>s+clmTotal(c),0))}</span></div>`}
  return h+`</div>`}
function evFind(){const b=$('#evDocs');return b&&S.event.events.find(x=>x.id===b.dataset.eid)}
document.addEventListener('input',e=>{const el=e.target;if(!el.dataset||!(el.dataset.ef||el.dataset.ei||el.dataset.el))return;const ev=evFind();if(!ev||!canEvent())return;evPrep(ev);
  if(el.dataset.ef)ev[el.dataset.ef]=el.value;else if(el.dataset.el)ev.liaison[el.dataset.el]=el.value;
  else{const[k,i,f]=el.dataset.ei.split('|');const x=ev[k][+i];if(x){x[f]=el.value;if(['price','qty'].includes(f)&&evNum(x.price)&&evNum(x.qty)){const t=evNum(x.price)*evNum(x.qty);const tgt=x.inc&&!x.exp?'inc':'exp';x[tgt]=String(t);const o=document.querySelector(`[data-ei="${k}|${i}|${tgt}"]`);if(o)o.value=t}
    const s=$('#evTot_'+k);if(s)s.textContent=`收入 $${money(evSum(ev[k],'inc'))}・支出 $${money(evSum(ev[k],'exp'))}・餘額 ${evM(evSum(ev[k],'inc')-evSum(ev[k],'exp'))}`}}
  save()});
function evItem(id,key,i){const e=evPrep(S.event.events.find(x=>x.id===id));if(i==null)e[key].push({item:'',unit:'',price:'',qty:'',inc:'',exp:''});else e[key].splice(i,1);save();render()}
function evPullActual(id){const e=evPrep(S.event.events.find(x=>x.id===id));const go_=()=>{const inc=evRegIncome(e);e.actualItems=[...(inc?[{item:'報名費',price:String(e.fee),qty:String(e.regs.filter(r=>r.paid).length),inc:String(inc),exp:''}]:[]),...e.budgetItems.filter(x=>x.item&&!(inc&&/報名/.test(x.item))).map(x=>({item:x.item,price:x.price,qty:x.qty,inc:x.inc,exp:x.exp}))];
    if(!e.actualCount)e.actualCount=String(e.regs.length);log(e.title+' 結案收支帶入');save();render();toast('已帶入，請依實際金額修改')};
  if(e.actualItems.some(x=>x.item))confirmBox('已經有收支結算項目，要用預算和報名費重新帶入嗎？',go_);else go_()}
function evLiaisonDraft(id){const e=evPrep(S.event.events.find(x=>x.id===id));const L=e.liaison;
  if(!L.subject)L.subject=`花蓮業務中心辦理「${e.title}」`;
  if(!L.body)L.body=[`花蓮業務中心訂於 ${fmtD(e.date)}${e.time?' '+e.time:''}${e.place?'於'+e.place:''}舉辦「${e.title}」。`,e.purpose?`活動目的：${e.purpose}`:'',e.target?`參加對象：${e.target}`:'','鑑請公司惠予同意。'].filter(Boolean).join('\n');
  if(!L.attach)L.attach='活動企劃書';if(!L.applicant&&ROLE==='boss')L.applicant=S.team.bossName||(typeof ME!=='undefined'&&ME&&ME.display_name)||'';save();render();toast('已產生草稿，請修改內文')}
async function evDocDl(id,kind){const e=evPrep(S.event.events.find(x=>x.id===id));
  if(kind==='liaison'&&!window.LIAISON_TPL){await new Promise(ok=>{const s=document.createElement('script');s.src='lib/liaison-tpl.js';s.onload=ok;s.onerror=ok;document.head.appendChild(s)})}
  if(!await coLib()||(kind==='liaison'&&!window.LIAISON_TPL)){toast('載入失敗，請連上網路後再試');return}
  const dateText=e.date?CoDoc.roc(e.date).replace(/ /g,'')+(e.time?'　'+e.time:''):'';
  try{let out,name;const base={...e,dateText,headcount:e.headcount||(e.cap?e.cap+' 人':''),actualCount:e.actualCount||(e.regs.length?e.regs.length+' 人':'')};
    if(kind==='plan'){out=await CoDoc.planDocx2(base);name='活動企劃書'}
    if(kind==='close'){out=await CoDoc.closeDocx(base);name='活動成果報告書'}
    if(kind==='liaison'){if(!e.liaison.subject){toast('請先填主旨');return}out=await CoDoc.liaisonDocx(e.liaison);name='業務連繫單'}
    dl(`${name}_${e.title.slice(0,24)}.docx`,new Blob([out],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));toast('已產生 Word')}
  catch(err){console.warn(err);toast('產生失敗，請再試一次')}}
/* 總務財務組：活動收支 */
function finEventsView(){const ed=ROLE==='boss'||ROLE==='fin';const L=S.event.events.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const booked=e=>S.fin.entries.filter(x=>x.evId===e.id&&x.type==='收入').reduce((s,x)=>s+(+x.amount||0),0);
  const rows=L.map(e=>{evPrep(e);const cl=S.org.claims.filter(c=>c.evId===e.id);const clT=cl.reduce((s,c)=>s+clmTotal(c),0);const pend=cl.filter(c=>c.st!=='已撥款').length;
    const due=e.fee?e.regs.length*e.fee:0,got=evRegIncome(e),gap=got-booked(e);
    return[`<a href="#" onclick="TAB.ev='${e.id}';TAB.evDoc='close';go('event');return false"><b>${esc(e.title)}</b></a><br><span class="mute">${fmtD(e.date)}・${esc(GUI[e.g]?.short||GROUPS[e.g]?.name||'')}主辦</span>`,
      e.fee?`已收 $${money(got)}／應收 $${money(due)}${got<due?`<br><span class="tag w">還差 $${money(due-got)}</span>`:' <span class="tag ok">收齊</span>'}`:'<span class="mute">免費</span>',
      gap>0?(ed?`<button class="btn sm p" onclick="finBookFee('${e.id}')">記入帳本 $${money(gap)}</button>`:`<span class="tag w">$${money(gap)} 未入帳</span>`):got?'<span class="tag ok">已入帳</span>':'—',
      cl.length?`$${money(clT)}（${cl.length} 張${pend?`，${pend} 張未撥款`:''}）`:'—']});
  const unpaid=[];S.event.events.filter(e=>e.fee>0).forEach(e=>e.regs.filter(r=>!r.paid).forEach(r=>unpaid.push({e,r})));
  return`<div class="note">這裡的活動來自「活動與課程報名」，也就是業務推動組、組織發展組、教育訓練組開的活動。總務在這裡收報名費、把報名費記入帳本、追請款單。點活動名稱可以看結案報告。</div>`+
    table(['活動','報名費','記入帳本','請款單'],rows,'還沒有活動')+
    `<div class="card" style="margin-top:14px"><h3><span class="ttl">還沒繳報名費（${unpaid.length} 人）</span><span class="sp"></span>${unpaid.length?`<button class="btn sm teal" onclick="copy(finFeeText())">複製 LINE 催繳文字</button>`:''}</h3>`+
    table(['姓名','單位','活動','#金額',''],unpaid.map(({e,r})=>[`<b>${esc(r.name)}</b>`,esc(r.unit||''),esc(e.title),money(e.fee),ed?`<button class="btn sm" onclick="regPaid('${e.id}','${r.id}',true);toast('${esc(r.name)} 已繳費')">標記已繳</button>`:'']),'全部都繳清了')+`</div>`}
