/* ========== 秘書長 Athena：年度營運總覽 ==========
   ・數字全部從各組已登記的資料即時計算，不另存一份；沒有登記就顯示「尚無資料」
   ・只有年度目標會存，放在單位主管的個人設定（user_settings「_yearGoals」），其他人看不到
   ・要多一項指標：在 YR_ROWS 加一列，dates(y) 回傳那一年每一筆的日期即可 */
"use strict";
const YR_SLOT='_yearGoals';
const yrRec=t=>()=>orgRecs(t).map(r=>r.date);
const YR_ROWS=[
  {k:'course',g:'edu',name:'上課',unit:'堂',dates:()=>(S.edu.courses||[]).filter(c=>c.status!=='已取消'&&c.topic).map(c=>c.date)},
  {k:'hire',g:'org',name:'新報聘',unit:'人',dates:yrRec('hire')},
  {k:'rookie',g:'org',name:'新秀財補',unit:'人',dates:yrRec('rookie')},
  {k:'sess',g:'org',name:'組發活動',unit:'場',dates:()=>S.org.recruits.filter(r=>ORG_SESS.includes(r.t)).map(r=>r.date)},
  {k:'event',g:'biz',name:'單位活動',unit:'場',dates:()=>S.event.events.filter(e=>e.st!=='已取消').map(e=>e.date)},
  {k:'post',g:'info',name:'粉專發文',unit:'則',dates:()=>(S.info.posts||[]).filter(p=>p.status==='已發文').map(p=>p.date)},
  {k:'task',g:null,name:'完成任務',unit:'件',dates:()=>S.tasks.filter(x=>x.status==='完成'&&x.updated).map(x=>iso(new Date(x.updated)))},
];
const yrMs=y=>Array.from({length:12},(_,i)=>`${y}-${pad(i+1)}`);
const yrCur=()=>+today().slice(0,4);
/* 這一年算到哪一天：過去的年度算整年，今年算到今天，未來的年度還沒開始 */
const yrEnd=y=>y<yrCur()?`${y}-12-31`:y===yrCur()?today():'';
function yrPast(y){const e=yrEnd(y);if(!e)return 0;const a=new Date(`${y}-01-01T00:00`),b=new Date(`${y+1}-01-01T00:00`);return Math.min(1,Math.round((new Date(addDays(e,1)+'T00:00')-a)/864e5)/Math.round((b-a)/864e5))}
function yrCount(r,y){const e=yrEnd(y),D=r.dates(y).filter(d=>d&&d.startsWith(y+'-')),ok=D.filter(d=>d<=e),lim=(y-1)+(e||'-12-31').slice(4);
  return{ms:yrMs(y).map(m=>ok.filter(d=>d.startsWith(m)).length),sum:ok.length,plan:D.length-ok.length,last:r.dates(y-1).filter(d=>d&&d.startsWith((y-1)+'-')&&d<=lim).length}}
/* 行動投保率：用件數加總後再算，不是把每月百分比平均 */
function yrMobile(y){const L=yrMs(y).map(m=>mobSum(m)),a=L.reduce((s,x)=>s+x.a,0),b=L.reduce((s,x)=>s+x.b,0);return{ms:L.map(x=>x.b?x.p:null),p:mobRate(a,b),b}}
const yrGoals=y=>((Prefs.get(YR_SLOT)||{})[y])||{};
/* 進度判斷：和「時間走到哪裡」比。第一個月資料太少，先不判斷 */
function yrPace(n,goal,y){const p=yrPast(y);if(!goal||!p)return null;if(n>=goal)return{c:'ok',t:'✓ 已達標'};if(p===1)return{c:'bad',t:'未達標'};if(p<1/12)return{c:'',t:'剛開始'};
  const r=n/(goal*p);return r>=1?{c:'ok',t:'✓ 跟上進度'}:r>=.8?{c:'w',t:'稍慢'}:{c:'bad',t:'! 落後'}}

function yrGoalEdit(y){const g=yrGoals(y),b=Math.min(y,yrCur())===y?y-1:yrCur();
  form(`${y} 年度目標`,YR_ROWS.map(r=>({k:r.k,label:`${r.name}（${r.unit}）・${b} 年${b===yrCur()?'到今天':'實際'} ${yrCount(r,b).sum}`,type:'number',half:1,ph:'不設目標就留空'})),g,o=>{
    for(const r of YR_ROWS)if(o[r.k]!==''&&!(o[r.k]>0&&Number.isInteger(o[r.k]))){toast(`「${r.name}」請填大於 0 的整數，或留空`);return false}
    yrGoalSave(y,o);return false})}
let yrBusy=false;
async function yrGoalSave(y,o){if(yrBusy)return;yrBusy=true;try{if(CLOUD&&ME){const all=await Cloud.getSettings();if(all[YR_SLOT])Prefs.data[YR_SLOT]=all[YR_SLOT]}
    await Prefs.put(YR_SLOT,{...(Prefs.get(YR_SLOT)||{}),[y]:Object.fromEntries(Object.entries(o).filter(([,v])=>v!==''))});closeModal();render();toast('年度目標已儲存')}
  catch(e){toast('沒有存到，請再按一次儲存：'+e.message,4500)}finally{yrBusy=false}}

/* 年度大事記：活動和決策放在同一條時間線 */
function yrStory(y){const L=S.event.events.filter(e=>e.date&&e.date.startsWith(y+'-')&&e.st!=='已取消').map(e=>({d:e.date,t:e.title,g:e.g,go:`TAB.ev='${e.id}';go('event')`}));
  decDb().list.filter(x=>x.date.startsWith(y+'-')).forEach(x=>L.push({d:x.date,t:x.title,dec:1,go:`TAB.boss='dec';TAB.decQ='';TAB.decG='';render()`}));
  return L.sort((a,b)=>a.d.localeCompare(b.d))}
const yrFunds=y=>{const e=yrEnd(y)||today();return FUNDS.map(f=>{const set=S.fin.opening[f]!==''&&S.fin.opening[f]!=null,L=S.fin.entries.filter(x=>x.fund===f&&(x.date||'').startsWith(y+'-')&&x.date<=e),s=t=>L.filter(x=>x.type===t).reduce((n,x)=>n+(+x.amount||0),0);return{f,i:s('收入'),o:s('支出'),bal:finBalBefore(f,addDays(e,1)),has:set||S.fin.entries.some(x=>x.fund===f)}})};

function yrView(){const y=+(TAB.yrY||yrCur()),fut=y>yrCur(),G=yrGoals(y),D=YR_ROWS.map(r=>({r,...yrCount(r,y)})),mb=yrMobile(y),nowM=ym(),past=yrPast(y);
  let h=`<div class="bar"><button class="btn sm" aria-label="前一年" onclick="TAB.yrY=${y-1};render()">${I('left',16)}</button><b style="font-size:17px">${y} 年</b><button class="btn sm" aria-label="下一年" onclick="TAB.yrY=${y+1};render()">${I('right',16)}</button><span class="sp"></span><button class="btn p" onclick="yrGoalEdit(${y})">設定 ${y} 目標</button><button class="btn" onclick="copy(yrText(${y}))">複製摘要</button><button class="btn" onclick="yrPrint(${y})">列印</button><button class="btn" onclick="yrXlsx(${y})">匯出 Excel</button></div>`;
  // Athena 的一句話
  const gs=D.filter(x=>G[x.r.k]),slow=gs.filter(x=>['w','bad'].includes(yrPace(x.sum,G[x.r.k],y)?.c)),nx=yrCur()+1;
  const say=fut?(gs.length?`${y} 年還沒開始，已經設好 ${gs.length} 項目標。`:`${y} 年還沒開始，可以先把目標定下來，設定時會附上今年的數字給你參考。`)
    :!gs.length?`${y} 年還沒設定目標，先列出各組登記的實際數字。設定目標後，我會告訴你哪些跟得上、哪些落後。`
    :slow.length?`${gs.length} 項目標裡有 ${slow.length} 項${past===1?'沒有達標':'比預定慢'}：${slow.map(x=>x.r.name).join('、')}。`:`${gs.length} 項目標${past===1?'全部達標':'都跟得上進度'}。`;
  h+=`<div class="note">${avatar('athena',34)}<span class="grow" style="min-width:200px"><b>${esc(say)}</b><br><span class="mute">${fut?'':past===1?'整年度的數字。':`一年已經過了 ${Math.floor(past*100)}%。`}數字來自各組在系統裡登記的資料，沒登記的不會算進來。</span></span>${y===yrCur()&&today().slice(5)>='11-01'&&!Object.keys(yrGoals(nx)).length?`<button class="btn sm" onclick="TAB.yrY=${nx};render();yrGoalEdit(${nx})">先設定 ${nx} 目標</button>`:''}</div>`;
  // 指標卡
  h+=`<div class="yr-k">${D.map(x=>{const goal=G[x.r.k],p=yrPace(x.sum,goal,y),none=!x.sum&&!x.plan,c=x.r.g?SLOT[x.r.g].color:SLOT.athena.color;
    const df=x.last&&!fut?x.sum-x.last:null;
    return`<div class="kpi yr-c"><div class="l"><span class="gdot" style="--gc:${c}"></span>${x.r.name}<span class="sp"></span>${p?`<span class="tag ${p.c}">${p.t}</span>`:''}</div><div class="v">${fut?(goal||'—'):none?'<small>尚無資料</small>':money(x.sum)}${none&&!fut?'':` <small>${goal&&!fut?`／${money(goal)} `:''}${x.r.unit}</small>`}</div>
    ${goal&&!fut?`<div class="yr-b" role="img" aria-label="達成 ${Math.round(x.sum/goal*100)}%${past<1?`，時間已過 ${Math.round(past*100)}%`:''}"><i style="width:${Math.min(100,x.sum/goal*100)}%"></i>${past<1?`<u style="left:${past*100}%"></u>`:''}</div>`:''}
    <div class="s">${[goal&&!fut?`達成 ${Math.round(x.sum/goal*100)}%`:fut?(goal?'年度目標':'還沒設定目標'):'',df!=null?`比去年同期${df?(df>0?'多 ':'少 ')+Math.abs(df):'持平'}`:'',x.plan?`已排 ${x.plan} ${x.r.unit}`:''].filter(Boolean).join('・')||'&nbsp;'}</div></div>`}).join('')}
    ${(()=>{const tg=+S.info.mobile.target||0;return`<div class="kpi yr-c"><div class="l"><span class="gdot" style="--gc:${SLOT.info.color}"></span>行動投保率<span class="sp"></span>${mb.b&&tg?`<span class="tag ${+mb.p>=tg?'ok':'w'}">${+mb.p>=tg?'✓ 達標':'低於目標'}</span>`:''}</div><div class="v">${mb.b?mb.p+'<small> %</small>':'<small>尚無資料</small>'}</div><div class="s">${tg?`目標 ${tg}%`:'目標在資訊推動組設定'}</div></div>`})()}</div>`;
  if(Object.keys(G).length&&!fut&&past<1)h+=`<p class="mute yr-n"><u class="yr-tick"></u>直線是今天應該走到的位置</p>`;
  if(!fut){
    // 月份總表
    const cell=(v,mx,m,t)=>m>nowM?'<td class="yr-f"></td>':v?`<td title="${esc(t)}" style="--p:${Math.round(12+v/mx*38)}%">${v}</td>`:`<td class="yr-0" title="${esc(t)}">0</td>`;
    h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">每月總表</span><span class="sp"></span><span class="mute">顏色越深，代表同一項裡數量越多</span></h3><div class="yr-tw"><table class="yr-t"><thead><tr><th>項目</th>${yrMs(y).map(m=>`<th>${+m.slice(5)}月</th>`).join('')}<th>合計</th></tr></thead><tbody>${D.map(x=>{const mx=Math.max(...x.ms,1);return`<tr><th>${x.r.name}<small>${x.r.unit}</small></th>${x.sum?x.ms.map((v,i)=>cell(v,mx,yrMs(y)[i],`${i+1} 月${x.r.name} ${v} ${x.r.unit}`)).join(''):'<td colspan="12" class="yr-0">尚無資料</td>'}<td class="yr-s">${x.sum||'—'}</td></tr>`}).join('')}
      <tr><th>行動投保率<small>%</small></th>${mb.b?mb.ms.map((v,i)=>`<td class="${v==null?'yr-f':''}">${v??''}</td>`).join(''):'<td colspan="12" class="yr-0">尚無資料</td>'}<td class="yr-s">${mb.b?mb.p:'—'}</td></tr></tbody></table></div></div>`;
    // 任務與財務
    const T=GK.map(g=>{const L=S.tasks.filter(x=>x.group===g&&((x.created||x.due||'').startsWith(y+'-')));return{g,n:L.length,d:L.filter(x=>x.status==='完成').length}});
    const fd=yrFunds(y);
    h+=`<div class="grid g2" style="margin-top:14px"><div class="card"><h3><span class="ttl">各組任務完成度</span><span class="sp"></span>${wkGo("TAB.boss='progress';render()",'看各組進度')}</h3>${T.map(x=>`<div class="yr-g"><span>${GUI[x.g].short}</span>${x.n?`<div class="prog" style="--gc:${SLOT[x.g].color}"><i style="width:${x.d/x.n*100}%"></i></div><b>${x.d}／${x.n} 件</b>`:'<span class="mute grow">這一年沒有交辦任務</span>'}</div>`).join('')}</div>
      <div class="card"><h3><span class="ttl">三本帳</span><span class="sp"></span>${wkGo(`TAB.finSec='公基金';go('fin')`,'看總務財務組')}</h3>${table(['帳別','#收入','#支出',`#${y===yrCur()?'目前':'年底'}結餘`],fd.map(x=>x.has?[x.f,money(x.i),money(x.o),`<b>${finSM(x.bal)}</b>`]:[x.f,'—','—','<span class="mute">尚無資料</span>']),'')}</div></div>`}
  const st=yrStory(y);
  h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">年度大事記</span><span class="sp"></span><span class="mute">活動和你的決策</span></h3>${st.length?`<div class="yr-l">${yrMs(y).filter(m=>st.some(x=>x.d.startsWith(m))).map(m=>`<div><b>${+m.slice(5)} 月</b>${st.filter(x=>x.d.startsWith(m)).map(x=>`<a href="#" onclick="${x.go};return false"><span class="mute">${fmtShort(x.d)}</span><span class="grow">${esc(x.t)}</span>${x.dec?'<span class="tag pu">決策</span>':x.d>today()?'<span class="tag">預定</span>':''}</a>`).join('')}</div>`).join('')}</div>`:`<p class="mute">${y} 年還沒有活動或決策紀錄。</p>`}</div>`;
  return h}

/* 摘要可以貼給團隊，所以不放財務、決策與進度判斷 */
function yrText(y){const D=YR_ROWS.map(r=>({r,...yrCount(r,y)})).filter(x=>x.sum),mb=yrMobile(y);const L=[`📊 花蓮業務中心 ${y} 年度成果${y===yrCur()?`（到 ${+today().slice(5,7)}/${+today().slice(8)}）`:''}`,''];
  D.forEach(x=>L.push(`・${x.r.name} ${money(x.sum)} ${x.r.unit}`));if(mb.b)L.push(`・行動投保率 ${mb.p}%`);if(L.length===2)L.push('還沒有登記的資料');else L.push('','謝謝每一位夥伴 💪');return L.join('\n')}
function yrTableRows(y){const G=yrGoals(y),mb=yrMobile(y);return[...YR_ROWS.map(r=>{const c=yrCount(r,y);return[`${r.name}（${r.unit}）`,...c.ms.map((v,i)=>yrMs(y)[i]>ym()?'':v),c.sum,G[r.k]||'']}),['行動投保率（%）',...mb.ms.map(v=>v??''),mb.b?mb.p:'',+S.info.mobile.target||'']]}
function yrXlsx(y){const H=['項目',...Array.from({length:12},(_,i)=>`${i+1}月`),'合計','目標'];xlsx(`年度營運總覽_${y}`,[{name:'每月總表',head:H,rows:yrTableRows(y)},{name:'三本帳',head:['帳別','收入','支出','結餘'],rows:yrFunds(y).map(x=>x.has?[x.f,x.i,x.o,x.bal]:[x.f,'','','尚無資料'])},{name:'大事記',head:['日期','內容','類型'],rows:yrStory(y).map(x=>[x.d,x.t,x.dec?'決策':'活動'])}])}
function yrPrint(y){const T=(h,R)=>`<table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${R.map(r=>`<tr>${r.map((c,i)=>`<td${i?' class="n"':''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
  printHTML(`${y} 年度營運總覽`,`<h1>花蓮業務中心　${y} 年度營運總覽</h1><div class="m">列印日 ${today()}</div>${T(['項目',...Array.from({length:12},(_,i)=>i+1+'月'),'合計','目標'],yrTableRows(y))}<h2>三本帳</h2>${T(['帳別','收入','支出','結餘'],yrFunds(y).map(x=>x.has?[x.f,money(x.i),money(x.o),money(x.bal)]:[x.f,'','','尚無資料']))}<h2>年度大事記</h2>${yrStory(y).map(x=>`<div>${fmtD(x.d)}　${esc(x.t)}${x.dec?'（決策）':''}</div>`).join('')||'尚無資料'}`,'h2{font-size:13pt;margin:16px 0 6px}table{font-size:9.5pt}th,td{padding:4px 5px}@page{size:A4 landscape}')}
