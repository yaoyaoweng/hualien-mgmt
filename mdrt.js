/* ========== Ryan：MDRT 追蹤與榮譽 ==========
   年度：「2027 會籍」看的是 2026 年 1～12 月的業績。
   追蹤資料：S.biz.eipLog 裡 {t:'mdrt', y:會籍年度, n, u, goal, way:'comm|prem|inc', amt, risk, nb, as:資料日期, st, got}（組負責人以上可讀）
   榮譽榜：S.biz.months['mdrt-'+年度] = {st:'已公布', y, list:[{n,u,lv}]}（只有姓名和級別，公布後全體成員可讀）
   自訂標準：S.biz.eipLog 裡 {t:'mdstd', y, comm, prem, inc, due} */
"use strict";
/* 新台幣門檻（MDRT；COT 是 3 倍、TOT 是 6 倍）。risk：保障類最低額，三個級別都一樣；nb：收入制的新業務最低額。
   2026、2027：MDRT 官方會員資格文件的 Chinese Taiwan 欄。2028：台灣分會網站 mdrt.org.tw/member.php，還沒有對到官方文件。 */
const MD_STD={
  2026:{comm:1389600,prem:2779200,inc:2406800,riskInc:693300,due:'2026-03-01',src:'https://www.mdrt.org.tw/docs/2026_Membership_Info_Global_TCH_5-15-2025.pdf'},
  2027:{comm:1249600,prem:2499200,inc:2164300,riskInc:622200,open:'2026-11-01',due:'2027-03-15',last:'2027-12-31',src:'https://www.mdrt.org.tw/upload/docfile/20261130115012_3.pdf'},
  2028:{comm:1279700,prem:2559400,inc:2216500,src:'https://www.mdrt.org.tw/member.php',soft:1}};
const MD_LV=[['MDRT',1],['COT',3],['TOT',6]],MD_X=Object.fromEntries(MD_LV);
const MD_NAME={MDRT:'百萬圓桌會員',COT:'內閣會員',TOT:'頂尖會員'};
const MD_WAY={comm:'佣金',prem:'保費',inc:'收入'};
const MD_ST=['追蹤中','已送件','已核准'];
const mdLog=()=>S.biz.eipLog||[];
function mdStd(y){const o=mdLog().find(x=>x.t==='mdstd'&&+x.y===+y);const b=MD_STD[y];if(!o)return b||null;return{...(b||{}),comm:+o.comm,prem:+o.prem,inc:+o.inc,due:o.due||(b&&b.due)||'',riskInc:0,soft:0,own:1}}
const mdRiskMin=(s,w)=>w==='inc'?(s.riskInc||Math.round(s.comm/2)):s[w]/2;
const mdList=y=>mdLog().filter(x=>x.t==='mdrt'&&+x.y===+y);
/* 預設年度：申請截止前先看當年會籍，過了就看下一個 */
function mdY0(){const t=today(),y=+t.slice(0,4);const s=mdStd(y);return s&&t<=(s.due||y+'-03-15')?y:y+1}
const mdY=()=>+TAB.mdY||mdY0();
/* 業績排名裡這個人在業績年度的 FYC 合計；同名不同單位就不猜 */
function mdFyc(n,y){const ms=rkMonths().filter(m=>m.startsWith(String(y-1)));if(!ms.length)return null;const p=rkSum(ms).who.filter(x=>x.n===n);return p.length===1?{v:p[0].v,last:ms[ms.length-1],months:ms.length}:null}
const mdBlank=v=>v===''||v==null;
function mdEval(r){const s=mdStd(r.y);if(!s||!s[r.way])return null;const f=r.way==='comm'&&mdBlank(r.amt)?mdFyc(r.n,r.y):null;const est=!!f;const amt=est?f.v:+r.amt||0;const none=!est&&mdBlank(r.amt);
  const rm=mdRiskMin(s,r.way);const riskUn=mdBlank(r.risk),nbUn=r.way==='inc'&&mdBlank(r.nb);const short=[];if(!riskUn&&+r.risk<rm)short.push(['保障類',rm-r.risk]);if(r.way==='inc'&&!nbUn&&+r.nb<rm)short.push(['新業務',rm-r.nb]);
  const tg=s[r.way]*(MD_X[r.goal]||1);const byAmt=MD_LV.filter(([,x])=>amt>=s[r.way]*x).map(([k])=>k).pop()||'';const ok=!est&&!riskUn&&!nbUn&&!short.length;
  const py=r.y-1,t=today();const as=est?(f.last===t.slice(0,7)?t:addDays(shiftM(f.last,1)+'-01',-1)):(r.as||t);const at=as<py+'-01-01'?py+'-01-01':as>py+'-12-31'?py+'-12-31':as;
  const day=Math.round((new Date(at)-new Date(py+'-01-01'))/864e5)+1,len=Math.round((new Date(py+'-12-31')-new Date(py+'-01-01'))/864e5)+1;
  const gap=Math.max(0,tg-amt),pct=tg?amt/tg*100:0;const over=t>py+'-12-31';const left=over?0:Math.round((new Date(py+'-12-31')-new Date(t<py+'-01-01'?py+'-01-01':t))/864e5)+1;
  let state;if(none)state=['w','還沒填業績'];else if(!gap&&ok)state=['ok','已達標'];else if(!gap)state=['gold',short.length?short.map(([k])=>k).join('、')+'不足':est?'估算達標，待核對':'金額達標，待補資料'];
    else if(over)state=['bad','年度結束未達'];else state=amt>=tg*day/len?['ok','進度正常']:['w','進度落後'];
  return{s,amt,est,f,none,rm,riskUn,nbUn,short,tg,byAmt,ok,gap,pct,over,left,state,as,should:tg*day/len/tg*100,mon:left?gap/Math.max(1,left/30.4):0}}

/* ---------- 編輯 ---------- */
function mdNames(){return[...new Set([...(S.roster||[]).map(p=>p.name),...rkSum(rkMonths()).who.map(x=>x.n)])].filter(Boolean)}
function mdUnit(n){return((S.roster||[]).find(p=>p.name===n)||{}).dept||(rkSum(rkMonths()).who.find(x=>x.n===n)||{}).u||''}
function mdEdit(id,y){y=y||mdY();const r=id?mdLog().find(x=>x.id===id):{goal:'MDRT',way:'comm',st:'追蹤中',as:today()};if(!r)return;if(id)y=+r.y;
  form(id?`${r.n}・${y} MDRT`:`加入 ${y} MDRT 追蹤`,[{k:'n',label:'姓名',req:1,half:1,list:mdNames()},{k:'goal',label:'目標',type:'select',opts:MD_LV.map(([k])=>[k,`${k} ${MD_NAME[k]}`]),half:1},
    {k:'way',label:'計算方式（三選一，不能合併）',type:'select',opts:Object.entries(MD_WAY),half:1},{k:'as',label:'業績資料到哪一天',type:'date',half:1},
    {k:'amt',label:`${y-1} 年累計金額（元）。佣金制留空，就用業績排名的 FYC 估算`,type:'number'},
    {k:'risk',label:'其中保障類（元）',type:'number',half:1},{k:'nb',label:'其中新業務（元，收入制才要）',type:'number',half:1},
    {k:'st',label:'狀態',type:'select',opts:MD_ST,half:1},{k:'got',label:'核准的級別（已核准才要選）',type:'select',opts:[['','—'],...MD_LV.map(([k])=>[k,k])],half:1},{k:'note',label:'備註',ph:'例如：12/28 還有一件待核保'}],{...r},o=>{
      if(o.st==='已核准'&&!o.got){toast('請選擇核准的級別');return false}if(['amt','risk','nb'].some(k=>o[k]!==''&&o[k]<0)){toast('金額不能是負數');return false}
      if(o.amt!==''&&o.risk!==''&&o.risk>o.amt){toast('保障類不能大於累計金額');return false}if(o.st!=='已核准')o.got='';
      if(mdList(y).some(x=>x.n===o.n&&x.id!==id)&&!id){toast(o.n+' 已經在 '+y+' 名單裡');return false}
      const u=(id&&r.n===o.n&&r.u)||mdUnit(o.n);if(id)Object.assign(r,o,{u,by:roleName(ROLE)});else S.biz.eipLog.push({id:'mdrt-'+y+'-'+uid(),t:'mdrt',y,u,by:roleName(ROLE),...o});log(`${id?'更新':'新增'} ${y} MDRT 追蹤：${o.n}`)},
    id?`<button class="btn danger-t" onclick="mdDel('${id}')">移除</button>`:'')}
function mdDel(id){const r=mdLog().find(x=>x.id===id);if(!r)return;confirmBox(`把 ${esc(r.n)} 從 ${r.y} MDRT 名單移除？`,()=>{S.biz.eipLog=S.biz.eipLog.filter(x=>x.id!==id);log(`移除 ${r.y} MDRT 追蹤：${r.n}`)})}
/* 從業績排名挑人：依佣金門檻列出最接近的人 */
function mdPick(y){const s=mdStd(y);const ms=rkMonths().filter(m=>m.startsWith(String(y-1)));const has=new Set(mdList(y).map(x=>x.n));const L=rkSort(rkSum(ms).who.filter(x=>x.v>0&&!has.has(x.n)),'v').slice(0,20);
  if(!s){toast('請先填這個年度的標準');return}if(!L.length){toast(ms.length?'業績排名裡的人都已經在名單上了':`還沒有 ${y-1} 年的業績表，請先到「業績排名」匯入`,3500);return}
  modal(`<h2>從業績排名加入</h2><p class="mute" style="margin-top:0">${y-1} 年已匯入 ${ms.length} 個月，依 FYC 由高到低。百分比是和佣金制 MDRT 門檻 ${rkM(s.comm)} 比的估算。</p><div class="rk-pk">${L.map((x,i)=>`<label><input type="checkbox" class="cb" value="${i}"${x.v>=s.comm*.5?' checked':''}><span class="grow">${esc(x.n)}<small class="mute">${esc(x.u||'')}</small></span><b>${rkM(x.v)}</b><span class="mute">${Math.round(x.v/s.comm*100)}%</span></label>`).join('')}</div><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="mdpk">加入追蹤</button></div>`,mm=>{mm.querySelector('#mdpk').onclick=()=>{const p=[...mm.querySelectorAll('input:checked')].map(i=>L[+i.value]);if(!p.length){toast('請勾選要加入的人');return}
    for(const x of p){const goal=MD_LV.filter(([,k])=>x.v>=s.comm*k).map(([k])=>k).pop()||'MDRT';S.biz.eipLog.push({id:'mdrt-'+y+'-'+uid(),t:'mdrt',y,n:x.n,u:x.u,goal,way:'comm',amt:'',risk:'',nb:'',as:'',st:'追蹤中',got:'',note:'',by:roleName(ROLE)})}log(`加入 ${y} MDRT 追蹤 ${p.length} 人`);save();closeModal();render()}})}
function mdStdEdit(y){const s=mdStd(y)||{};const o=mdLog().find(x=>x.t==='mdstd'&&+x.y===y);
  form(`${y} 會籍標準（${y-1} 年業績）`,[{k:'comm',label:'MDRT 佣金（新台幣）',type:'number',req:1},{k:'prem',label:'MDRT 保費（新台幣）',type:'number',req:1},{k:'inc',label:'MDRT 收入（新台幣）',type:'number',req:1},{k:'due',label:'申請截止日',type:'date'}],{comm:s.comm||'',prem:s.prem||'',inc:s.inc||'',due:s.due||''},v=>{if(!(v.comm>0&&v.prem>0&&v.inc>0)){toast('金額要大於 0');return false}const d={id:'mdstd-'+y,t:'mdstd',y,...v};if(o)Object.assign(o,d);else S.biz.eipLog.push(d);log(`更新 ${y} MDRT 標準`)},o&&MD_STD[y]?`<button class="btn" onclick="confirmBox('改回系統內建的標準？',()=>{S.biz.eipLog=S.biz.eipLog.filter(x=>x.id!=='mdstd-${y}')})">改回內建</button>`:'')}

/* ---------- 榮譽榜 ---------- */
const mdHK=y=>'mdrt-'+y;
const mdPub=y=>{const b=S.biz.months[mdHK(y)];return b&&b.st==='已公布'?b:null};
const mdOrd=l=>['TOT','COT','MDRT'].indexOf(l);
const mdOk=y=>mdList(y).filter(x=>x.st==='已核准'&&x.got).map(x=>({n:x.n,u:x.u||'',lv:x.got})).sort((a,b)=>mdOrd(a.lv)-mdOrd(b.lv)||a.n.localeCompare(b.n,'zh-TW'));
const mdDiff=y=>{const p=mdPub(y);return p&&JSON.stringify(p.list)!==JSON.stringify(mdOk(y))};
const mdYears=()=>Object.keys(S.biz.months||{}).filter(k=>/^mdrt-\d{4}$/.test(k)&&S.biz.months[k].st==='已公布'&&(S.biz.months[k].list||[]).length).map(k=>+k.slice(5)).sort((a,b)=>b-a);
function mdPublish(y){const L=mdOk(y);if(!L.length){toast('還沒有「已核准」的人');return}
  confirmBox(`公布 ${y} MDRT 榮譽榜？全體成員會看到這 ${L.length} 位的姓名、單位和級別，看不到業績金額。<br><br>${L.map(x=>`${esc(x.n)}（${x.lv}）`).join('、')}`,()=>{S.biz.months[mdHK(y)]={st:'已公布',y,list:L,at:new Date().toISOString()};log(`公布 ${y} MDRT 榮譽榜`)})}
function mdUnpub(y){confirmBox(`收回 ${y} MDRT 榮譽榜？一般成員會看不到。`,()=>{S.biz.months[mdHK(y)].st='草稿';log(`收回 ${y} MDRT 榮譽榜`)})}
function mdText(y){const L=(mdPub(y)||{list:mdOk(y)}).list;const o=[`🏆 公勝花蓮 ${y} MDRT 榮譽榜 🏆`];for(const k of['TOT','COT','MDRT']){const a=L.filter(x=>x.lv===k);if(a.length)o.push('',`【${k} ${MD_NAME[k]}】`,...a.map(x=>`🎖 ${x.n}${x.u?'（'+x.u+'）':''}`))}o.push('','恭喜以上夥伴！');return o.join('\n')}
function mdWall(){const Y=mdYears();if(!Y.length)return`<div class="card empty">${avatar('biz',40)}<p>MDRT 榮譽榜還沒有公布。</p></div>`;const cnt={};for(const y of Y)for(const x of S.biz.months[mdHK(y)].list)cnt[x.n]=(cnt[x.n]||0)+1;
  return Y.map(y=>`<div class="card md-w"><h3><span class="ttl">${y} MDRT 榮譽榜</span><span class="sp"></span><button class="btn sm" onclick="copy(mdText(${y}))">複製 LINE 賀報</button></h3>${['TOT','COT','MDRT'].map(k=>{const a=S.biz.months[mdHK(y)].list.filter(x=>x.lv===k);return a.length?`<div class="md-g"><div class="md-k"><b>${k}</b><small>${MD_NAME[k]}</small></div><div class="md-p">${a.map(x=>`<div><b>${esc(x.n)}</b><small>${esc(x.u||'')}${cnt[x.n]>1?`・榜上 ${cnt[x.n]} 年`:''}</small></div>`).join('')}</div></div>`:''}).join('')}</div>`).join('')}

/* ---------- 畫面 ---------- */
function mdView(){const lead=ROLE==='boss'||!!GROUPS[ROLE];if(!lead)return mdWall();const ed=can('biz'),y=mdY(),s=mdStd(y),t=today();const sec=TAB.mdT||'track';
  let h=`<div class="bar"><span class="rk-seg" role="group">${[['track','追蹤'],['wall','榮譽榜']].map(([k,l])=>`<button aria-pressed="${sec===k}" onclick="TAB.mdT='${k}';render()">${l}</button>`).join('')}</span><span class="sp"></span></div>`;
  if(sec==='wall')return h+mdWall();
  const ys=[...new Set([mdY0()-1,mdY0(),mdY0()+1,...mdLog().filter(x=>x.t==='mdrt').map(x=>+x.y),...Object.keys(MD_STD).map(Number),y])].sort((a,b)=>a-b);
  h+=`<div class="bar"><select aria-label="會籍年度" onchange="TAB.mdY=+this.value;render()">${ys.map(v=>`<option value="${v}"${v===y?' selected':''}>${v} 會籍（看 ${v-1} 年業績）</option>`).join('')}</select><span class="sp"></span>${ed?`<button class="btn" onclick="mdPick(${y})">從業績排名加入</button><button class="btn p" onclick="mdEdit('',${y})">${I('plus',15)}加入一位</button>`:''}</div>`;
  if(!s)return h+`<div class="note warn">系統還沒有 ${y} 會籍的門檻。${ed?`<button class="btn sm" onclick="mdStdEdit(${y})">填入標準</button>`:''}</div>`+mdRows(y,ed);
  const L=mdList(y),E=L.map(r=>[r,mdEval(r)]);const done=E.filter(([r,e])=>r.st!=='追蹤中'||e.state[1]==='已達標').length;const d=s.due?Math.round((new Date(s.due)-new Date(t))/864e5):null;const pe=y-1+'-12-31';const pl=Math.round((new Date(pe)-new Date(t))/864e5)+1;
  h+=`<div class="kgrid" style="margin-bottom:14px"><div class="kpi"><div class="l">追蹤名單</div><div class="v">${L.length} <small>人</small></div></div><div class="kpi"><div class="l">已達標或已送件</div><div class="v">${done} <small>人</small></div></div><div class="kpi"><div class="l">${t>pe?'業績年度':'業績年度還剩'}</div><div class="v">${t>pe?'已結束':t<y-1+'-01-01'?'還沒開始':pl+' <small>天</small>'}</div><div class="s">到 ${y-1}/12/31</div></div><div class="kpi"><div class="l">申請截止</div><div class="v">${d==null?'未公布':d<0?'已過期':d+' <small>天</small>'}</div><div class="s">${s.due?s.due.replace(/-/g,'/')+(y===2027?'，逾期加收 US$200':''):'公布後再補'}</div></div></div>`;
  h+=mdRows(y,ed);
  const pub=mdPub(y),ok=mdOk(y);
  if(ed&&(ok.length||pub))h+=`<div class="note" style="margin-top:14px">${pub?(mdDiff(y)?`${y} 榮譽榜已公布，但名單後來有變動。`:`${y} 榮譽榜已公布，共 ${pub.list.length} 位。`):`${ok.length} 位已核准，可以公布到榮譽榜。`}<span style="flex:1"></span>${pub?`<button class="btn sm" onclick="mdUnpub(${y})">收回</button>`:''}${(!pub||mdDiff(y))&&ok.length?`<button class="btn sm p" onclick="mdPublish(${y})">${pub?'重新公布':'公布榮譽榜'}</button>`:''}</div>`;
  h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">${y} 會籍門檻（新台幣）</span><span class="sp"></span>${ed?`<button class="btn sm" onclick="mdStdEdit(${y})">修改</button>`:''}</h3><div class="md-tb"><table><thead><tr><th>計算方式</th>${MD_LV.map(([k])=>`<th class="n">${k}</th>`).join('')}<th class="n">其中保障類至少</th></tr></thead><tbody>${Object.entries(MD_WAY).map(([k,l])=>`<tr><td>${l}</td>${MD_LV.map(([,x])=>`<td class="n">${rkM(s[k]*x)}</td>`).join('')}<td class="n">${k==='inc'?'約 ':''}${rkM(mdRiskMin(s,k))}</td></tr>`).join('')}</tbody></table></div>
  <p class="mute" style="margin:10px 0 0">三種方式選一種，不能合併。只算 ${y-1} 年已經付款的業績。收入制另外要有相同金額的新業務收入。${s.own?'這是你們自己填的標準。':s.soft?`這組數字來自<a href="${s.src}" target="_blank" rel="noopener">台灣分會網站</a>，還沒有對到官方文件，申請前請再確認。`:`來源：<a href="${s.src}" target="_blank" rel="noopener">${y} 會員資格文件</a>。`}這裡是進度估算，能不能入會以 MDRT 審核為準。</p></div>`;
  return h}
function mdRows(y,ed){const L=mdList(y).map(r=>[r,mdEval(r)]).sort((a,b)=>(b[1]?b[1].pct:0)-(a[1]?a[1].pct:0));
  if(!L.length)return`<div class="card empty">${avatar('biz',40)}<p>${y} 會籍還沒有追蹤名單。${ed?'<br>可以從業績排名挑最接近的人，或自己加入。':''}</p></div>`;
  return`<div class="card"><h3><span class="ttl">追蹤名單</span></h3><div class="rk-l">${L.map(([r,e])=>{if(!e)return`<div class="md-r"><div class="md-h"><b>${esc(r.n)}</b><span class="mute">${esc(r.u||'')}</span><span class="tag">${esc(r.st)}</span>${ed?`<button class="btn sm" onclick="mdEdit('${r.id}')">更新</button>`:''}</div></div>`;
    const st=r.st==='已核准'?['ok','已核准 '+r.got]:r.st==='已送件'?['gold','已送件']:e.state;const B=[];
    if(!e.none){if(e.gap)B.push(e.over?`差 ${rkM(e.gap)}`:e.left>31?`還差 ${rkM(e.gap)}，每月約要 ${rkM(Math.ceil(e.mon/100)*100)}`:`還差 ${rkM(e.gap)}，剩 ${e.left} 天`);
      if(e.est)B.push(`用業績排名 ${e.f.months} 個月的受理 FYC 估算，請以實際入帳佣金核對`);else if(e.riskUn)B.push(`保障類還沒填，至少要 ${rkM(e.rm)}`);if(e.nbUn&&!e.est)B.push(`新業務收入還沒填，至少要 ${rkM(e.rm)}`);for(const[k,v]of e.short)B.push(`${k}還差 ${rkM(v)}`);
      if(e.byAmt&&MD_X[e.byAmt]>MD_X[r.goal])B.push(`金額已經超過 ${e.byAmt} 門檻`)}
    if(r.note)B.push(esc(r.note));
    return`<div class="md-r"><div class="md-h"><b>${esc(r.n)}</b><span class="mute">${esc(r.u||'')}</span><span class="tag ${st[0]}">${st[1]}</span><span class="sp"></span>${ed?`<button class="btn sm" aria-label="更新 ${esc(r.n)}" onclick="mdEdit('${r.id}')">更新</button>`:''}</div>
    <div class="md-b"><div class="md-t"><i style="width:${Math.min(100,e.pct).toFixed(1)}%"></i>${!e.over&&!e.none?`<u style="left:${Math.min(100,e.should).toFixed(1)}%" title="照時間應該到這裡"></u>`:''}</div><b>${e.none?'—':Math.floor(e.pct)+'%'}</b></div>
    <div class="md-m"><span>目標 ${r.goal}・${MD_WAY[r.way]}制</span><span>${e.none?'—':(e.est?'約 ':'')+rkM(e.amt)} / ${rkM(e.tg)}</span></div>${B.length?`<div class="md-n">${B.join('。')}。</div>`:''}</div>`}).join('')}</div>${L.some(([,e])=>e&&!e.over&&!e.none)?'<p class="mute" style="margin:10px 0 0">進度條上的直線，是照時間平均推進應該到的位置。</p>':''}</div>`}

/* 首頁榮耀榜小卡最下面那一行 */
function mdHome(){const lead=ROLE==='boss'||!!GROUPS[ROLE];const y=mdY0();if(lead){const L=mdList(y);if(L.length){const n=L.filter(r=>{const e=mdEval(r);return r.st!=='追蹤中'||(e&&e.state[1]==='已達標')}).length;return`${y} MDRT：${n} 位達標，追蹤 ${L.length} 位`}}
  const Y=mdYears()[0];return Y?`${Y} MDRT 榮譽榜：${S.biz.months[mdHK(Y)].list.length} 位`:lead?`${y} MDRT 還沒有追蹤名單`:'MDRT 榮譽榜還沒公布'}
/* 每週摘要的風險提醒：已達標但還沒送件，截止前 45 天開始提醒 */
function mdRisk(){const t=today(),y=+t.slice(0,4),s=mdStd(y);if(!s||!s.due||t>s.due||t<addDays(s.due,-45))return null;const L=mdList(y).filter(r=>{const e=mdEval(r);return r.st==='追蹤中'&&e&&!e.gap&&!e.none});return L.length?{y,due:s.due,L}:null}
