/* ========== 跟秘書長說，就排行程（任務在 athena-task.js） ==========
   ・主管打字或用說的，例如「明天下午三點跟王經理開會」，整理成日期、時間、地點
   ・先對照主管行事曆、團隊行事曆與平台上的課程活動，撞期會提醒；主管按確認後才寫進主管自己的 Google 行事曆
   ・整理行程只在這台裝置上用規則解讀，不送 AI、不存雲端、不寫入修改紀錄；只有單位主管看得到
   ・按麥克風時，聲音轉文字由瀏覽器廠商（Google、Apple）的語音服務處理 */
"use strict";

/* ---------- 解讀 ---------- */
const SAY_C='零〇一二兩三四五六七八九',SAY_N2=`(?:\\d{2}|[${SAY_C}]?十[${SAY_C}]?)`,SAY_N=`(?:\\d{1,2}|[${SAY_C}]?十[${SAY_C}]?|[${SAY_C}])`;
const SAY_PER='凌晨|清晨|早上|上午|中午|下午|傍晚|晚上|晚間|夜間|半夜|早|晚|am|pm';
const SAY_T=`(?:(${SAY_PER})\\s*)?(?:(${SAY_N})\\s*[點点時](?![間候段])\\s*(半|整|[一三]刻|${SAY_N2}(?![個位人家])\\s*分?|${SAY_N}\\s*分)?鐘?|(\\d{1,2}):(\\d{2}))\\s*(am|pm)?`;
const SAY_TO='\\s*(?:到|至|~|-)\\s*';
const SAY_M='\u0001';
function sayNum(s){s=String(s).trim();if(/^\d+$/.test(s))return+s;const v=c=>c==='兩'?2:c==='〇'?0:'零一二三四五六七八九'.indexOf(c);
  const i=s.indexOf('十');return i<0?v(s):(i?v(s[0]):1)*10+(s[i+1]?v(s[i+1]):0)}
function sayNorm(t){return String(t||'').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/：/g,':').replace(/／/g,'/').replace(/[～〜–—－]/g,'-').replace(/[ \t\u3000]+/g,' ')
  .replace(/\b([ap])\.?m\b\.?/gi,(m,a)=>a.toLowerCase()+'m').replace(/([今明])(早|晚)(?!上|間|點)/g,(m,a,b)=>a+'天'+b+'上').replace(/([今明])(早上|晚上|晚間)/g,'$1天$2').replace(/([早晚快慢多少])一點(?![半鐘\d十])/g,'$1些')
  .replace(new RegExp(`(?<![\\d/月年:號日點零一二兩三四五六七八九十])(${SAY_N})(${SAY_TO})(?=(?:${SAY_PER})?\\s*${SAY_N}\\s*[點时時])`,'g'),'$1點$2')
  .replace(/(\d{1,2})\/(\d{1,2})-(\d{1,2})(?![\d/:點点時])/g,'$1/$2-$1/$3')
  .replace(new RegExp(`(?<![\\d/:零一二兩三四五六七八九十])(${SAY_N})(${SAY_TO})(?=${SAY_N}\\s*[號日])`,'g'),'$1號$2').trim()}
/* 一個時刻：m 是 SAY_T 的六個群組；回傳分鐘數，guess 表示沒說上午下午、由系統判斷 */
function sayClock(g){let[per,h,mm,h2,m2,ap]=g;const col=h==null;h=col?+h2:sayNum(h);let mi=col?+m2:!mm||mm==='整'?0:mm==='半'?30:mm[1]==='刻'?(mm[0]==='一'?15:45):sayNum(mm.replace(/\s*分/,''));
  if(h>24||mi>59)return null;const said=h;const p=ap||per||'';let guess=false;
  if(/下午|傍晚|晚|夜間|pm/.test(p)){if(h<12)h+=12;else if(h===12&&/晚|夜/.test(p))h=24}
  else if(p==='半夜'||p==='凌晨'||p==='am'){if(h===12)h=0;else if(p==='半夜'&&h===11)h=23}
  else if(p==='中午'){if(h<5)h+=12}
  else if(!p&&h>=1&&h<=6&&!(col&&h2.length===2)){h+=12;guess=true}
  return{t:h*60+mi,per:p,guess,amb:!p&&said<=12}}
const sayHM=t=>pad(Math.floor(t/60)%24)+':'+pad(t%60),sayMin=s=>(+s.slice(0,2))*60+(+s.slice(3));
function sayYmd(y,m,d){const x=new Date(y,m-1,d);return m>=1&&m<=12&&x.getMonth()===m-1&&x.getDate()===d?iso(x):''}
/* 找一個日期；at0 表示只看字串開頭（用在「5號到7號」的後半段） */
function sayDate(s,base,ctx){const Y=+base.slice(0,4),Mo=+base.slice(5,7);const at=ctx?'^':'';const re=p=>new RegExp(at+p).exec(s);let m;const hit=(d,x={})=>({d,i:m.index,len:m[0].length,...x});
  const md=(y,mo,d)=>{let r=sayYmd(y||Y,mo,d);if(!r)return hit('',{bad:`${mo}/${d}`});if(!y&&r<(ctx||base)){r=sayYmd(Y+1,mo,d)||r;return hit(r,{note:ctx||addDays(sayYmd(Y,mo,d),90)<base?'':`今年的 ${mo}/${d} 已經過了，我排到 ${r.slice(0,4)} 年。`,ex:1})}return hit(r,{ex:1})};
  if(m=re(`(?:(\\d{4})|(?:民國)?(1\\d{2}))\\s*[年/.-]\\s*(${SAY_N})\\s*[月/.-]\\s*(${SAY_N})\\s*[日號]?`))return md(m[1]?+m[1]:+m[2]+1911,sayNum(m[3]),sayNum(m[4]));
  if(m=re(`(明年|今年)?\\s*(${SAY_N})\\s*月\\s*(${SAY_N})(?:\\s*[日號])?`))return md(m[1]?Y+(m[1]==='明年'?1:0):0,sayNum(m[2]),sayNum(m[3]));
  if(m=re('(?<!\\d)(\\d{1,2})/(\\d{1,2})(?!\\d)'))return md(0,+m[1],+m[2]);
  if(m=re('大後天|後天|明天|明日|今天|今日'))return hit(addDays(base,{大後天:3,後天:2,明天:1,明日:1}[m[0]]||0));
  if(m=re(`(這個?月|本月|下個?月)?\\s*(?:的)?\\s*(${SAY_N})\\s*(?:號(?![館店樓門出會教])|日(?![遊內]))`)){const d=sayNum(m[2]);let mo=Mo,y=Y;
    if(ctx){y=+ctx.slice(0,4);mo=+ctx.slice(5,7);if(d<+ctx.slice(8))mo++}else if(m[1]&&m[1][0]==='下')mo++;else if(!m[1]&&d<+base.slice(8))mo++;
    if(mo>12){mo-=12;y++}const r=sayYmd(y,mo,d);return r?hit(r,{ex:1}):hit('',{bad:`${mo}/${d}`})}
  if(m=re('(?<![一二兩三四五每\\d])(下下|下|這|本)?個?(?:週|周|禮拜|星期)([一二三四五六日天1-6])(?!\\d)')){const k='一二三四五六日'.indexOf(m[2]==='天'?'日':m[2]);const n=k<0?+m[2]-1:k;const mon=weekStart(ctx||base);
    let d=addDays(mon,n+(m[1]==='下下'?14:m[1]==='下'?7:0));if(!m[1]&&d<(ctx||base))d=addDays(d,7);return hit(d,{wd:n})}
  if(!ctx&&(m=re(`(${SAY_N})\\s*(天|個?(?:週|禮拜|星期))[之以]?後`)))return hit(addDays(base,sayNum(m[1])*(m[2]==='天'?1:7)));
  return null}
const SAY_VERB='開|跟|和|與|見|談|吃|聚|參加|上課|拜訪|討論|簽|面談|舉行|舉辦|辦|看|做|碰面|集合|面試|授課|主持|有|喝|約|聽|領|拿|接|送';
function sayTitle(s){s=s.replace(/\u0001+/g,SAY_M).split(SAY_M).map(x=>x.replace(/^[\s,，。、;；.!！]+|[\s,，。、;；.!！]+$/g,'')).filter(Boolean).join('');let p;
  do{p=s;s=s.replace(/^(?:hi|hello|嗨|哈囉|你好)[\s,，]*/i,'').replace(/^(?:athena|秘書長|秘書)[\s,，]*/i,'').replace(/^(?:請(?!假|客)|麻煩你?|幫我|幫忙|記得|臨時|安排|新增|加入|加上|加|排進?|登記|記一下)(?:一下)?(?:[一1]?個)?/,'').replace(/^(?:我(?:們)?(?:要|有|會|想|得)?(?:[一1]?個)?)(?=.{2})|^(?:會|要|有)[一1]?個|^(?:要|有)(?=.{2})/,'').replace(/^(?:行程|時間|日期|主題)\s*[:是]?\s*(?=.{2})/,'').replace(/^[\s,，。、:的]+/,'').replace(/(?:謝謝你?|感謝|喔|哦|唷|啦|吧|的行程)$/,'').replace(/[\s,，。、;；:!！]+$/,'')}while(p!==s);
  return s==='會'?'開會':/^(行程|事|事情)$/.test(s)?'':s}
/* 主要入口：一段話 → {title,date,endDate,start,end,allDay,loc,notes,has} */
function sayParse(text,base,now){base=base||today();let s=sayNorm(text);const notes=[],has={};const o={title:'',date:'',endDate:'',start:'',end:'',allDay:false,loc:'',notes,has};const cut=(i,n)=>{s=s.slice(0,i)+SAY_M+s.slice(i+n)};let m;
  if(m=/每(?:天|日|週|周|月|年|個月|個?禮拜|個?星期)/.exec(s)){notes.push('重複的行程我還不會排，這次只先排一天。');s=s.replace(m[0],/天|日|月|年/.test(m[0])?SAY_M:'週')}
  if(m=new RegExp(`(?:提前|提早|前)?\\s*(?:(?:\\d{1,3}|${SAY_N}|半)個?\\s*(?:分鐘|小時|天)前?)?\\s*(?:記得)?(?:提醒|通知)(?:我|一下)*`).exec(s)){cut(m.index,m[0].length);notes.push('提醒時間請在 Google 行事曆設定，我先把行程排好。')}
  s=s.replace(/(?:這個?)?週末/,'週六');
  let d=sayDate(s,base);
  if(d){if(d.bad)notes.push(`沒有 ${d.bad} 這一天，請再確認日期。`);else{o.date=d.d;has.date=true;if(d.note)notes.push(d.note)}
    const rest=s.slice(d.i+d.len);const to=new RegExp('^'+SAY_TO).exec(rest);const e=o.date&&to&&sayDate(rest.slice(to[0].length),base,o.date);
    if(e&&e.d&&e.d>=o.date){o.endDate=e.d;cut(d.i,d.len+to[0].length+e.len)}else cut(d.i,d.len);
    if(d.ex&&(m=/\(?(?:週|周|禮拜|星期)([一二三四五六日天])\)?|[(（]([一二三四五六日])[)）]/.exec(s))){const w=(m[1]||m[2]).replace('天','日');cut(m.index,m[0].length);if(o.date&&wd(o.date)!==w)notes.push(`${fmtD(o.date).split('（')[0]} 是週${wd(o.date)}，不是週${w}，請確認日期。`)}}
  let dur=0;if(m=new RegExp(`(?:大約|大概|約|共|為時)?\\s*(?:(\\d+(?:\\.\\d+)?|${SAY_N})\\s*個?(半)?|(半)個?)\\s*(?:小時|鐘頭)(半)?`).exec(s)){dur=m[3]?30:Math.round((/^\d/.test(m[1])?+m[1]:sayNum(m[1]))*60)+(m[2]||m[4]?30:0);cut(m.index,m[0].length)}
  else if(m=/(?:大約|大概|約)?\s*(\d{2,3}|[二三四五六七八九]?十[五]?)\s*分鐘/.exec(s)){dur=/^\d/.test(m[1])?+m[1]:sayNum(m[1]);cut(m.index,m[0].length)}
  let a=null,b=null;
  if(m=new RegExp(SAY_T).exec(s)){a=sayClock(m.slice(1,7));const i=m.index,n=m[0].length;let r=new RegExp('^'+SAY_TO+SAY_T).exec(s.slice(i+n));
    if(r){b=sayClock(r.slice(1,7));cut(i,n+r[0].length)}else{cut(i,n);if(r=new RegExp('(?:到|至)\\s*'+SAY_T).exec(s)){b=sayClock(r.slice(1,7));cut(r.index,r[0].length)}}
    if(!a){b=null;notes.push('時間我聽不懂，請再確認。')}}
  else if(m=/凌晨|清晨|早上|上午|中午|下午|傍晚|晚上|晚間/.exec(s)){const t={凌晨:300,清晨:360,早上:540,上午:600,中午:720,下午:840,傍晚:1020,晚上:1140,晚間:1140}[m[0]];a={t,per:m[0]};cut(m.index,m[0].length);notes.push(`你只說${m[0]}，我先放 ${sayHM(t)}。`)}
  if(m=/(?:一)?整天|全天/.exec(s)){cut(m.index,m[0].length);o.allDay=true;has.time=true}
  if(m=/(?:地點|地址)\s*(?:改成|改到|是|在|:)?\s*([^\u0001,，。;；\n]+)/.exec(s)){o.loc=m[1].trim();cut(m.index,m[0].length)}
  else if(m=new RegExp(`(?:改)?在\\s*([^\\u0001,，。;； \\n]{2,}?)(?=[\\u0001,，。;； \\n]|$|(?:${SAY_VERB}))`).exec(s)){o.loc=m[1].trim();cut(m.index,m[0].length)}
  if(o.loc)has.loc=true;
  if(a&&!o.allDay){has.time=true;
    if(!o.date){const n=now||new Date(),nm=n.getHours()*60+n.getMinutes();o.date=a.t>nm?base:addDays(base,1);notes.push(`你沒說哪一天，我先放${o.date===base?'今天':'明天'}。`)}
    if(a.guess)notes.push(`${Math.floor(a.t/60)-12} 點我當成下午，不對的話請直接改。`);
    if(o.endDate&&o.endDate>o.date){o.allDay=true;notes.push(`跨好幾天的行程我先排全天，${sayHM(a.t)} 沒有放進去。`)}
    else{let t=a.t;if(t>=1440){t-=1440;o.date=addDays(o.date,1);notes.push(`半夜 12 點算 ${fmtD(o.date)} 凌晨。`)}
      let e=dur?t+dur:t+60;
      if(b){e=b.t;if(b.amb){e%=720;while(e<=t)e+=720}else if(e<=t)e+=1440}
      else if(!dur)notes.push('你沒說多久，我先抓 1 小時。');
      o.start=sayHM(t);o.end=sayHM(e);o.endDate=addDays(o.date,Math.floor(e/1440))}}
  else if(!o.allDay){o.allDay=true;if(!o.date){o.date=base;notes.push('你沒說哪一天，我先放今天。')}else if(o.endDate<=o.date)notes.push('你沒說幾點，我先排全天。')}
  if(o.allDay&&!o.date){o.date=base;notes.push('你沒說哪一天，我先放今天。')}
  if(!o.endDate||o.endDate<o.date)o.endDate=o.date;
  o.title=sayTitle(s).slice(0,80);return o}
/* 一次說好幾個行程：換行、分號，或逗號後面又有新的時間，就拆開 */
function saySplit(text){const T=new RegExp(SAY_T),out=[];for(const p of String(text).split(/[\n;；。]+|(?:然後|接著|還有|另外)[,，]?/)){if(!p.trim())continue;let cur='';for(const q of p.split(/[,，]/)){const b=sayNorm(q);if(cur&&T.test(b)&&T.test(sayNorm(cur))&&sayTitle(sayParse(cur).title)&&sayParse(q).title){out.push(cur);cur=q}else cur+=(cur?'，':'')+q}out.push(cur)}return out.map(x=>x.trim()).filter(Boolean)}

/* ---------- 對照行事曆 ---------- */
const SAY={owner:null,msgs:[],drafts:[],cache:{},ver:0,verErr:'',rec:null};
function sayReset(){sayStop();Object.assign(TK,{drafts:[],last:false});Object.assign(SAY,{msgs:[],drafts:[],cache:{},ver:0,verErr:''})}
async function sayEvents(from,to,force){const k=from+to,c=SAY.cache[k];if(!force&&c&&Date.now()-c.at<6e4)return c.v;
  const L=[],miss=[],q={from:addDays(from,-1),to,own:1,extra:gbExtra()};const seen=new Set();const add=x=>{const id=[x.title,x.date,x.start].join('|');if(!seen.has(id)){seen.add(id);L.push(x)}};
  const rs=await Promise.allSettled([gbOn()?gcalCall('list',null,q,true):Promise.reject(new Error('off')),gcalOn()?gcalCall('list',null,q):Promise.reject(new Error('off'))]);
  rs.forEach((r,i)=>{if(r.status==='rejected'){miss.push(i?'團隊行事曆':'主管行事曆');return}for(const e of r.value.events||[])if(!e.hl)add({title:e.title,date:e.date,endDate:e.endDate||e.date,start:e.allDay?'':e.start,end:e.allDay?'':e.end,src:i?'團隊':e.own?'我的':e.src?esc(e.src):'公司'})});
  const plat=(d,t,title,src)=>{const x=gcalTime(t);add({title,date:d,endDate:x&&x.e<=x.s?addDays(d,1):d,start:x?x.s:'',end:x?x.e:'',src})};
  for(const x of S.edu.courses)if(x.date>=from&&x.date<=to&&x.status!=='已取消'&&!calHolidays()[x.date]&&x.topic)plat(x.date,x.time,x.topic,'課程');
  for(const x of S.event.events)if(x.date>=from&&x.date<=to)plat(x.date,x.time,x.title,'活動');
  const v={list:L.filter(e=>e.endDate>=from&&e.date<=to).sort((a,b)=>(a.date+(a.start||'00')).localeCompare(b.date+(b.start||'00'))),miss};if(!miss.length||!gbOn())SAY.cache[k]={at:Date.now(),v};return v}
function sayClash(d,L){const s=d.date+d.start,e=d.endDate+d.end;return L.filter(x=>x.start&&d.start&&!d.allDay&&x.date+x.start<e&&x.endDate+x.end>s)}
function sayWhen(d){const x=fmtD(d.date);return d.allDay?(d.endDate>d.date?x+'–'+fmtD(d.endDate):x)+' 全天':`${x} ${d.start}–${d.endDate>d.date?'隔天 ':''}${d.end}`}
function sayEvLine(e){return`<div class="say-ev"><b>${e.start?esc(e.start)+'–'+esc(e.end):'全天'}</b><span class="grow">${esc(e.title)}</span><span class="mute">${e.src}</span></div>`}

/* ---------- 對話 ---------- */
function sayMsg(who,html){SAY.msgs.push({who,html});if(SAY.msgs.length>30)SAY.msgs.shift()}
function sayIsAsk(t,p){return/有空|有沒有(?:其他)?(?:行程|事|約|安排)|(?:什麼|哪些|幾個)(?:行程|事|約|安排)|(?:行程|安排)(?:嗎|呢|[?？])/.test(t)||(!p.title&&!p.start&&/行程$/.test(t.trim())&&!/排|新增|加/.test(t))}
async function saySend(text){text=String(text||'').trim();if(!text||ROLE!=='boss')return;sayMsg('me',esc(text));text=tkTake(text);if(!text)return;TK.last=false;const live=SAY.drafts[SAY.drafts.length-1];
  const p0=sayParse(text);
  if(sayIsAsk(text,p0)){const wk=/(這|本|下)個?(?:週|周|禮拜|星期)(?![一二三四五六日天])/.exec(text);let a=p0.date,b=p0.endDate;if(wk){a=addDays(weekStart(today()),wk[1]==='下'?7:0);b=addDays(a,6);if(a<today())a=today()}
    sayMsg('ath','我看一下行事曆…');sayDraw();const mine=SAY.msgs[SAY.msgs.length-1];
    try{const{list,miss}=await sayEvents(a,b);const cl=!wk&&p0.start?sayClash(p0,list):null;let h=cl?(cl.length?`${sayWhen(p0)} 已經有行程了。`:`${sayWhen(p0)} 目前沒有行程。`)+(list.length?'那天還有：':''):list.length?`${a===b?fmtD(a):fmtD(a)+'–'+fmtD(b)} 有 ${list.length} 項：`:`${a===b?fmtD(a):fmtD(a)+'–'+fmtD(b)} 沒有行程。`;
      let last='';h+=list.map(e=>(a!==b&&e.date!==last?`<div class="mute" style="margin-top:6px">${fmtD(last=e.date)}</div>`:'')+sayEvLine(e)).join('');if(miss.length)h+=`<div class="warn-t">讀不到${miss.join('、')}，可能還有我沒看到的行程。</div>`;mine.html=h}
    catch(e){mine.html='行事曆讀不到：'+esc(e.message)}sayDraw();return}
  if(live&&/^(?:不是|不對|改|時間|日期|地點|換)/.test(text)){const p=sayParse(text.replace(/^(?:不是|不對)[,，\s]*/,'').replace(/^(時間|日期)?(?:改|換)(?:成|到|為|在)?/,'').replace(/^(?:時間|日期)(?:是)?/,''),live.date);const ch=[];
    if(p.has.date){const n=tcDays(live.date,p.date);live.date=p.date;live.endDate=p.endDate>p.date&&p.allDay?p.endDate:addDays(live.endDate,n);ch.push('日期')}
    if(p.has.time){if(p.allDay){live.allDay=true;live.endDate=live.date}else{const keep=live.start&&!live.allDay&&p.notes.some(x=>x.includes('1 小時'))?tcDays(live.date,live.endDate)*1440+sayMin(live.end)-sayMin(live.start):0;live.allDay=false;live.start=p.start;const e=keep?sayMin(p.start)+keep:0;live.end=keep?sayHM(e):p.end;live.endDate=addDays(live.date,keep?Math.floor(e/1440):p.end<=p.start?1:0)}ch.push('時間')}
    if(p.has.loc){live.loc=p.loc;ch.push('地點')}
    if(ch.length){live.notes=p.notes.filter(x=>x.includes('當成下午')||x.includes('請確認'));sayMsg('ath',`好，${ch.join('和')}改好了：${esc(sayWhen(live))}${live.loc?'，'+esc(live.loc):''}。`);sayDraw();sayCheck(live);return}
    sayMsg('ath','我不確定要改哪裡，請直接在下面的卡片上修改。');sayDraw();return}
  const made=[];let base=null;for(const part of saySplit(text)){const p=sayParse(part);if(base&&!p.has.date){const n=tcDays(p.date,base);p.date=base;p.endDate=addDays(p.endDate,n);p.notes=p.notes.filter(x=>!x.startsWith('你沒說哪一天'))}if(p.has.date)base=p.date;
    if(!p.title&&!p.has.date&&!p.has.time)continue;made.push({id:uid(),...p,raw:part,st:'draft',chk:null})}
  if(!made.length||made.every(d=>!d.has.date&&!d.has.time)){sayMsg('ath','我沒聽懂。行程可以這樣說：「明天下午三點在公司跟王經理開會」；任務可以這樣說：「請教育訓練組週五前交課表」。');sayDraw();return}
  SAY.drafts.push(...made);sayMsg('ath',made.length>1?`我整理成 ${made.length} 個行程，確認後我再排進去：`:'我整理好了，確認後我再排進去：');sayDraw();made.forEach(d=>sayCheck(d))}
async function sayCheck(d){const k=d.chkKey=uid();d.chk=null;sayFoot(d);try{const r=await sayEvents(d.date,d.endDate);if(d.chkKey!==k)return;d.chk=r}catch(e){if(d.chkKey!==k)return;d.chk={list:[],miss:['行事曆']}}sayFoot(d);const b=$('#sayLog');if(b&&d===SAY.drafts[SAY.drafts.length-1]&&!b.contains(document.activeElement))b.scrollTop=b.scrollHeight}
async function sayVer(){if(!gbOn()){SAY.ver=1;return}try{const j=await gcalCall('ping',null,null,true);SAY.ver=j.v||1;SAY.verErr=''}catch(e){SAY.ver=1;SAY.verErr=e.message}SAY.drafts.forEach(sayFoot);sayTip()}

/* ---------- 確認後寫入 ---------- */
function sayLink(d){const f=x=>x.replace(/[-:]/g,'');const t=d.allDay?f(d.date)+'/'+f(addDays(d.endDate,1)):f(d.date)+'T'+f(d.start)+'00/'+f(d.endDate)+'T'+f(d.end)+'00';
  return'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:d.title,dates:t,ctz:GCAL_TZ,...(d.loc?{location:d.loc}:{})})}
function sayBad(d){return!d.title.trim()?'請填行程名稱':!d.date?'請選日期':!d.allDay&&(!d.start||!d.end)?'請填開始和結束時間':d.allDay&&d.endDate<d.date?'結束日期比開始早':''}
function sayAfter(d){SAY.cache={};for(let m=d.date.slice(0,7);m<=d.endDate.slice(0,7);m=shiftM(m,1))delete GB.months[m];if(typeof TCG!=='undefined')TCG.at=0;if(['dash','cal','boss'].includes(R)&&!(R==='boss'&&TAB.boss&&TAB.boss!=='tasks'))render()}
async function sayOK(id){const d=SAY.drafts.find(x=>x.id===id);if(!d||ROLE!=='boss'||d.busy)return;const bad=sayBad(d);if(bad){toast(bad);return}
  if(SAY.ver<GCAL_WV){window.open(sayLink(d),'_blank','noopener');SAY.drafts=SAY.drafts.filter(x=>x!==d);sayMsg('ath',`已打開 Google 行事曆，請在那邊按「儲存」：${esc(sayWhen(d))}「${esc(d.title)}」。`);SAY.cache={};sayDraw();return}
  d.busy=true;sayFoot(d);
  try{const j=await gcalCall('bossAdd',{rid:d.id,title:d.title.trim(),date:d.date,endDate:d.endDate,start:d.allDay?'':d.start,end:d.allDay?'':d.end,loc:d.loc.trim()},null,true);
    SAY.drafts=SAY.drafts.filter(x=>x!==d);sayMsg('ath',`排好了：${esc(sayWhen(d))}「${esc(d.title)}」${d.loc?'，'+esc(d.loc):''}。<div><button class="btn sm" onclick="sayUndo(this,'${esc(String(j.id)).replace(/[^\w@.\-]/g,'')}','${d.date}','${d.endDate}')">取消這個行程</button></div>`);sayDraw();sayAfter(d)}
  catch(e){d.busy=false;d.err='沒有排成功：'+e.message+'。可以再按一次，不會重複。';sayFoot(d)}}
async function sayUndo(b,eid,date,endDate){b.disabled=true;b.textContent='取消中…';try{await gcalCall('bossDel',{id:eid},null,true);const m=SAY.msgs.find(x=>x.html.includes(`'${eid}'`));if(m)m.html=m.html.replace(/<div><button[\s\S]*$/,'').replace(/^排好了/,'已取消');sayDraw();sayAfter({date,endDate})}catch(e){b.disabled=false;b.textContent='取消這個行程';toast('取消失敗：'+e.message,4500)}}
function sayDrop(id){SAY.drafts=SAY.drafts.filter(x=>x.id!==id);sayMsg('ath','好，這個先不排。');sayDraw()}
function saySet(id,k,v){const d=SAY.drafts.find(x=>x.id===id);if(!d)return;d.err='';
  if(k==='title'||k==='loc'){d[k]=v;sayFoot(d);return}
  if(k==='allDay'){d.allDay=v;if(!v&&!d.start){d.start='09:00';d.end='10:00'}d.endDate=v?d.date:addDays(d.date,d.end<=d.start?1:0);d.notes=[];sayDraw();sayCheck(d);return}
  if(!v)return;
  if(k==='date'){const n=d.allDay?tcDays(d.date,d.endDate):0;d.date=v;d.endDate=d.allDay?addDays(v,n):addDays(v,d.end<=d.start?1:0)}
  else if(k==='endDate')d.endDate=v;
  else{if(k==='start'){const len=(sayMin(d.end)-sayMin(d.start)+1440)%1440||60;d.start=v;d.end=sayHM(sayMin(v)+len)}else d.end=v;d.endDate=addDays(d.date,d.end<=d.start?1:0)}
  const c=document.getElementById('say_'+id);if(c)for(const f of['date','endDate','start','end']){const i=c.querySelector(`[data-f=${f}]`);if(i&&i.value!==d[f])i.value=d[f]}
  d.notes=[];const n=c&&c.querySelector('.say-n');if(n)n.innerHTML='';if(d.date&&d.endDate>=d.date)sayCheck(d);else sayFoot(d)}

/* ---------- 畫面 ---------- */
function sayFootHTML(d){let h='';const bad=sayBad(d);const ck=d.chk;const clash=ck?sayClash(d,ck.list):[];
  if(!ck)h+='<div class="mute">對照行事曆中…</div>';
  else{if(clash.length)h+=`<div class="say-x"><b>${I('alert',15)} 撞期了，這段時間已經有：</b>${clash.map(sayEvLine).join('')}</div>`;
    const o=ck.list.filter(e=>!clash.includes(e));if(o.length)h+=`<div class="say-o"><span class="mute">${clash.length?'':'沒有撞期。'}當天還有：</span>${o.slice(0,6).map(sayEvLine).join('')}${o.length>6?`<span class="mute">另外 ${o.length-6} 項</span>`:''}</div>`;else if(!clash.length&&!ck.miss.length)h+='<div class="mute">沒有撞期，當天沒有其他行程。</div>';
    if(ck.miss.length)h+=`<div class="warn-t" style="font-size:13px">讀不到${ck.miss.join('、')}，沒辦法完整確認有沒有撞期。</div>`}
  if(d.err)h+=`<div class="warn-t">${esc(d.err)}</div>`;
  const lab=d.busy?'排進去中…':!SAY.ver?'準備中…':(clash.length?'撞期，還是要排':SAY.ver<GCAL_WV?'到 Google 行事曆儲存':'排進行事曆');
  return h+`<div class="say-b"><button class="btn" onclick="sayDrop('${d.id}')"${d.busy?' disabled':''}>不排了</button><button class="btn" onclick="tkFromSay('${d.id}')"${d.busy?' disabled':''}>改成任務</button><button class="btn ${clash.length?'warn-b':'p'}" onclick="sayOK('${d.id}')"${d.busy||!SAY.ver||bad?' disabled':''}>${lab}</button></div>${bad?`<div class="mute" style="text-align:right">${bad}</div>`:''}`}
function sayFoot(d){const c=document.getElementById('say_'+d.id);if(c)c.querySelector('.say-f').innerHTML=sayFootHTML(d)}
function sayCard1(d){const f=(k,t,l)=>`<label><span>${l}</span><input data-f="${k}" type="${t}" value="${esc(d[k])}" on${t==='text'?'input':'change'}="saySet('${d.id}','${k}',this.value)"></label>`;
  return`<div class="say-d" id="say_${d.id}">${f('title','text','行程')}<div class="say-g dt">${f('date','date','日期')}${d.allDay?f('endDate','date','到'):f('start','time','開始')+f('end','time','結束')}</div>
  <div class="say-g">${f('loc','text','地點')}<label class="say-c"><input type="checkbox"${d.allDay?' checked':''} onchange="saySet('${d.id}','allDay',this.checked)">全天</label></div>
  <div class="say-n">${d.notes.map(n=>`<div>${esc(n)}</div>`).join('')}</div><div class="say-f">${sayFootHTML(d)}</div></div>`}
function sayDraw(){const b=$('#sayLog');if(!b)return;const av=avatar('athena',28);
  b.innerHTML=(SAY.msgs.length?'':`<div class="say-m">${av}<div>有臨時的行程或任務，直接跟我說就好。例如：<div class="say-e">${['明天下午三點跟王經理開會',`請 ${pName('edu')} 週五前交下個月課表`,'提醒我月底前確認尾牙場地','後天有什麼行程？','有哪些任務？'].map(x=>`<button class="btn sm" onclick="saySend(this.textContent)">${esc(x)}</button>`).join('')}</div></div></div>`)
    +SAY.msgs.map(m=>m.who==='me'?`<div class="say-m mine"><div>${m.html}</div></div>`:`<div class="say-m">${av}<div>${m.html}</div></div>`).join('')+SAY.drafts.map(sayCard1).join('')+tkCards();
  b.scrollTop=b.scrollHeight}
function sayTip(){const t=$('#sayTip');if(!t)return;
  t.innerHTML=!gbOn()?`還沒連結主管行事曆，確認後會打開 Google 行事曆讓你按儲存。<a onclick="gcalSetup()">連結主管行事曆</a>`:SAY.verErr?`行事曆連不上（${esc(SAY.verErr)}），確認後會改成打開 Google 行事曆讓你按儲存。`:SAY.ver&&SAY.ver<GCAL_WV?`更新行事曆程式後才能直接排進去，現在會打開 Google 行事曆讓你按儲存。<a onclick="gcalUpdate()">怎麼更新</a>`:'行程排進你自己的 Google 行事曆，團隊看不到；任務派給組別後，該組負責人看得到。'}
const SayRec=window.SpeechRecognition||window.webkitSpeechRecognition;
function sayStop(){const r=SAY.rec;SAY.rec=null;if(r)try{r.abort()}catch(e){}const b=$('#sayMic');if(b)b.classList.remove('on')}
function sayMic(){const inp=$('#sayIn');if(!inp)return;if(SAY.rec){const r=SAY.rec;try{r.stop()}catch(e){sayStop()}return}
  const kb='請點輸入框，再按手機鍵盤上的麥克風說話';if(!SayRec){inp.focus();toast(kb,4000);return}
  const r=SAY.rec=new SayRec();r.lang='zh-TW';r.interimResults=true;r.continuous=false;let txt='',bad=false;
  r.onresult=e=>{txt=[...e.results].map(x=>x[0].transcript).join('');const i=$('#sayIn');if(i)i.value=txt};
  r.onerror=e=>{bad=true;if(e.error==='aborted')return;toast(e.error==='no-speech'?'沒有聽到聲音，請再說一次':e.error==='not-allowed'?'麥克風沒有開啟權限。'+kb:'這個裝置現在不能用語音輸入。'+kb,4500)};
  r.onend=()=>{if(SAY.rec!==r)return;SAY.rec=null;const b=$('#sayMic');if(b)b.classList.remove('on');const i=$('#sayIn');if(!bad&&txt&&i){i.value='';saySend(txt)}};
  try{r.start();$('#sayMic').classList.add('on')}catch(e){SAY.rec=null;toast(kb,4000)}}
function sayOpen(mic){if(ROLE!=='boss')return;const me=(typeof ME!=='undefined'&&ME&&ME.id)||'local';if(SAY.owner!==me){sayReset();SAY.owner=me}
  modal(`<div class="say-h">${avatar('athena',40)}<div class="grow"><b>跟 ${esc(pName('athena'))} 說</b><div class="mute" id="sayTip"></div></div><button class="btn sm" data-x="c">關閉</button></div><div id="sayLog" aria-live="polite"></div>
  <form class="say-i"><input id="sayIn" autocomplete="off" enterkeyhint="send" aria-label="跟秘書長說行程或任務" placeholder="行程或任務都可以說"><button type="button" class="btn" id="sayMic" aria-label="用說的">${sayMicIcon()}</button><button class="btn p">送出</button></form>`,m=>{m.querySelector('.modal').classList.add('say');
    m.querySelector('[data-x=c]').onclick=()=>{sayStop();closeModal()};m.querySelector('#sayMic').onclick=sayMic;
    m.querySelector('form').onsubmit=e=>{e.preventDefault();sayStop();const i=$('#sayIn');const t=i.value;i.value='';saySend(t)}});
  sayDraw();sayTip();SAY.drafts.forEach(sayCheck);sayVer();if(mic)sayMic();else $('#sayIn').focus()}
function sayMicIcon(){return`<svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>`}
/* 首頁與秘書長辦公室的入口 */
function sayBar(cls){if(ROLE!=='boss')return'';return`<div class="c say-bar ${cls||''}">${avatar('athena',38)}<button class="say-go" onclick="sayOpen()">臨時行程或任務，直接跟 ${esc(pName('athena'))} 說<span>，例如「請 ${esc(pName('edu'))} 週五前交課表」</span></button><button class="btn" onclick="sayOpen(true)" aria-label="用說的">${sayMicIcon()}</button></div>`}
