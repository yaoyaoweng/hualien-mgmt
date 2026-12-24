/* ========== 跟秘書長說，就記下或派發任務 ==========
   ・和排行程用同一個對話框（athena-say.js）。聽得出是任務就整理成任務卡，主管確認後才派發：
     - 派給組別 → 寫進「任務交辦」，該組負責人看得到
     - 交給 Athena → 只記在主管個人設定（user_settings「_athtodo」），在首頁提醒主管，團隊看不到
   ・和行程一樣只在這台裝置上用規則解讀，不送 AI。判斷錯了，卡片上可以互相改成行程或任務 */
"use strict";
const TK_ALIAS={edu:['教育訓練組','教育組','訓練組','hannah','漢娜','韓娜'],org:['組織發展組','組發組','組發','lucas','盧卡斯','路卡斯'],biz:['業務推動組','業推組','業推','ryan','萊恩','瑞恩','雷恩'],info:['資訊推動組','資訊組','alex','艾力克斯','亞歷克斯','艾利克斯'],fin:['總務財務組','總務組','財務組','總務','財務','elena','艾蓮娜','艾琳娜','伊蓮娜']};
const TK_ALL='每一?組|各組|五組|所有組別?|全部組別?';
const TK_BY='請|麻煩|拜託|叫|要|讓|派|指派|指派給|派給|交給|發給|丟給|交代|交辦|交辦給|告訴|轉告|通知|提醒';
const tkEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/* 名字 → 組別；幕僚自訂的名字、主委與副主委的名字也認得 */
function tkNames(){const M={};const add=(n,g,o)=>{n=String(n||'').trim().toLowerCase();if(n.length>1&&!M[n])M[n]={g,o:o||''}};
  for(const g of GK){TK_ALIAS[g].forEach(n=>add(n,g));add(pName(g),g);const t=S.team.groups[g]||{};add(t.chair,g,t.chair);add(t.vice,g,t.vice)}return M}
/* 找派給誰：回傳 {to:[{g,o}],i,len,by}；by 表示有「請、叫、派給」這類字 */
function tkWho(s){const M=tkNames();const T='(?:'+Object.keys(M).sort((a,b)=>b.length-a.length).map(tkEsc).join('|')+'|'+TK_ALL+')';const list=`${T}(?:\\s*(?:、|,|和|跟|與|及|還有)\\s*${T})*`;
  let m=new RegExp(`(?:${TK_BY})(?:一下)?\\s*(${list})(?:\\s*(?:去|來|說|講|幫忙|幫我|負責|處理一下|的?(?:夥伴|同仁|幕僚)))*`,'i').exec(s),by=true;
  if(!m)m=new RegExp(`(?:跟|和)\\s*(${list})\\s*(?:說|講|交代)(?:一下|一聲)?`,'i').exec(s);
  if(!m){by=false;m=new RegExp(`^[\\s,，]*(${list})(?=[\\s,，:要去來負週明後今下這本\\d]|$)(?:\\s*(?:去|來|負責|要))*`,'i').exec(s);if(m&&!/組|[a-z]{3}/i.test(m[1])&&!Object.entries(M).some(([n,x])=>x.o&&m[1].toLowerCase().includes(n)))m=null}
  if(!m)return null;const to=[];const put=x=>{if(!to.some(y=>y.g===x.g))to.push({...x})};
  if(new RegExp(TK_ALL).test(m[1]))GK.forEach(g=>put({g,o:''}));
  else for(const x of m[1].match(new RegExp(T,'gi'))||[])put(M[x.toLowerCase()]);
  return to.length?{to,i:m.index,len:m[0].length,by}:null}
const TK_DUE='(?:之前|以前|前(?![往進去面後台臺]|輩|置)|截止|為止|內)';
/* 找期限：回傳 {due,at,mark,s}；日期只是任務內容的一部分（例如「12/30的課表」）就留在名稱裡 */
function tkDue(s,base){let due='',at='',mark=false,keep=false,m;const cut=(i,n)=>{s=s.slice(0,i)+SAY_M+s.slice(i+n)};
  if(m=/(下個?月|這個?月|本月)?\s*月?底(?:之前|以前|前)?/.exec(s))if(/月/.test(m[0])){const n=/^下/.test(m[1]||'')?1:0;due=iso(new Date(+base.slice(0,4),+base.slice(5,7)+n,0));mark=true;cut(m.index,m[0].length);return{due,at,mark,keep,s}}
  if(m=new RegExp(`(${SAY_N})\\s*(天|個?(?:工作天|週|禮拜|星期))\\s*(?:之|以)?內`).exec(s)){const n=sayNum(m[1]);due=addDays(base,/天/.test(m[2])?n:n*7);cut(m.index,m[0].length);return{due,at,mark:true,keep,s}}
  if(m=/(這|本|下)個?(?:週|禮拜|星期)(?:之?內|結束前?|底前?)/.exec(s)){due=addDays(weekStart(base),m[1]==='下'?11:4);if(due<base)due=base;cut(m.index,m[0].length);return{due,at,mark:true,keep,s}}
  let probe=s,d=null;for(let k=0;k<4;k++){d=sayDate(probe,base);if(!d)break;if(d.d&&!/^\s*(?:的|那)/.test(s.slice(d.i+d.len)))break;probe=probe.slice(0,d.i)+'\u0002'.repeat(d.len)+probe.slice(d.i+d.len);d=null}
  if(d){const rest=s.slice(d.i+d.len);const t=new RegExp('^\\s*'+SAY_T).exec(rest),c=t&&sayClock(t.slice(1,7));const n=c?t[0].length:0;const k=new RegExp('^\\s*'+TK_DUE).exec(rest.slice(n));
    due=d.d;if(c)at=sayHM(Math.min(c.t,1439));mark=!!k;
    if(k||!tkTitle(s.slice(0,d.i))||/^\s*(?:要|交|完成|給我|就要|得)/.test(rest.slice(n)))cut(d.i,d.len+n+(k?k[0].length:0));else keep=true}
  else if(m=new RegExp(SAY_T+'\\s*'+TK_DUE).exec(s)){const c=sayClock(m.slice(1,7));if(c){due=base;at=sayHM(Math.min(c.t,1439));mark=true;cut(m.index,m[0].length)}}
  return{due,at,mark,keep,s}}
function tkTitle(s){s=s.split(SAY_M).map(x=>x.replace(/^[\s,，。、;；:.!！]+|[\s,，。、;；:.!！]+$/g,'')).filter(Boolean).join('');let p;
  do{p=s;s=s.replace(/^(?:hi|hello|嗨|哈囉|你好)[\s,，]*/i,'').replace(/^(?:athena|雅典娜|秘書長|秘書)[\s,，:]*/i,'').replace(/^(?:我)?(?:這邊|現在)?有(?:一?[個件])?(?:臨時|緊急|新)?(?:的)?(?:任務|待辦|事情?)(?:要)?[\s,，:]*/,'').replace(/^(?:新增|交辦|派發|指派|臨時|緊急)?(?:一?[個件])?(?:的)?(?:任務|待辦)(?:是|給)?[\s,，:]*/,'').replace(/^(?:請你?|麻煩你?|可以)?(?:幫我|幫忙)(?:一下|記一下|記得|記住|記著)?/,'').replace(/^(?:請你?)?(?:記得|記一下|提醒我|提醒一下我?|別忘了|不要忘記|交辦|派發)[\s,，:]*/,'').replace(/^(?:我)?(?:需要|要|得|去|把|將)(?=.{2})/,'').replace(/^[\s,，。、:的]+/,'').replace(/^也(?=.{2})/,'').replace(/(?:謝謝你?|感謝|喔|哦|唷|啦|吧|好嗎|可以嗎)[?？]?$/,'').replace(/[\s,，。、;；:!！]+$/,'')}while(p!==s);
  return/^(?:事|事情|任務|待辦|處理|一下)?$/.test(s)?'':s}
/* 一段話 → 任務，或 null（當成行程） */
function tkParse(text,base){base=base||today();const n=sayNorm(text);const who=tkWho(n);let s=who?n.slice(0,who.i)+SAY_M+n.slice(who.i+who.len):n;
  const urgent=/緊急|急件|很急|盡快|儘快|盡速|儘速|馬上|立刻|立即|asap/i.test(s);if(urgent)s=s.replace(/(?:請|要)?(?:這?是?急件|緊急|很急|盡快|儘快|盡速|儘速|馬上|立刻|立即|asap)(?:的)?/ig,SAY_M);
  const d=tkDue(s,base),title=tkTitle(d.s).slice(0,80);
  const word=/任務|待辦|交辦|派發|指派/.test(n),ask=/^(?:hi|嗨|哈囉)?[\s,，]*(?:athena|雅典娜|秘書長?)?[\s,，]*(?:請你?|麻煩你?|可以)?(?:幫我|幫忙|記得|記一下|提醒我|別忘了|不要忘記)/i.test(n);
  const clock=new RegExp(SAY_T).test(n)&&!d.mark;const dated=!!d.due;/* 日期只是內容的一部分時，不算有約時間 */
  const booking=/^(?:.{0,8})(?:排|安排|預約|約)(?:一?個|一下)?/.test(n)&&!word;
  const is=who&&who.by?true:who?!clock:word?true:clock?false:d.mark?true:ask?!booking:!dated&&!booking;
  const notes=[];if(!d.due)notes.push('你沒說期限，要的話請選日期。');else if(d.keep)notes.push(`期限我先抓 ${fmtD(d.due)}，不對請直接改。`);
  return{is,title,to:who?who.to:[{g:'athena',o:''}],named:!!who,by:!!(who&&who.by),due:d.due,note:d.at?`${fmtD(d.due)} ${d.at} 前完成`:'',pri:urgent?'急':'一般',notes}}
/* 拆成好幾段：換行、句號、分號，或逗號後面換一個人 */
function tkSplit(text){const out=[];for(const p of String(text).split(/[\n;；。]+|[,，]\s*(?=(?:然後|接著|還有|另外))/)){let cur='';
    for(const q0 of p.split(/[,，]/)){const q=q0.replace(/^\s*(?:然後|接著|還有|另外|再)\s*/,'');const w=tkWho(sayNorm(q));if(cur&&w&&w.by&&w.i<3&&(tkParse(cur).title||sayParse(cur).title)&&!/^\s*(?:athena|雅典娜|秘書長?)\s*$/i.test(cur)){out.push(cur);cur=q}else cur+=(cur?'，':'')+q}
    out.push(cur)}
  return out.map(x=>x.trim()).filter(Boolean)}

/* ---------- 對話 ---------- */
const TK={drafts:[],last:false};
/* 一張任務卡可以交給好幾組（gs）；交給 Athena 時只有她一個 */
const tkOwn=d=>d.gs.length===1&&d.gs[0].g==='athena',tkDests=d=>d.gs.map(x=>tkDest(x.g)).join('、');
const tkDest=g=>g==='athena'?pName('athena'):GROUPS[g].name;
function tkIsAsk(t){return/(?:什麼|哪些|幾個|幾件|多少)(?:任務|待辦|事情?要)|(?:任務|待辦)(?:有哪些|進度|狀況|清單)?(?:嗎|呢|[?？])|^(?:任務|待辦)(?:進度|狀況|清單)$/.test(t)&&!/行程/.test(t)}
function tkAnswer(){const t=today(),L=[...S.tasks.filter(x=>x.status!=='完成').map(x=>({t:x.title,w:GROUPS[x.group]?.name||'',d:x.due,s:x.status})),...atOpen().map(x=>({t:x.title,w:'幫你記著',d:x.due,s:''}))].sort((a,b)=>(a.d||'9').localeCompare(b.d||'9'));
  return L.length?`還有 ${L.length} 件沒完成：`+L.slice(0,10).map(x=>`<div class="say-ev"><b>${x.d?fmtD(x.d):'沒期限'}</b><span class="grow">${esc(x.t)}</span><span class="mute">${esc(x.w)}${x.d&&x.d<t?'・逾期':x.s?'・'+esc(x.s):''}</span></div>`).join('')+(L.length>10?`<div class="mute">另外 ${L.length-10} 件，請到「秘書長辦公室」看。</div>`:''):'目前沒有還沒完成的任務。'}
/* 由 saySend 呼叫：處理掉任務的部分，回傳還要當成行程處理的文字 */
function tkTake(text){
  const last=TK.last&&TK.drafts[TK.drafts.length-1];
  if(last){const m=/^(?:(?:還要|還有|另外|再)?也?(?:要)?(?:加上?|加給|派給|交給|給)|(?:還有|還要|再|也)(?:請|找)?)\s*(.+)$/.exec(sayNorm(text)),w=m&&tkWho('交給'+m[1]);
    if(w&&!tkTitle(('交給'+m[1]).slice(w.i+w.len).replace(/^\s*(?:也|一起|都|做|進來|進去)+/,''))){last.gs=[...last.gs.filter(x=>x.g!=='athena'&&!w.to.some(y=>y.g===x.g)),...w.to].sort((a,b)=>GK.indexOf(a.g)-GK.indexOf(b.g));sayMsg('ath',`好，這件一起交給${esc(tkDests(last))}。`);sayDraw();return''}}
  if(last&&/^(?:不是|不對|改|換|期限)/.test(text)){const s=sayNorm(text.replace(/^(?:不是|不對)[,，\s]*/,'').replace(/^(?:期限)?(?:改|換)?(?:成|到|為|給|由)?\s*/,''));const w=tkWho('交給'+s.replace(/^(?:交|派)?給\s*/,'')),d=tkDue(s,today()),ch=[];
    if(w){last.gs=w.to;ch.push(`交給${tkDests(last)}`)}if(d.due){last.due=d.due;last.note=d.at?`${fmtD(d.due)} ${d.at} 前完成`:'';ch.push(`期限 ${fmtD(d.due)}`)}
    if(ch.length){last.notes=[];sayMsg('ath',`好，改成${esc(ch.join('、'))}。`);sayDraw();return''}}
  if(tkIsAsk(text)){sayMsg('ath',tkAnswer());sayDraw();return''}
  const p0=sayParse(text),w0=tkWho(sayNorm(text));if(sayIsAsk(text,p0)&&!(w0&&w0.by))return text;
  if(SAY.drafts.length&&!TK.last&&/^(?:不是|不對|改|時間|日期|地點|換)/.test(text))return text;
  if(/^(?:謝謝你?|感謝|好|好的|ok|嗨|哈囉|hi|hello|你好|早安|午安|晚安|辛苦了|athena|秘書長?)[\s!！。~]*$/i.test(text.trim())){sayMsg('ath','有行程或任務，直接跟我說就好。');sayDraw();return''}
  const made=[],rest=[];let blank=false;for(const part of tkSplit(text)){const p=tkParse(part);if(p.is&&p.title)made.push({id:uid(),raw:part,title:p.title,gs:p.to,due:p.due,pri:p.pri,note:p.note,notes:p.notes});else if(p.is&&p.named){sayMsg('ath',`要請${esc(p.to.map(x=>tkDest(x.g)).join('、'))}做什麼？可以這樣說：「請 ${esc(pName('edu'))} 週五前交下個月課表」。`);sayDraw();return''}else if(p.is)blank=true;else rest.push(part)}
  if(blank&&!made.length&&!rest.length){sayMsg('ath','好，是什麼任務？要派給哪一組、什麼時候要完成？');sayDraw();return''}
  if(made.length){TK.drafts.push(...made);TK.last=true;const own=made.every(tkOwn);sayMsg('ath',own?'我整理好了，確認後我幫你記著，到時候提醒你：':`我整理成 ${made.length} 件任務，確認後再${made.some(tkOwn)?'處理':'派發'}：`);sayDraw()}
  return rest.join('。')}
function tkFind(id){return TK.drafts.find(x=>x.id===id)}
function tkSet(id,k,v){const d=tkFind(id);if(!d)return;d[k]=v;if(k==='due'){d.notes=[];d.note=/ \d\d:\d\d 前完成$/.test(d.note)?'':d.note;sayDraw()}else if(k==='title'){const b=document.querySelector(`#tk_${id} [data-ok]`);if(b)b.disabled=!v.trim()||!d.gs.length}}
function tkPick(id,g,on){const d=tkFind(id);if(!d)return;d.gs=g==='athena'?(on?[{g,o:''}]:[]):on?[...d.gs.filter(x=>x.g!=='athena'),{g,o:''}]:d.gs.filter(x=>x.g!==g);d.gs.sort((a,b)=>GK.indexOf(a.g)-GK.indexOf(b.g));
  const b=$('#sayLog'),y=b?b.scrollTop:0;sayDraw();if(b)b.scrollTop=y;const c=document.querySelector(`#tk_${id} [value="${g}"]`);if(c)c.focus({preventScroll:true})}
function tkCard(d){const A=tkOwn(d);
  return`<div class="say-d" id="tk_${d.id}" style="border-top-color:${SLOT[d.gs[0]?.g||'athena'].color}"><label><span>任務</span><input type="text" value="${esc(d.title)}" oninput="tkSet('${d.id}','title',this.value)"></label>
  <div class="pick-t">交給（可以選好幾組）</div><div class="pick">${[...GK,'athena'].map(g=>`<label><input type="checkbox" value="${g}"${d.gs.some(x=>x.g===g)?' checked':''} onchange="tkPick('${d.id}','${g}',this.checked)">${esc(g==='athena'?pName(g)+'（幫我記著，只有我看得到）':GROUPS[g].name+'（'+pName(g)+'）')}</label>`).join('')}</div>
  <div class="say-g"><label><span>期限</span><input type="date" value="${esc(d.due)}" onchange="tkSet('${d.id}','due',this.value)"></label><label><span>優先</span><select onchange="tkSet('${d.id}','pri',this.value)">${['一般','急'].map(x=>`<option${x===d.pri?' selected':''}>${x}</option>`).join('')}</select></label></div>
  <label><span>說明（選填）</span><input type="text" value="${esc(d.note)}" oninput="tkSet('${d.id}','note',this.value)"></label>
  <div class="say-n">${d.notes.map(n=>`<div>${esc(n)}</div>`).join('')}</div>
  <div class="say-b"><button class="btn" onclick="tkDrop('${d.id}')">不用了</button><button class="btn" onclick="tkToSay('${d.id}')">改成行程</button><button class="btn p" data-ok onclick="tkOK('${d.id}')"${d.busy||!d.title.trim()||!d.gs.length?' disabled':''}>${A?'幫我記著':'派發'}</button></div></div>`}
function tkCards(){const n=TK.drafts.length;return TK.drafts.map(tkCard).join('')+(n>1?`<div class="say-b" style="margin:0 0 12px"><button class="btn p" onclick="tkAll()">全部確認（${n} 件）</button></div>`:'')}
async function tkAll(){for(const d of TK.drafts.slice())await tkOK(d.id)}
function tkDrop(id){TK.drafts=TK.drafts.filter(x=>x.id!==id);sayMsg('ath','好，這件先不處理。');sayDraw()}
function tkToSay(id){const d=tkFind(id);if(!d)return;TK.drafts=TK.drafts.filter(x=>x!==d);TK.last=false;const p=sayParse(d.raw);if(!p.date){p.date=p.endDate=d.due||today();p.allDay=true}if(!p.title)p.title=d.title;const n={id:uid(),...p,raw:d.raw,st:'draft',chk:null};SAY.drafts.push(n);sayDraw();sayCheck(n)}
function tkFromSay(id){const d=SAY.drafts.find(x=>x.id===id);if(!d||d.busy)return;SAY.drafts=SAY.drafts.filter(x=>x!==d);TK.last=true;const p=tkParse(d.raw||d.title);TK.drafts.push({id:uid(),raw:d.raw||d.title,title:p.title||d.title,gs:p.to,due:p.due||d.date,pri:p.pri,note:p.note||(d.start&&!d.allDay?`${fmtD(d.date)} ${d.start}`:''),notes:[]});sayDraw()}
function tkLine(x,gs){return`📌 交辦任務｜${groupNames(gs)}\n${x.pri==='急'?'【急】':''}${x.title}${x.due?'\n期限：'+fmtD(x.due):''}${x.note?'\n說明：'+x.note:''}\n完成後請到系統「秘書長辦公室 → 任務交辦」按「回報完成」。`}
function tkCopy(ids){const L=S.tasks.filter(a=>ids.split(',').includes(a.id));if(L.length)copy(tkLine(L[0],L.map(x=>x.group)));else toast('這件任務已經刪除')}
async function tkOK(id){const d=tkFind(id);if(!d||ROLE!=='boss'||d.busy||!d.title.trim()||!d.gs.length)return;const title=d.title.trim(),note=d.note.trim(),when=d.due?`，期限 ${fmtD(d.due)}`:'';
  if(tkOwn(d)){d.busy=true;sayDraw();const ok=await atMut(r=>[...r,{id:d.id,title,due:d.due,pri:d.pri,note,at:today(),st:'open'}]);d.busy=false;if(ok){TK.drafts=TK.drafts.filter(x=>x!==d);sayMsg('ath',`記下了：「${esc(title)}」${when}。會放在首頁提醒你，做完按「完成了」。`)}sayDraw();return}
  const gs=d.gs.map(x=>x.g),names=groupNames(gs),ids=d.gs.map(x=>taskAdd([x.g],{title,owner:x.o||'',due:d.due,pri:d.pri,note})[0]).join(',');log(`交辦任務：${title}（${names}）`);save();TK.drafts=TK.drafts.filter(x=>x!==d);
  sayMsg('ath',`已派給${esc(names)}：「${esc(title)}」${when}。${gs.length>1?'各組分開回報，我再逐一請你核可。':'完成回報後我再請你核可。'}<div class="tk-a"><button class="btn sm" onclick="tkCopy('${ids}')">複製 LINE 通知</button> <button class="btn sm" onclick="tkUndo('${ids}')">收回</button></div>`);sayDraw();tkRefresh()}
/* 收回：還沒開始的收回，已經開始處理的組別留著 */
function tkUndo(ids){const L=S.tasks.filter(x=>ids.split(',').includes(x.id)),back=L.filter(x=>x.status==='待辦'),kept=L.filter(x=>x.status!=='待辦');
  if(kept.length&&!back.length){toast('已經開始處理，請到「任務交辦」修改',3500);return}
  if(back.length){S.tasks=S.tasks.filter(x=>!back.includes(x));log('收回任務：'+back[0].title);save()}
  const m=SAY.msgs.find(a=>a.html.includes(`tkUndo('${ids}')`));if(m)m.html=back.length?`已收回${esc(groupNames(back.map(x=>x.group)))}的「${esc(back[0].title)}」。${kept.length?`${esc(groupNames(kept.map(x=>x.group)))}已經開始處理，沒有收回，請到「任務交辦」修改。`:''}`:'這件任務已經刪除了。';sayDraw();tkRefresh()}
/* 對話框開著時重畫底下的頁面，不影響對話框 */
function tkRefresh(){if(['dash','boss'].includes(R)&&!(R==='boss'&&TAB.boss&&TAB.boss!=='tasks'))render()}

/* ---------- Athena 幫主管記著的事（只有主管自己看得到） ---------- */
const AT_SLOT='_athtodo';
function atRecs(){const p=Prefs.get(AT_SLOT);return(p&&Array.isArray(p.recs))?p.recs:[]}
function atOpen(){return ROLE==='boss'?atRecs().filter(x=>x.st==='open').sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')):[]}
function atAlert(){return atOpen().filter(x=>x.due&&x.due<=today()).length}
/* 存檔前先讀雲端最新一份，避免蓋掉別台裝置的紀錄 */
async function atMut(fn){if(ROLE!=='boss')return false;
  try{if(CLOUD&&ME){const a=await Cloud.getSettings();if(a[AT_SLOT])Prefs.data[AT_SLOT]=a[AT_SLOT]}
    const old=addDays(today(),-90);await Prefs.put(AT_SLOT,{recs:fn(atRecs().map(x=>({...x}))).filter(x=>x.st==='open'||(x.done||'')>=old)});return true}
  catch(e){toast('沒有存成功：'+(e.message||'請檢查網路')+'，請再試一次',4000);return false}
  finally{tkRefresh()}}
async function atDone(id){if(await atMut(r=>r.map(x=>x.id===id?{...x,st:'done',done:today()}:x)))toast('好，這件完成了')}
function atGive(id){const x=atRecs().find(a=>a.id===id);if(!x)return;form('派給組別',[{k:'title',label:'任務內容',req:1},{k:'groups',label:'交辦組別（可以選好幾組）',type:'multi',opts:GK.map(k=>[k,GROUPS[k].name+'（'+pName(k)+'）']),req:1},{k:'due',label:'期限',type:'date'},{k:'note',label:'說明',type:'textarea'}],{...x,groups:[]},o=>{
  const{groups,...r}=o;taskAdd(groups,{...r,pri:x.pri||'一般'});log('交辦任務：'+o.title);toast('已交辦給'+groupNames(groups));atMut(r=>r.map(a=>a.id===id?{...a,st:'given',done:today()}:a))})}
function atCard(cls){const L=atOpen();if(!L.length)return'';const t=today(),all=TAB.atAll?L.length:4;
  return`<div class="c ${cls||'b12'}" id="atCard" style="border-left:4px solid ${L.some(x=>x.due&&x.due<=t)?'#A67D5D':SLOT.athena.color}"><div class="ch">${avatar('athena',34)}<span style="margin-left:10px">${esc(pName('athena'))} 幫你記著 ${L.length} 件事</span><span class="sp"></span><span class="mute" style="white-space:nowrap">只有你看得到</span></div>${L.slice(0,all).map(x=>{const n=x.due?tcDays(t,x.due):null;
    return`<div class="row" style="flex-wrap:wrap"><span class="grow" style="min-width:200px"><b>${esc(x.title)}</b>${x.pri==='急'?' <span class="tag bad">急</span>':''}${x.note?`<br><span class="mute">${esc(x.note)}</span>`:''}</span>${n===null?'<span class="tag">沒有期限</span>':n<0?`<span class="tag bad">已過 ${-n} 天</span>`:n===0?'<span class="tag bad">今天</span>':`<span class="tag">${fmtD(x.due)}</span>`}<button class="btn sm" onclick="atGive('${x.id}')">派給組別</button><button class="btn sm p" onclick="atDone('${x.id}')">完成了</button></div>`}).join('')}${L.length>all?`<div class="row"><a class="link" onclick="TAB.atAll=1;render()">還有 ${L.length-all} 件，全部顯示</a></div>`:''}</div>`}
function atBell(){if(!atAlert())return false;go('dash');setTimeout(()=>{const c=$('#atCard');if(c)c.scrollIntoView({behavior:'smooth',block:'center'})},100);return true}
