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
