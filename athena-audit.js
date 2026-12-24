/* ========== Athena：每月最後一個週五自動產生「每月稽核表」草稿，等主管確認 ========== */
"use strict";
const AUD_LS='mgmtChecklist.v1';
function audDb(){try{return JSON.parse(localStorage.getItem(AUD_LS)||'null')}catch(e){return null}}
function lastFriday(mk){const[y,m]=mk.split('-').map(Number);const d=new Date(y,m,0);while(d.getDay()!==5)d.setDate(d.getDate()-1);return iso(d)}
function audPending(){const db=audDb();if(!db||!db.records)return[];return Object.keys(db.records).filter(k=>{const a=db.records[k].athena;return a&&!a.confirmed}).sort()}
function audNeeds(mk){const db=audDb();const r=db&&db.records&&db.records[mk];return!(r&&(r.athena||r.exportedAt))}
/* 該產生草稿的月份：本月已到最後一個週五；或上個月漏掉（月初一週內補做） */
function audDue(){const t=today(),m=ym(),pm=shiftM(m,-1);const out=[];
  if(+t.slice(8)<=7&&audNeeds(pm))out.push(pm);
  if(t>=lastFriday(m)&&audNeeds(m))out.push(m);
  return out}
let audBusy=false;
function athenaAuditCheck(){if(ROLE!=='boss'||audBusy)return;const due=audDue();if(!due.length)return;
  if(typeof tsOn==='function'&&tsOn()&&!TS.inited)return;   /* 先等雲端資料寫回 */
  audBusy=true;const mk=due[0];const f=document.createElement('iframe');f.style.cssText='position:absolute;width:1px;height:1px;left:-9999px;border:0';f.setAttribute('aria-hidden','true');
  f.src='tools/audit/#athena-draft='+mk;document.body.appendChild(f);
  setTimeout(()=>{if(f.isConnected){f.remove();audBusy=false}},30000)}
window.addEventListener('message',e=>{if(e.origin!==location.origin||!e.data)return;
  if(e.data.type==='athena-audit-draft'){document.querySelectorAll('iframe[src*="athena-draft"]').forEach(x=>x.remove());audBusy=false;
    if(e.data.created){toast(`Athena 已做好 ${+e.data.month.slice(0,4)-1911} 年 ${+e.data.month.slice(5)} 月稽核表草稿，請確認`,5000);if(R!=='boss'||TAB.boss!=='audit')render()}
    setTimeout(athenaAuditCheck,500)}
  if(e.data.type==='athena-audit-ok'){/* 主管在工具裡按了確認：首頁提醒下次畫面會消失 */}});
function audLabel(mk){return`${+mk.slice(0,4)-1911} 年 ${+mk.slice(5)} 月`}
function athenaAuditNote(){if(ROLE!=='boss')return'';const p=audPending();if(!p.length)return'';
  return`<div class="note b12" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${avatar('athena',28)}<span class="grow">Athena 已幫你做好 <b>${p.map(audLabel).join('、')}</b>稽核表草稿，請確認或修改。</span><button class="btn sm gold" onclick="TAB.boss='audit';TAB.audM='${p[0]}';go('boss')">前往確認</button></div>`}
function athenaAuditBar(){const p=audPending();const m=ym();
  return`每月最後一個週五（本月是 ${fmtShort(lastFriday(m))}），Athena 會自動產生當月草稿，確認後才算完成。${p.length?` <b class="warn-t">待確認：${p.map(audLabel).join('、')}</b>`:''}`}
setInterval(()=>{try{athenaAuditCheck()}catch(e){}},60*60*1000);
const _audRender=render;render=function(){const r=_audRender.apply(this,arguments);setTimeout(()=>{try{athenaAuditCheck()}catch(e){console.warn(e)}},0);return r};
function bellGo(){if(typeof ptBell==='function'&&ptBell())return;const rd=typeof rmDue==='function'&&rmDue();if(rd){TAB.edu='line';TAB.eduM=rd.ds.slice(0,7);go('edu');return}const p=ROLE==='boss'?audPending():[];if(p.length){TAB.boss='audit';TAB.audM=p[0]}else if(typeof atBell==='function'&&atBell())return;else if(typeof mlBell==='function'&&mlBell())return;else if(typeof tcBell==='function'&&tcBell())return;else if(typeof acBell==='function'&&acBell())return;else if(typeof postPending==='function'&&postPending().length){const q=postPending()[0];TAB.info='posts';TAB.infoM=q.date.slice(0,7);go('info');setTimeout(()=>postView(q.id),50);return}else if(typeof maPending==='function'&&maPending().length){TAB.info='maudit';TAB.maQ=maPending()[0];go('info');return}else if(typeof bdayAlert==='function'&&bdayAlert()){const a=bdayAlert();TAB.finSec='bday';TAB.bdM=a.m;go('fin');return}else{TAB.boss='tasks';TAB.bossF='open'}go('boss')}
