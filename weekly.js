/* ========== 秘書長 Athena：每週摘要與風險提醒 ========== */
"use strict";
function wkMon(ds){const d=new Date(ds+'T00:00');const w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return iso(d)}
function wkRange(off){const s=addDays(wkMon(today()),7*(off||0));return{s,e:addDays(s,6)}}
const wkIn=(d,r)=>d&&d>=r.s&&d<=r.e;
const wkGo=(js,label)=>`<a href="#" onclick="${js};return false">${label||'查看'}</a>`;

function wkRisks(){const t=today(),m=ym(),R=[];const add=(lv,g,text,go)=>R.push({lv,g,text,go});
  // 任務
  S.tasks.filter(x=>x.status!=='完成'&&x.due&&x.due<t).forEach(x=>add('bad',x.group,`任務「${x.title}」已逾期（期限 ${fmtD(x.due)}）`,`TAB.boss='tasks';go('boss')`));
  const rv=S.tasks.filter(x=>x.status==='待核');if(rv.length)add('w',null,`${rv.length} 件任務回報等你核可`,`TAB.boss='tasks';go('boss')`);
  // 活動：14 天內
  const soon=S.event.events.filter(e=>e.date&&e.date>=t&&e.date<=addDays(t,14));
  soon.forEach(e=>{const left=Math.round((new Date(e.date)-new Date(t))/864e5);
    if(['規劃中','待主管核准'].includes(e.st))add('bad',e.g,`「${e.title}」${left} 天後舉辦，狀態還是「${e.st}」`,`TAB.ev='${e.id}';go('event')`);
    if(e.cap&&e.regs.length<e.cap*0.5)add('w',e.g,`「${e.title}」報名 ${e.regs.length}／${e.cap} 人，不到一半`,`TAB.ev='${e.id}';go('event')`);
    if(e.deadline&&e.deadline>=t&&e.deadline<=addDays(t,3))add('w',e.g,`「${e.title}」報名 ${fmtD(e.deadline)} 截止`,`TAB.ev='${e.id}';go('event')`)});
  // 報名費未收（已辦完的活動）
  const unpaid=[];S.event.events.filter(e=>e.fee>0&&e.date&&e.date<t).forEach(e=>{const n=e.regs.filter(r=>!r.paid).length;if(n)unpaid.push({e,n})});
  if(unpaid.length)add('w','fin',`已辦完的活動還有 ${unpaid.reduce((s,x)=>s+x.n,0)} 人沒繳報名費（${unpaid.map(x=>x.e.title).slice(0,2).join('、')}${unpaid.length>2?'…':''}）`,`TAB.finSec='events';go('fin')`);
  // 活動已結束但還沒結案
  S.event.events.filter(e=>e.date&&e.date<addDays(t,-14)&&e.date>=addDays(t,-90)&&e.st!=='已結案').forEach(e=>add('w',e.g,`「${e.title}」已經辦完兩週，還沒結案`,`TAB.ev='${e.id}';TAB.evDoc='close';go('event')`));
  // 請款單
  const cl=(S.org.claims||[]).filter(c=>c.st==='已送出'&&c.date&&c.date<addDays(t,-21));if(cl.length)add('w','fin',`${cl.length} 張請款單送出超過 3 週還沒撥款`,`TAB.org='claims';go('org')`);
  // 帳務
  if(typeof FUNDS!=='undefined')FUNDS.forEach(f=>{if(S.fin.opening[f]===''||S.fin.opening[f]==null)return;const b=(+S.fin.opening[f]||0)+S.fin.entries.filter(e=>e.fund===f).reduce((s,e)=>s+(e.type==='收入'?1:-1)*(+e.amount||0),0);
    if(b<0)add('bad','fin',`${f}結餘是負的（−$${money(-b)}），請確認是否有總公司匯入款還沒記`,`TAB.finSec='${f}';go('fin')`);
    else if(b<1000)add('w','fin',`${f}只剩 $${money(b)}`,`TAB.finSec='${f}';go('fin')`)});
  const pm=shiftM(m,-1);
  // 課程：未來 7 天缺講師
  const nc=(S.edu.courses||[]).filter(c=>c.date>=t&&c.date<=addDays(t,7)&&c.status!=='已取消'&&c.topic&&!c.teacher&&!/月例會|早會|例會/.test(c.topic));
  if(nc.length)add('w','edu',`未來 7 天有 ${nc.length} 堂課還沒排講師（${nc.slice(0,2).map(c=>fmtD(c.date)+' '+c.topic).join('、')}）`,`go('edu')`);
  // 榮耀榜：上個月過了 10 號還沒公布
  if(+t.slice(8)>=10){const b=(S.biz.months||{})[pm];if(!b||b.st!=='已公布')add('w','biz',`${+pm.slice(5)} 月榮耀榜還沒公布`,`TAB.biz='honor';TAB.bizM='${pm}';go('biz')`)}
  if(typeof mdRisk==='function'){const d=mdRisk();if(d)add('w','biz',`${d.L.map(r=>r.n).join('、')} 的業績已到 ${d.y} MDRT 門檻，還沒送件（${fmtD(d.due)} 截止）`,`TAB.biz='mdrt';TAB.mdT='track';TAB.mdY=${d.y};go('biz')`)}
  // 資訊：逾期未發文
  const lp=(S.info.posts||[]).filter(p=>p.date<t&&p.date>=addDays(t,-14)&&!['已發文','取消'].includes(p.status));if(lp.length)add('w','info',`${lp.length} 篇排程貼文過了日期還沒發`,`go('info')`);
  if(typeof maPending==='function')maPending().forEach(q=>add('w','info',`${maLabel(q)}社群媒體查核表等你確認`,`TAB.info='maudit';TAB.maQ='${q}';go('info')`));
  // 稽核、生日、會議
  if(typeof audPending==='function'&&audPending().length)add('w',null,`稽核表草稿等你確認`,`TAB.boss='audit';go('boss')`);
  if(typeof bdayAlert==='function'){const a=bdayAlert();if(a)add('w','fin',`${+a.m.slice(5)} 月壽星 ${a.L.length} 位，慶生會還沒準備`,`TAB.finSec='bday';go('fin')`)}
  if(typeof minList==='function'&&+t.slice(8)>=20&&!minList().some(x=>(x.date||'').startsWith(m)))add('w',null,`${+m.slice(5)} 月經管團隊會議還沒有會議記錄`,`TAB.finSec='minutes';go('fin')`);
  return R.sort((a,b)=>(a.lv==='bad'?0:1)-(b.lv==='bad'?0:1))}

function wkStats(r){const C=(S.edu.courses||[]).filter(c=>wkIn(c.date,r)&&c.status!=='已取消'&&c.topic);
  const E=S.event.events.filter(e=>wkIn(e.date,r));
  const done=S.tasks.filter(x=>x.status==='完成'&&x.updated&&wkIn(iso(new Date(x.updated)),r));
  const hires=(S.org.recruits||[]).filter(x=>x.t==='hire'&&wkIn(x.date,r));const sess=(S.org.recruits||[]).filter(x=>['soft','opp','cs'].includes(x.t)&&wkIn(x.date,r));
  const fin=S.fin.entries.filter(e=>wkIn(e.date,r));const inc=fin.filter(e=>e.type==='收入').reduce((s,e)=>s+(+e.amount||0),0),exp=fin.filter(e=>e.type==='支出').reduce((s,e)=>s+(+e.amount||0),0);
  const posts=(S.info.posts||[]).filter(p=>wkIn(p.date,r));
  const due=S.tasks.filter(x=>x.status!=='完成'&&wkIn(x.due,r));
  return{C,E,done,hires,sess,inc,exp,posts,due}}

function wkView(){const off=+(TAB.wkOff||0);const last=wkRange(off-1),cur=wkRange(off);const A=wkStats(last),B=wkStats(cur);const risks=off===0?wkRisks():[];const rg=r=>`${fmtD(r.s)}～${fmtD(r.e)}`;
  let h=`<div class="bar"><button class="btn sm" aria-label="上一週" onclick="TAB.wkOff=${off-1};render()">${I('left',16)}</button><b>本週 ${rg(cur)}</b><button class="btn sm" aria-label="下一週" onclick="TAB.wkOff=${off+1};render()">${I('right',16)}</button>${off?`<button class="btn sm" onclick="TAB.wkOff=0;render()">回到本週</button>`:''}<span class="sp"></span><button class="btn teal" onclick="copy(wkText(${off}))">複製 LINE 週報</button></div>`;
  if(off===0)h+=`<div class="card" style="margin-bottom:14px"><h3>${avatar('athena',30)}<span class="ttl">風險提醒</span><span class="sp"></span><span class="mute">${risks.length?`${risks.filter(x=>x.lv==='bad').length} 項緊急、${risks.filter(x=>x.lv!=='bad').length} 項注意`:'目前沒有需要注意的事'}</span></h3>${risks.length?risks.map(x=>`<div class="rank"><span class="tag ${x.lv==='bad'?'bad':'w'}">${x.lv==='bad'?'緊急':'注意'}</span><span style="flex:1">${x.g&&GUI[x.g]?`<span class="mute">${GUI[x.g].short}・</span>`:''}${esc(x.text)}</span>${wkGo(x.go)}</div>`).join(''):'<p class="mute">很好，各組都在進度上。</p>'}</div>`;
  const kp=(l,v,s,c)=>`<div class="kpi${c?' '+c:''}"><div class="l">${l}</div><div class="v">${v}</div>${s?`<div class="s">${s}</div>`:''}</div>`;
  h+=`<div class="sec-h">上週成果（${rg(last)}）</div><div class="kgrid" style="grid-template-columns:repeat(6,minmax(0,1fr));margin-bottom:14px">${kp('完成任務',A.done.length)}${kp('上課',A.C.length+' 堂')}${kp('活動',A.E.length+' 場',A.E.map(e=>esc(e.title)).slice(0,2).join('、'))}${kp('新報聘',A.hires.length+' 人',A.hires.map(x=>esc(x.name)).join('、'),'g')}${kp('組發活動',A.sess.length+' 場')}${kp('收支',`<span style="font-size:15px">+${money(A.inc)} / −${money(A.exp)}</span>`)}</div>`;
  const list=(title,rows,empty)=>`<div class="card"><h3><span class="ttl">${title}</span></h3>${rows.length?rows.join(''):`<p class="mute">${empty}</p>`}</div>`;
  h+=`<div class="sec-h">本週重點（${rg(cur)}）</div><div class="grid g2">`+
    list(`課程 ${B.C.length} 堂`,B.C.sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''))).map(c=>`<div class="rank"><span class="mute" style="width:84px">${fmtD(c.date)}</span><span style="flex:1">${esc(c.topic)}</span><span class="mute">${esc(c.teacher||'')}</span></div>`),'本週沒有排課')+
    list(`活動 ${B.E.length} 場`,B.E.map(e=>`<div class="rank"><span class="mute" style="width:84px">${fmtD(e.date)}</span><span style="flex:1">${esc(e.title)}</span><span class="mute">報名 ${e.regs.length}${e.cap?'／'+e.cap:''}</span></div>`),'本週沒有活動')+
    list(`到期任務 ${B.due.length} 件`,B.due.map(x=>`<div class="rank"><span class="mute" style="width:84px">${fmtD(x.due)}</span><span style="flex:1">${esc(x.title)}</span><span class="mute">${esc(GUI[x.group]?.short||'')}・${esc(x.status)}</span></div>`),'本週沒有到期的任務')+
    list(`發文 ${B.posts.length} 篇`,B.posts.map(p=>`<div class="rank"><span class="mute" style="width:84px">${fmtD(p.date)}</span><span style="flex:1">${esc(p.topic||'（未定主題）')}</span><span class="mute">${esc(p.status)}</span></div>`),'本週沒有排程貼文')+`</div>`;
  return h}

function wkText(off){off=+off||0;const last=wkRange(off-1),cur=wkRange(off);const A=wkStats(last),B=wkStats(cur);const sd=d=>`${+d.slice(5,7)}/${+d.slice(8)}`;
  const L=[`📋 花蓮業務中心 週報（${sd(cur.s)}～${sd(cur.e)}）`,'',`【上週成果 ${sd(last.s)}～${sd(last.e)}】`,`・上課 ${A.C.length} 堂、活動 ${A.E.length} 場`];
  if(A.hires.length)L.push(`・新報聘 ${A.hires.length} 人：${A.hires.map(x=>x.name).join('、')} 🎉`);if(A.sess.length)L.push(`・組發活動 ${A.sess.length} 場`);if(A.done.length)L.push(`・完成任務 ${A.done.length} 件`);
  L.push('','【本週重點】');
  B.C.sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''))).forEach(c=>L.push(`📚 ${sd(c.date)} ${c.time?c.time+' ':''}${c.topic}${c.teacher?'｜'+c.teacher:''}`));
  B.E.forEach(e=>L.push(`📣 ${sd(e.date)} ${e.title}${e.place?'｜'+e.place:''}`));
  if(!B.C.length&&!B.E.length)L.push('本週沒有排定的課程與活動');
  L.push('','大家一起加油 💪');return L.join('\n')}

function wkNote(){if(ROLE!=='boss')return'';const R=wkRisks();const bad=R.filter(x=>x.lv==='bad').length;if(!bad)return'';
  return`<div class="note b12" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${avatar('athena',28)}<span class="grow">Athena 提醒：有 <b>${bad} 項緊急事項</b>${R.length>bad?`、${R.length-bad} 項需要注意`:''}，例如${esc(R[0].text)}。</span><button class="btn sm gold" onclick="TAB.boss='week';TAB.wkOff=0;go('boss')">查看每週摘要</button></div>`}
