/* ========== 總務財務組：年度報表、收費對帳、每月帳目核對 ========== */
"use strict";
const finAmt=e=>(e.type==='收入'?1:-1)*(+e.amount||0);
function finBalBefore(fund,date){return(+S.fin.opening[fund]||0)+S.fin.entries.filter(e=>e.fund===fund&&e.date<date).reduce((s,e)=>s+finAmt(e),0)}
function finSumM(fund,m,type){return S.fin.entries.filter(e=>e.fund===fund&&(e.date||'').startsWith(m)&&e.type===type).reduce((s,e)=>s+(+e.amount||0),0)}
const finSM=v=>(v<0?'−$':'$')+money(Math.abs(v));
function finChecks(){return S.fin.checks=S.fin.checks||{}}

/* ---- 年度報表 ---- */
function finYearView(ed){const y=+(TAB.finY||today().slice(0,4));const ms=Array.from({length:12},(_,i)=>`${y}-${pad(i+1)}`);const nowM=ym();const ck=finChecks();
  let h=`<div class="bar"><button class="btn sm" aria-label="前一年" onclick="TAB.finY=${y-1};render()">${I('left',16)}</button><b style="font-size:17px">${y} 年</b><button class="btn sm" aria-label="下一年" onclick="TAB.finY=${y+1};render()">${I('right',16)}</button><span class="sp"></span><button class="btn" onclick="finYearCsv(${y})">匯出 Excel</button><button class="btn" onclick="finYearPrint(${y})">列印年度報表</button></div>`;
  h+=`<div class="grid g2">`+FUNDS.map(f=>{const st=finBalBefore(f,`${y}-01-01`);let run=st;let ti=0,to=0;
    const rows=ms.map(m=>{const i=finSumM(f,m,'收入'),o=finSumM(f,m,'支出');run+=i-o;ti+=i;to+=o;const c=ck[f+'|'+m];const fut=m>nowM;
      return[`${+m.slice(5)} 月`,i?money(i):'—',o?money(o):'—',fut?'':`<b>${finSM(run)}</b>`,c?`<span class="tag ${c.diff?'w':'ok'}" title="${esc(c.by||'')} ${esc(c.at||'')}">${c.diff?'差 '+finSM(c.diff):'已核對'}</span>`+(ed?` <a href="#" class="mute" onclick="finCheck('${f}','${m}');return false">改</a>`:''):fut?'':(ed?`<button class="btn sm" onclick="finCheck('${f}','${m}')">核對</button>`:'<span class="mute">未核對</span>')]});
    rows.push(['<b>合計</b>',`<b>${money(ti)}</b>`,`<b>${money(to)}</b>`,`<b>${finSM(st+ti-to)}</b>`,'']);
    return`<div class="card"><h3><span class="ttl">${f}</span><span class="sp"></span><span class="mute">年初 ${finSM(st)}</span></h3>`+table(['月份','#收入','#支出','#月底結餘','核對'],rows,'')+`</div>`}).join('')+`</div>`;
  const cat={};S.fin.entries.filter(e=>(e.date||'').startsWith(String(y))).forEach(e=>{const k=e.fund+'|'+e.type+'|'+(e.cat||'未分類');cat[k]=(cat[k]||0)+(+e.amount||0)});
  const ks=Object.keys(cat).sort((a,b)=>a.split('|')[0].localeCompare(b.split('|')[0])||b.split('|')[1].localeCompare(a.split('|')[1])||cat[b]-cat[a]);
  h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">${y} 年分類統計</span></h3>`+table(['帳別','收支','分類','#金額'],ks.map(k=>{const[f,t,c]=k.split('|');return[esc(f),`<span class="tag ${t==='收入'?'ok':'bad'}">${t}</span>`,esc(c),money(cat[k])]}),'這一年還沒有收支')+`</div>`;
  h+=`<p class="mute">「核對」是每月月底把帳上結餘和實際現金／存摺金額對一次，有差額會標出來，方便年底交接。</p>`;
  return h}
function finCheck(f,m){const end=m===ym()?today():(()=>{const[y,mm]=m.split('-').map(Number);return iso(new Date(y,mm,0))})();const book=finBalBefore(f,addDays(end,1));const c=finChecks()[f+'|'+m]||{};
  form(`${f}・${+m.slice(5)} 月帳目核對`,[{k:'actual',label:`實際金額（現金＋存摺）；帳上結餘 $${money(book)}`,type:'number',req:1},{k:'by',label:'核對人',half:1},{k:'at',label:'核對日期',type:'date',half:1},{k:'memo',label:'差額說明（選填）'}],{actual:c.actual??book,by:c.by||(CLOUD&&ME?ME.display_name||'':''),at:c.at||today(),memo:c.memo||''},o=>{const diff=(+o.actual||0)-book;finChecks()[f+'|'+m]={actual:+o.actual||0,book,diff,by:o.by,at:o.at,memo:o.memo};log(`${f} ${m} 帳目核對${diff?'，差額 '+diff:''}`)},c.at?`<button class="btn danger-t" onclick="closeModal();delete S.fin.checks['${f}|${m}'];save();render()">取消核對</button>`:'')}
function finYearRows(y){const out=[];FUNDS.forEach(f=>{let run=finBalBefore(f,`${y}-01-01`);for(let i=1;i<=12;i++){const m=`${y}-${pad(i)}`;const a=finSumM(f,m,'收入'),b=finSumM(f,m,'支出');run+=a-b;const c=finChecks()[f+'|'+m];out.push({f,m,a,b,run,c})}});return out}
function finYearCsv(y){csv(`總務財務年度報表_${y}.csv`,['帳別','月份','收入','支出','月底結餘','核對','核對人'],finYearRows(y).map(r=>[r.f,r.m,r.a,r.b,r.run,r.c?(r.c.diff?'差額 '+r.c.diff:'已核對'):'',r.c?.by||'']))}
function finYearPrint(y){const R=finYearRows(y);
  const block=f=>{const L=R.filter(r=>r.f===f);const st=finBalBefore(f,`${y}-01-01`);const ti=L.reduce((s,r)=>s+r.a,0),to=L.reduce((s,r)=>s+r.b,0);
    return`<h2>${f}</h2><table><tr><th>月份</th><th class="n">收入</th><th class="n">支出</th><th class="n">月底結餘</th><th>核對</th></tr><tr><td>年初結餘</td><td></td><td></td><td class="n">${money(st)}</td><td></td></tr>${L.map(r=>`<tr><td>${+r.m.slice(5)} 月</td><td class="n">${r.a?money(r.a):''}</td><td class="n">${r.b?money(r.b):''}</td><td class="n">${money(r.run)}</td><td>${r.c?(r.c.diff?'差額 '+money(r.c.diff):'✓ ')+esc(r.c.by||''):''}</td></tr>`).join('')}<tr><th>合計</th><th class="n">${money(ti)}</th><th class="n">${money(to)}</th><th class="n">${money(st+ti-to)}</th><th></th></tr></table>`};
  printHTML(`${y} 年度收支報表`,`<h1>花蓮業務中心　${y} 年度收支報表</h1><div class="m">製表：總務財務組　列印日 ${today()}</div>${FUNDS.map(block).join('')}<div style="display:flex;justify-content:space-between;margin-top:18mm;font-size:12pt"><span>製表人：</span><span>總務財務組主委：</span><span>單位主管：</span></div>`,`h2{font-size:13pt;margin:14px 0 6px}`)}

/* ---- 收費對帳：活動報名費 已收／未收、是否已記入收支帳 ---- */
function finFeeView(){const ed=ROLE==='boss'||ROLE==='fin';const L=S.event.events.filter(e=>e.fee>0).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const unpaid=[];L.forEach(e=>e.regs.filter(r=>!r.paid).forEach(r=>unpaid.push({e,r})));
  const booked=e=>S.fin.entries.filter(x=>x.evId===e.id&&x.type==='收入').reduce((s,x)=>s+(+x.amount||0),0);
  let h=`<div class="kgrid" style="margin-bottom:14px"><div class="kpi a"><div class="l">未繳費</div><div class="v">${unpaid.length} 人</div><div class="s">共 $${money(unpaid.reduce((s,x)=>s+x.e.fee,0))}</div></div><div class="kpi g"><div class="l">已收報名費</div><div class="v">$${money(L.reduce((s,e)=>s+evRegIncome(e),0))}</div></div><div class="kpi"><div class="l">已收但還沒入帳</div><div class="v">$${money(L.reduce((s,e)=>s+Math.max(0,evRegIncome(e)-booked(e)),0))}</div></div></div>`;
  h+=`<div class="card"><h3><span class="ttl">各活動收費</span></h3>`+table(['活動','#應收','#已收','#未收','#已入帳',''],L.map(e=>{const due=e.regs.length*e.fee,got=evRegIncome(e),bk=booked(e);const gap=got-bk;
    return[`<b>${esc(e.title)}</b><br><span class="mute">${fmtD(e.date)}・每人 $${money(e.fee)}・${e.regs.length} 人報名</span>`,money(due),money(got),due-got?`<span class="warn-t">${money(due-got)}</span>`:'0',bk?money(bk):'—',
      gap>0&&ed?`<button class="btn sm p" onclick="finBookFee('${e.id}')">記入收支帳 $${money(gap)}</button>`:gap>0?'<span class="tag w">未入帳</span>':got?'<span class="tag ok">已入帳</span>':'']}),'還沒有收費的活動')+`</div>`;
  h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">未繳費名單</span><span class="sp"></span>${unpaid.length?`<button class="btn sm teal" onclick="copy(finFeeText())">複製 LINE 催繳文字</button>`:''}</h3>`+
    table(['姓名','單位','活動','#金額',ed?'已繳':''],unpaid.map(({e,r})=>[`<b>${esc(r.name)}</b>`,esc(r.unit||''),esc(e.title)+`<br><span class="mute">${fmtD(e.date)}</span>`,money(e.fee),ed?`<button class="btn sm" onclick="regPaid('${e.id}','${r.id}',true);toast('${esc(r.name)} 已繳費')">標記已繳</button>`:'']),'全部都繳清了')+`</div>`;
  return h}
function finFeeText(){const by={};S.event.events.filter(e=>e.fee>0).forEach(e=>{const u=e.regs.filter(r=>!r.paid);if(u.length)by[e.id]={e,u}});
  return'【報名費繳費提醒】\n'+Object.values(by).map(({e,u})=>`\n▸ ${e.title}（${fmtD(e.date)}，每人 $${money(e.fee)}）\n${u.map(r=>'　'+r.name+(r.unit?'（'+r.unit+'）':'')).join('\n')}`).join('\n')+'\n\n請以上夥伴儘快向總務財務組繳費，謝謝！'}
function finBookFee(id){const e=S.event.events.find(x=>x.id===id);if(!e)return;const bk=S.fin.entries.filter(x=>x.evId===e.id&&x.type==='收入').reduce((s,x)=>s+(+x.amount||0),0);const gap=evRegIncome(e)-bk;if(gap<=0)return;
  form('記入收支帳',[{k:'fund',label:'帳別',type:'select',opts:FUNDS,half:1},{k:'date',label:'入帳日期',type:'date',req:1,half:1},{k:'amount',label:'金額',type:'number',req:1,half:1},{k:'cat',label:'分類',list:S.fin.cats['收入'],half:1},{k:'note',label:'摘要'},{k:'handler',label:'經手人'}],
    {fund:'營運基金',date:today(),amount:gap,cat:S.fin.cats['收入'].find(c=>/報名|活動/.test(c))||'活動報名費',note:`${e.title} 報名費（${e.regs.filter(r=>r.paid).length} 人）`,handler:''},
    o=>{if(!(o.amount>0)){toast('金額要大於 0');return false}S.fin.entries.push({id:uid(),type:'收入',evId:e.id,voucher:'',...o});log(`${e.title} 報名費 ${o.amount} 記入${o.fund}`)})}

/* ---- 三本帳：舊名稱「公積金」改為「公基金」 ---- */
function finNorm(){if(!(ROLE==='boss'||ROLE==='fin'))return;let ch=false;
  const REN={'公積金':'公基金','課程結餘款':'教育訓練費用'};for(const e of S.fin.entries)if(REN[e.fund]){e.fund=REN[e.fund];ch=true}
  const o=S.fin.opening||{};for(const[a,b]of Object.entries(REN))if(a in o){if(o[b]==null||o[b]==='')o[b]=o[a];delete o[a];ch=true}
  for(const f of FUNDS)if(!(f in o)){o[f]='';ch=true}S.fin.opening=o;
  const c=S.fin.checks||{};for(const k of Object.keys(c)){const[a,m]=k.split('|');if(REN[a]){c[REN[a]+'|'+m]=c[k];delete c[k];ch=true}}
  if(ch&&can('fin'))save()}
function finItems(){const s=new Set([...S.fin.cats['收入'],...S.fin.cats['支出']]);S.fin.entries.forEach(e=>e.cat&&s.add(e.cat));return[...s]}

/* ---- 活動記帳：一次記一場活動的多筆品項 ---- */
function finActEntry(){const acts=[...new Set(['月例會&慶生',...S.fin.entries.filter(e=>e.type==='支出').map(e=>e.cat).filter(Boolean)])].slice(0,40);
  const evs=S.event.events.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,30);
  modal(`<h2>活動記帳</h2><p class="mute" style="margin-top:-6px">一場活動買了好幾樣東西，一次記完。例如月例會&慶生：水果、蛋糕、餅乾、飲料。</p>
  <div class="row2"><label class="f"><span>帳別</span><select id="fa_f">${FUNDS.map(f=>`<option${f==='營運基金'?' selected':''}>${f}</option>`).join('')}</select></label><label class="f"><span>日期</span><input id="fa_d" type="date" value="${today()}"></label></div>
  <label class="f"><span>活動（項目）</span><input id="fa_a" list="fa_al" value="月例會&慶生"><datalist id="fa_al">${acts.map(a=>`<option value="${esc(a)}">`).join('')}</datalist></label>
  <label class="f"><span>相關活動報名（選填）</span><select id="fa_e"><option value="">不指定</option>${evs.map(e=>`<option value="${e.id}">${fmtD(e.date)} ${esc(e.title)}</option>`).join('')}</select></label>
  <label class="f"><span>支出明細（一行一筆：品項 金額）</span><textarea id="fa_l" rows="6" placeholder="水果 680\n蛋糕 470\n餅乾 300\n飲料 740"></textarea></label>
  <div class="row2"><label class="f"><span>同時記收入（選填，例：總公司匯入款）</span><input id="fa_ii" placeholder="總公司匯入款"></label><label class="f"><span>收入金額</span><input id="fa_ia" type="number"></label></div>
  <label class="f"><span>收入備註（例：3月慶生）</span><input id="fa_in"></label>
  <div class="mute" id="fa_sum"></div>
  <div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="fa_ok">記入帳本</button></div>`,m=>{
    const q=s=>m.querySelector(s);
    const parse=()=>splitLines(q('#fa_l').value).map(l=>{const mm=l.match(/^(.*?)[\s:：$]*([\d,]+)\s*元?$/);return mm?{note:mm[1].trim()||'品項',amount:+mm[2].replace(/,/g,'')}:null}).filter(x=>x&&x.amount>0);
    const upd=()=>{const L=parse();q('#fa_sum').textContent=L.length?`支出 ${L.length} 筆，合計 $${money(L.reduce((s,x)=>s+x.amount,0))}`:''};q('#fa_l').oninput=upd;
    q('#fa_ok').onclick=()=>{const L=parse();const act=q('#fa_a').value.trim();const ia=+q('#fa_ia').value||0;if(!act){toast('請填活動');return}if(!L.length&&!ia){toast('請填支出明細或收入');return}
      const base={fund:q('#fa_f').value,date:q('#fa_d').value||today(),evId:q('#fa_e').value||'',handler:''};
      L.forEach(x=>S.fin.entries.push({id:uid(),...base,type:'支出',cat:act,note:x.note,amount:String(x.amount),voucher:''}));
      if(ia)S.fin.entries.push({id:uid(),...base,type:'收入',cat:q('#fa_ii').value.trim()||'總公司匯入款',note:q('#fa_in').value.trim()||act,amount:String(ia),voucher:''});
      if(!S.fin.cats['支出'].includes(act))S.fin.cats['支出'].push(act);
      log(`活動記帳：${act} ${L.length} 筆`);save();closeModal();TAB.fund=base.fund;TAB.finSec=base.fund;render();toast('已記入 '+base.fund)}})}

/* ---- 活動統計：依項目（活動）彙總，總務一眼看出每種活動花多少 ---- */
function finActsView(){const y=String(TAB.finY||today().slice(0,4));const fsel=TAB.actF||'';
  const E=S.fin.entries.filter(e=>(e.date||'').startsWith(y)&&(!fsel||e.fund===fsel));const G={};
  E.forEach(e=>{const k=(e.cat||'未填項目');const g=G[k]=G[k]||{inc:0,exp:0,days:new Set(),funds:new Set(),rows:[]};if(e.type==='收入')g.inc+=+e.amount||0;else{g.exp+=+e.amount||0;g.days.add(e.date)}g.funds.add(e.fund);g.rows.push(e)});
  const ks=Object.keys(G).sort((a,b)=>G[b].exp-G[a].exp||G[b].inc-G[a].inc);const open=TAB.actOpen||'';
  let h=`<div class="bar"><button class="btn sm" aria-label="前一年" onclick="TAB.finY=${+y-1};render()">${I('left',16)}</button><b style="font-size:17px">${y} 年</b><button class="btn sm" aria-label="下一年" onclick="TAB.finY=${+y+1};render()">${I('right',16)}</button><select onchange="TAB.actF=this.value;render()"><option value="">三本帳合計</option>${FUNDS.map(f=>`<option${f===fsel?' selected':''}>${f}</option>`).join('')}</select><span class="sp"></span><button class="btn" onclick="finActsCsv()">匯出 Excel</button></div>`;
  h+=`<div class="note">依「項目」彙總，每場活動用「活動記帳」記，這裡就會自動算出舉辦幾次、共花多少、平均一次多少。點項目可以看明細。</div>`;
  h+=table(['項目／活動','帳別','#次數','#支出','#平均一次','#收入'],ks.map(k=>{const g=G[k];const n=g.days.size;return[`<a href="#" onclick="TAB.actOpen=TAB.actOpen===${JSON.stringify(k).replace(/"/g,'&quot;')}?'':${JSON.stringify(k).replace(/"/g,'&quot;')};render();return false"><b>${esc(k)}</b></a>`,esc([...g.funds].join('、')),n||'—',g.exp?money(g.exp):'—',n&&g.exp?money(Math.round(g.exp/n)):'—',g.inc?money(g.inc):'—']}),'這一年還沒有收支');
  if(open&&G[open])h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">${esc(open)} 明細</span><span class="sp"></span><button class="btn sm" onclick="TAB.actOpen='';render()">關閉</button></h3>`+table(['日期','帳別','收支','備註／明細','#金額'],G[open].rows.sort((a,b)=>a.date.localeCompare(b.date)).map(e=>[fmtD(e.date),esc(e.fund),`<span class="tag ${e.type==='收入'?'ok':'bad'}">${e.type}</span>`,esc(e.note||''),money(e.amount)]),'')+`</div>`;
  return h}
function finActsCsv(){const y=String(TAB.finY||today().slice(0,4));csv(`活動統計_${y}.csv`,['日期','帳別','項目','收支','備註','金額'],S.fin.entries.filter(e=>(e.date||'').startsWith(y)).sort((a,b)=>(a.cat||'').localeCompare(b.cat||'')||a.date.localeCompare(b.date)).map(e=>[e.date,e.fund,e.cat||'',e.type,e.note||'',+e.amount||0]))}

/* ---- 匯入 Excel 帳本（財務支出檔：每個工作表一本帳，欄位 日期／項目／收入／支出／餘額／備註） ---- */
function finFundOf(title){title=String(title||'');if(/公基金|公積金/.test(title))return'公基金';if(/營運|日常/.test(title))return'營運基金';if(/訓練|課程/.test(title))return'教育訓練費用';return''}
function finImport(){const inp=document.createElement('input');inp.type='file';inp.accept='.xlsx';inp.onchange=async()=>{const f=inp.files[0];if(!f)return;
  if(!window.JSZip&&typeof coLib==='function')await coLib();if(!window.JSZip){toast('載入失敗，請連上網路後再試');return}
  try{const res=await finReadXlsx(await f.arrayBuffer());finImportPreview(res)}catch(e){console.warn(e);toast('讀不到這個檔案：'+e.message)}};inp.click()}
async function finReadXlsx(buf){return(await finSheets(buf)).map(finParseSheet).filter(Boolean)}
async function finSheets(buf){const z=await JSZip.loadAsync(buf);const X=s=>new DOMParser().parseFromString(s,'application/xml');
  const ss=z.file('xl/sharedStrings.xml')?[...X(await z.file('xl/sharedStrings.xml').async('string')).getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(t=>t.textContent).join('')):[];
  const wb=X(await z.file('xl/workbook.xml').async('string'));const rels=X(await z.file('xl/_rels/workbook.xml.rels').async('string'));
  const rmap={};[...rels.getElementsByTagName('Relationship')].forEach(r=>rmap[r.getAttribute('Id')]=r.getAttribute('Target'));
  const out=[];
  for(const sh of [...wb.getElementsByTagName('sheet')]){const rid=sh.getAttribute('r:id')||sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');let tg=rmap[rid]||'';tg=tg.replace(/^\/?xl\//,'').replace(/^\//,'');const fx=z.file('xl/'+tg);if(!fx)continue;
    const doc=X(await fx.async('string'));const rows=[];
    for(const r of [...doc.getElementsByTagName('row')]){const vals={};for(const c of [...r.getElementsByTagName('c')]){const ref=c.getAttribute('r')||'';const col=ref.replace(/\d+/g,'');const t=c.getAttribute('t');const v=c.getElementsByTagName('v')[0];const is=c.getElementsByTagName('is')[0];
      let val=v?v.textContent:is?[...is.getElementsByTagName('t')].map(x=>x.textContent).join(''):null;if(t==='s'&&val!=null)val=ss[+val];else if(t!=='str'&&t!=='inlineStr'&&val!=null&&val!==''&&!isNaN(+val))val=+val;vals[col]=val}vals._r=+r.getAttribute('r')||0;rows.push(vals)}
    out.push({name:sh.getAttribute('name'),rows})}
  return out}
function finXDate(v){if(v==null||v==='')return'';if(typeof v==='number'){const d=new Date(Math.round((v-25569)*864e5));return`${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`}
  const m=String(v).trim().match(/^(\d{2,4})[\/.\-年](\d{1,2})[\/.\-月](\d{1,2})/);if(!m)return'';let y=+m[1];if(y<1000)y+=1911;return`${y}-${pad(+m[2])}-${pad(+m[3])}`}
function finParseSheet(sh){let hi=-1,cols={};
  sh.rows.forEach((r,i)=>{if(hi>=0)return;const ent=Object.entries(r);const f=k=>(ent.find(([c,v])=>String(v??'').replace(/\s/g,'')===k)||[])[0];if(f('日期')&&(f('收入')||f('支出'))){hi=i;cols={d:f('日期'),item:f('項目'),inc:f('收入'),exp:f('支出'),note:f('備註'),bal:f('餘額')}}});
  if(hi<0)return null;const title=sh.rows.slice(0,hi).map(r=>Object.values(r).filter(Boolean).join(' ')).join(' ');const fund=finFundOf(title)||finFundOf(sh.name);
  let lastD='',lastItem='',opening=null,openDate='',lastBal=null;const entries=[],skipped=[];
  sh.rows.slice(hi+1).forEach((r,i)=>{const d=finXDate(r[cols.d]);if(d)lastD=d;let item=r[cols.item]!=null?String(r[cols.item]).trim():'';const note=r[cols.note]!=null?String(r[cols.note]).trim():'';
    const inc=+String(r[cols.inc]??'').replace(/,/g,'')||0,exp=+String(r[cols.exp]??'').replace(/,/g,'')||0;
    const bv=typeof r[cols.bal]==='number'?r[cols.bal]:null;
    if(!d&&!item&&!note&&bv==null&&(inc||exp)){skipped.push({row:r._r,amount:inc||exp});return}
    if(/^\.+$|^…$/.test(item)||(!item&&!note))item=lastItem;else if(!item)item=note;
    if(/前期結餘|前結餘|上期結餘|^.*結餘$/.test(item)&&opening==null&&!entries.length){const v=bv!=null?bv:(inc||exp||null);if(v!=null){opening=v;openDate=lastD;lastBal=v}return}
    if(bv!=null)lastBal=bv;
    if(!inc&&!exp)return;lastItem=item;
    const mk=(type,amount)=>({id:'imp_'+fund+'_'+(lastD||'x')+'_'+i+'_'+type,fund,date:lastD,type,amount:String(amount),cat:item,note:note===item?'':note,voucher:'',handler:'',src:'Excel 匯入'});
    if(inc)entries.push(mk('收入',inc));if(exp)entries.push(mk('支出',exp))});
  return{name:sh.name,title:title.trim(),fund,opening,openDate,entries,skipped,lastBal}}
function finImportPreview(res){const ok=res.filter(r=>r.fund);if(!ok.length){toast('找不到帳本工作表（需要有 日期、收入、支出 欄位）');return}
  const ex=new Set(S.fin.entries.map(e=>e.id));
  modal(`<h2>匯入 Excel 帳本</h2><p class="mute" style="margin-top:-6px">讀到 ${ok.length} 本帳，確認後會加入對應的帳本。同一個檔案重複匯入不會重複記帳。</p>`+
   table(['工作表','對應帳本','期初結餘','#收入','#支出','#新增','對帳'],ok.map(r=>{const calc=(r.opening||0)+r.entries.reduce((s,e)=>s+finAmt(e),0);return[esc(r.name),`<b>${r.fund}</b>`,r.opening!=null?`$${money(r.opening)}<br><span class="mute">${fmtD(r.openDate)}</span>`:'—',r.entries.filter(e=>e.type==='收入').length+' 筆',r.entries.filter(e=>e.type==='支出').length+' 筆',r.entries.filter(e=>!ex.has(e.id)).length,`結餘 $${money(calc)}<br>${r.lastBal!=null?(calc===r.lastBal?' <span class="tag ok">與 Excel 相符</span>':`<br><span class="warn-t">Excel 最後餘額 $${money(r.lastBal)}</span>`):''}`]}),'')+
   ok.filter(r=>r.skipped.length).map(r=>`<div class="note warn" style="margin-top:8px">「${esc(r.name)}」有 ${r.skipped.length} 筆金額沒有日期、項目和說明，沒有匯入：${r.skipped.map(x=>`第 ${x.row} 列 $${money(x.amount)}`).join('、')}。如果是真的收支，匯入後再用「記一筆」補上。</div>`).join('')+
   `<label class="inl" style="margin-top:10px"><input type="checkbox" class="cb" id="fi_op" checked>用 Excel 的「前期結餘」當作期初餘額</label><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="fi_ok">匯入</button></div>`,m=>{
    m.querySelector('#fi_ok').onclick=()=>{let n=0;const useOp=m.querySelector('#fi_op').checked;
      ok.forEach(r=>{if(useOp&&r.opening!=null)S.fin.opening[r.fund]=String(r.opening);r.entries.forEach(e=>{if(!S.fin.entries.some(x=>x.id===e.id)){S.fin.entries.push(e);n++}if(e.cat){const t=e.type;if(!S.fin.cats[t].includes(e.cat))S.fin.cats[t].push(e.cat)}})});
      log(`匯入 Excel 帳本 ${n} 筆`);save();closeModal();render();toast(`已匯入 ${n} 筆`)}})}

/* ---- 同仁生日與慶生會提醒（慶生會在每月月例會舉辦，前一個月提醒） ---- */
function bdays(){return S.fin.bdays=S.fin.bdays||[]}
function bdayOf(m){const mo=+m.slice(5);return bdays().filter(b=>+String(b.md||'').split('-')[0]===mo).sort((a,b)=>a.md.localeCompare(b.md))}
function bdayMeet(m){const set=(S.fin.bdayDates||{})[m];if(set)return{date:set,src:'set'};const c=(S.edu.courses||[]).filter(c=>(c.date||'').startsWith(m)&&/月例會/.test((c.topic||'')+(c.cat||''))).sort((a,b)=>a.date.localeCompare(b.date))[0];return c?{date:c.date,src:'course'}:null}
function bdayAlert(){if(!(ROLE==='boss'||ROLE==='fin'))return null;const nm=shiftM(ym(),1);const L=bdayOf(nm);if(!L.length||(S.fin.bdayDone||{})[nm])return null;return{m:nm,L,meet:bdayMeet(nm)}}
function bdayNote(){const a=bdayAlert();if(!a)return'';const mo=+a.m.slice(5);
  return`<div class="note b12" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${avatar('fin',28)}<span class="grow"><b>${mo} 月壽星 ${a.L.length} 位</b>：${a.L.map(b=>esc(b.name)).join('、')}。慶生會在 ${a.meet?fmtD(a.meet.date)+' 月例會':mo+' 月月例會（日期待定）'}，請先準備蛋糕和禮物，並向總公司申請慶生補助。</span><button class="btn sm gold" onclick="TAB.finSec='bday';TAB.bdM='${a.m}';go('fin')">查看</button></div>`}
function bdayView(ed){const m=TAB.bdM||shiftM(ym(),1);const L=bdayOf(m);const meet=bdayMeet(m);const done=(S.fin.bdayDone||{})[m];
  let h=`<div class="bar"><button class="btn sm" aria-label="上個月" onclick="TAB.bdM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" value="${m}" onchange="TAB.bdM=this.value;render()"><button class="btn sm" aria-label="下個月" onclick="TAB.bdM=shiftM('${m}',1);render()">${I('right',16)}</button><span class="sp"></span>${ed?`<button class="btn p" onclick="bdayEdit()">${I('plus',15)}新增生日</button><button class="btn" onclick="bdayBatch()">批次貼上</button>`:''}</div>`;
  h+=`<div class="kgrid" style="margin-bottom:14px"><div class="kpi g"><div class="l">${+m.slice(5)} 月壽星</div><div class="v">${L.length} 位</div></div><div class="kpi"><div class="l">慶生會（月例會）</div><div class="v sm">${meet?fmtD(meet.date):'未定'}</div><div class="s">${meet?.src==='course'?'從課表的月例會帶入':meet?'手動設定':'課表上找不到月例會'}${ed?` ・<a href="#" onclick="bdaySetDate('${m}');return false">設定日期</a>`:''}</div></div><div class="kpi a"><div class="l">準備狀態</div><div class="v sm">${done?'已準備':'未準備'}</div><div class="s">${ed?`<a href="#" onclick="S.fin.bdayDone=S.fin.bdayDone||{};S.fin.bdayDone['${m}']=${done?'false':'true'};save();render();return false">${done?'改回未準備':'標記已準備'}</a>`:''}</div></div></div>`;
  h+=`<div class="note">每個月 1 日起，Athena 和總務財務組首頁會提醒<b>下個月</b>的壽星名單，讓你有一個月準備蛋糕、禮物和申請總公司慶生補助。標記「已準備」後提醒就會消失。</div>`;
  h+=`<div class="card"><h3><span class="ttl">${+m.slice(5)} 月壽星</span><span class="sp"></span>${L.length?`<button class="btn sm teal" onclick="copy(bdayText('${m}'))">複製 LINE 慶生文字</button>`:''}</h3>`+table(['生日','姓名','單位',''],L.map(b=>[`${+b.md.split('-')[0]}/${+b.md.split('-')[1]}`,`<b>${esc(b.name)}</b>`,esc(b.unit||''),ed?`<button class="btn sm" onclick="bdayEdit('${b.id}')">編輯</button>`:'']),'這個月沒有壽星')+`</div>`;
  const all=bdays().slice().sort((a,b)=>(a.md||'').localeCompare(b.md||''));
  h+=`<details class="card" style="margin-top:14px"><summary style="cursor:pointer;font-weight:600">全部同仁生日（${all.length} 位）</summary><div style="margin-top:10px">`+table(['生日','姓名','單位',''],all.map(b=>[`${+b.md.split('-')[0]}/${+b.md.split('-')[1]}`,`<b>${esc(b.name)}</b>`,esc(b.unit||''),ed?`<button class="btn sm" onclick="bdayEdit('${b.id}')">編輯</button>`:'']),'還沒有生日資料')+`</div></details>`;
  h+=`<p class="mute">生日只存月和日，只有單位主管和各組負責人看得到。</p>`;
  return h}
function bdayMD(v){const m=String(v||'').trim().match(/(?:(\d{2,4})[\/.\-年])?(\d{1,2})[\/.\-月](\d{1,2})/);if(!m)return'';const mo=+m[2],d=+m[3];if(mo<1||mo>12||d<1||d>31)return'';return`${pad(mo)}-${pad(d)}`}
function bdayEdit(id){const b=id?bdays().find(x=>x.id===id):{};form(id?'編輯生日':'新增生日',[{k:'name',label:'姓名',req:1,half:1,list:S.roster.map(p=>p.name)},{k:'unit',label:'單位',half:1},{k:'md',label:'生日（月/日，例：3/15）',req:1}],{...b,md:b.md?`${+b.md.split('-')[0]}/${+b.md.split('-')[1]}`:''},o=>{const md=bdayMD(o.md);if(!md){toast('生日格式：月/日，例如 3/15');return false}const p=S.roster.find(x=>x.name===o.name);const v={name:o.name,unit:o.unit||(p?p.dept||'':''),md};if(id)Object.assign(b,v);else bdays().push({id:uid(),...v});log((id?'修改':'新增')+'生日：'+o.name)},id?`<button class="btn danger-t" onclick="closeModal();delItem(bdays(),'${id}')">刪除</button>`:'')}
function bdayBatch(){modal(`<h2>批次貼上生日</h2><p class="mute">一行一人：「姓名 生日」，生日可寫 3/15、03-15 或 75/3/15（年份不會存）。姓名已存在會更新生日。</p><textarea id="bb" rows="10" placeholder="陳怡君 3/15\n林志明 11/2"></textarea><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="bbok">匯入</button></div>`,m=>{m.querySelector('#bbok').onclick=()=>{let n=0,bad=0;
  for(const l of splitLines(m.querySelector('#bb').value)){const p=l.split(/[\s,，\t]+/).filter(Boolean);const md=bdayMD(p.slice(1).join(' '))||bdayMD(p.find(x=>/\d/.test(x)));const name=p.find(x=>!/\d/.test(x));if(!name||!md){bad++;continue}
    const ex=bdays().find(x=>x.name===name);const r=S.roster.find(x=>x.name===name);if(ex)ex.md=md;else bdays().push({id:uid(),name,unit:r?r.dept||'':'',md});n++}
  log('批次匯入生日 '+n+' 筆');save();closeModal();render();toast(`已匯入 ${n} 位${bad?`，${bad} 行看不懂`:''}`)}})}
function bdaySetDate(m){const cur=bdayMeet(m);form(`${+m.slice(5)} 月慶生會日期`,[{k:'d',label:'月例會日期（留空＝從課表帶入）',type:'date'}],{d:(S.fin.bdayDates||{})[m]||''},o=>{S.fin.bdayDates=S.fin.bdayDates||{};if(o.d)S.fin.bdayDates[m]=o.d;else delete S.fin.bdayDates[m]})}
function bdayText(m){const L=bdayOf(m);const meet=bdayMeet(m);return`🎂 ${+m.slice(5)} 月壽星 🎂\n\n${L.map(b=>`🎉 ${b.name}${b.unit?'（'+b.unit+'）':''} ${+b.md.split('-')[0]}/${+b.md.split('-')[1]}`).join('\n')}\n\n${meet?fmtD(meet.date)+' ':''}月例會一起幫壽星慶生，祝生日快樂！`}
/* 每月提醒一次瀏覽器通知（已開啟通知權限時） */
function bdayPing(){const a=bdayAlert();if(!a||typeof Notification==='undefined'||Notification.permission!=='granted')return;const k='hl_bday_ping_'+a.m;if(localStorage.getItem(k))return;localStorage.setItem(k,'1');try{new Notification(`${+a.m.slice(5)} 月壽星 ${a.L.length} 位`,{body:a.L.map(b=>b.name).join('、')+'。請準備下個月月例會的慶生會。'})}catch(e){}}
setTimeout(()=>{try{bdayPing()}catch(e){}},5000);
