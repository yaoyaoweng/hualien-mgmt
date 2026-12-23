/* ========== 粉專小幫手（Google Apps Script 串接） ==========
   主管用自己的 Google 帳號部署一支 Apps Script，負責三件事：
   ・Alex／Athena 的 AI：Claude 金鑰只存在 Google 的「指令碼屬性」
   ・貼文圖片：存在主管自己的 Google 雲端硬碟
   ・FB 自動發文：粉專權杖只存在 Google；每 15 分鐘把到時間的「已審核」貼文發出去，發完回填連結
   金鑰和權杖只會從瀏覽器直接送到 Google，不會存進網站或資料庫。
   團隊金鑰（KEY）給資訊組用來排程、寫稿；管理金鑰（ADMIN）只存在主管個人設定，才能換金鑰／權杖。 */
"use strict";
const FB_VER='v25.0';
const FB_SV=2; // 小幫手程式版本：改了 fbScript 就加 1
function fbA(){S.info.fbAuto=Object.assign({url:'',key:'',page:'',ai:false},S.info.fbAuto||{});return S.info.fbAuto}
function fbAdm(){return(typeof Prefs!=='undefined'&&Prefs.get('_fb_admin'))||{}}
function fbOn(){const a=fbA();return!!(a.url&&a.key)}
function fbAutoOn(){return fbOn()&&!!fbA().page}
function aiOn(){return fbOn()&&!!fbA().ai}
const FBS={done:{},err:{},queued:[],last:'',pulled:0,busy:false,msg:''};

async function fbCall(action,body,q,admin){const a=fbA();if(!fbOn())throw new Error('還沒完成「粉專小幫手」設定');
  const key=admin?fbAdm().key:a.key;if(!key)throw new Error('這台裝置沒有管理金鑰，請單位主管操作');
  let r;
  if(body)r=await fetch(a.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...body,action,key})});
  else r=await fetch(a.url+(a.url.includes('?')?'&':'?')+new URLSearchParams({action,key,...(q||{})}));
  if(!r.ok)throw new Error('Google 連線失敗（'+r.status+'）');
  let j;try{j=await r.json()}catch(e){throw new Error('Google 回覆格式不正確，請確認部署時「誰可以存取」選了「所有人」')}
  if(!j.ok)throw new Error(j.error==='key'?'金鑰不符，請主管重新設定粉專小幫手':j.error||'Google 回覆錯誤');
  return j}

/* --- 哪些貼文要排入 --- */
function fbTime(p){return/^\d{2}:\d{2}$/.test(p.time||'')?p.time:'09:00'}
function fbImgs(p){return(p.imgs||[]).map(x=>x.id).filter(Boolean)}
function fbBlock(p){if(!p.text||!p.text.trim())return'沒有貼文內容';const hits=S.info.banned.filter(w=>w&&p.text.includes(w));if(hits.length)return'含禁用詞：'+hits.join('、');
  if(p.review&&p.review.level==='red')return'Athena 判定違規';if(new Blob([p.text]).size>8000)return'內容太長（請少於約 2,500 字）';return''}
function fbQueueItems(){const from=addDays(today(),-2);return S.info.posts.filter(p=>p.status==='已審核'&&p.date>=from&&!fbBlock(p)).map(p=>({id:p.id,date:p.date,time:fbTime(p),text:p.text,imgs:fbImgs(p),link:p.kind==='轉發'&&/^https:\/\//.test(p.shareUrl||'')?p.shareUrl:''}))}
let fbT=null;
function fbAutoKick(){if(!fbAutoOn()||!(can('info')||ROLE==='boss'))return;clearTimeout(fbT);fbT=setTimeout(()=>fbQueueSync(true),1500)}
async function fbQueueSync(quiet){if(!fbAutoOn())return;try{const j=await fbCall('queue',{items:fbQueueItems()});FBS.msg='';if(!quiet)toast('已排入自動發文：'+(j.queued||[]).length+' 則');fbApply(j)}catch(e){FBS.msg=e.message;if(!quiet)toast('自動發文排程失敗：'+e.message,5000)}}

/* --- 拉回發文結果 --- */
async function fbPull(force){if(!fbAutoOn()||!(ROLE==='boss'||can('info'))||FBS.busy)return;if(!force&&Date.now()-FBS.pulled<5*60e3)return;
  FBS.busy=true;try{const j=await fbCall('status');FBS.pulled=Date.now();FBS.msg='';fbApply(j)}catch(e){FBS.msg=e.message}finally{FBS.busy=false}}
function fbApply(j){if(j.sv||j.page!==undefined)FBS.sv=j.sv||1;FBS.done=j.done||{};FBS.err=j.err||{};FBS.queued=j.queued||[];FBS.last=j.last||'';
  let n=0;for(const[id,d]of Object.entries(FBS.done)){const p=S.info.posts.find(x=>x.id===id);if(p&&p.status!=='已發文'){p.status='已發文';if(d.link&&/^https:\/\//.test(d.link))p.link=d.link;n++}}
  if(n&&(can('info')||ROLE==='boss')){log('自動發文完成 '+n+' 則');save()}
  if(R==='info'||R==='home'||n)render()}
function fbState(p){if(!fbAutoOn())return'';if(FBS.done[p.id])return'<span class="tag ok">自動已發</span>';
  if(FBS.err[p.id])return`<span class="tag bad" title="${esc(FBS.err[p.id])}">自動發文失敗</span>`;
  if(p.status==='已審核'){const b=fbBlock(p);if(b)return`<span class="tag bad">不會自動發：${esc(b)}</span>`;if(FBS.queued.includes(p.id))return`<span class="tag">${esc(fbTime(p))} 自動發</span>`;return'<span class="tag w">待排入</span>'}return''}
async function fbNow(id){const p=S.info.posts.find(x=>x.id===id);if(!p)return;if(p.status!=='已審核'){toast('要先通過審核才能發文');return}const b=fbBlock(p);if(b){toast(b);return}
  confirmBox('現在就把這則貼文發到 Facebook 粉專？發出後就是公開的。',async()=>{try{toast('發文中…',8000);await fbCall('queue',{items:fbQueueItems()});const j=await fbCall('publish',{id});fbApply(j);toast(FBS.done[id]?'已發到粉專':'發文失敗：'+(FBS.err[id]||'未知原因'),5000)}catch(e){toast('發文失敗：'+e.message,5000)}})}

/* --- 首頁提醒 --- */
function fbNote(){if(aiOn()&&(ROLE==='boss'||can('info')))setTimeout(alexAuto,3000);if(!fbAutoOn()||!(ROLE==='boss'||can('info')))return'';fbPull();
  const bad=S.info.posts.filter(p=>FBS.err[p.id]&&p.status!=='已發文');
  if(!bad.length&&!FBS.msg)return'';
  return`<div class="note warn" style="cursor:pointer" onclick="TAB.info='posts';go('info')">FB 自動發文：${bad.length?`${bad.length} 則沒發出去（${esc(bad.map(p=>fmtD(p.date)).join('、'))}）`:''}${FBS.msg?`連線問題：${esc(FBS.msg)}`:''}，點這裡看看。</div>`}

/* --- 發文頁上方的狀態列 --- */
function fbBar(ed){const boss=ROLE==='boss';
  if(!fbOn())return boss?`<div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="grow"><b>還沒啟用粉專小幫手。</b>設定後 Alex 會幫忙寫稿和做圖卡、Athena 會先做法規初審，也可以設定到時間自動發到粉專。</span><button class="btn gold sm" onclick="fbAutoSetup()">設定粉專小幫手</button></div>`
    :`<div class="note">粉專小幫手（Alex 寫稿、Athena 初審、自動發文）要由單位主管先完成設定。</div>`;
  if(fbAutoOn())fbPull();if(aiOn())setTimeout(alexAuto,3000);const a=fbA();
  const upd=boss&&FBS.sv&&FBS.sv<FB_SV?`<div class="note warn" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="grow"><b>粉專小幫手程式有新版本</b>（新增：每 3 小時自動收集時事新聞、每天挑發文靈感）。請更新一次，大約 3 分鐘。</span><button class="btn gold sm" onclick="fbUpdate()">怎麼更新</button></div>`:'';
  const parts=[a.ai?'✅ Alex／Athena AI 已啟用':'⚪ AI 還沒設定金鑰',a.page?`✅ 自動發文已開啟（${esc(a.page)}）`:'⚪ FB 自動發文還沒連接'];
  return upd+`<div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="grow">${parts.join('　')}${a.page?`<br><span class="mute">只有「已審核」的貼文會在發文日的時間自動發出（15 分鐘內）。${FBS.queued.length?`目前排了 ${FBS.queued.length} 則。`:''}</span>`:''}${FBS.msg?`<br><span class="warn-t">連線問題：${esc(FBS.msg)}</span>`:''}</span>${a.page&&ed?`<button class="btn sm" onclick="fbQueueSync()">重新排入</button>`:''}${boss?`<button class="btn sm" onclick="fbAutoSetup()">設定</button>`:''}</div>`}

/* --- Apps Script 程式碼 --- */
function fbScript(key,admin){return`/* 花蓮營運平台「粉專小幫手」
   在你自己的 Google 帳號執行。Claude 金鑰、FB 粉專權杖都只存在這個專案的「指令碼屬性」，
   不會出現在網站或資料庫。這段程式不用修改，貼上、儲存、部署就好。 */
const KEY=${JSON.stringify(key)};
const ADMIN=${JSON.stringify(admin)};
const VER='${FB_VER}';
const SV=${FB_SV};
const MODEL='claude-opus-5-5';
const TZ='Asia/Taipei';
const P=PropertiesService.getScriptProperties();
function out_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function now_(){return Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd HH:mm')}
/* ---------- Facebook ---------- */
function api_(path,params,post){const u='https://graph.facebook.com/'+VER+'/'+path;let r;
  if(post)r=UrlFetchApp.fetch(u,{method:'post',payload:params,muteHttpExceptions:true});
  else r=UrlFetchApp.fetch(u+'?'+Object.keys(params).map(k=>k+'='+encodeURIComponent(params[k])).join('&'),{muteHttpExceptions:true});
  const j=JSON.parse(r.getContentText()||'{}');if(j.error)throw new Error('Facebook：'+(j.error.message||'錯誤'));return j}
function page_(){const id=P.getProperty('PAGE_ID'),tk=P.getProperty('PAGE_TOKEN');if(!id||!tk)throw new Error('還沒連接 Facebook 粉專');return{id:id,tk:tk,name:P.getProperty('PAGE_NAME')||''}}
function setFb_(tok,name){let pg=null;
  try{const L=(api_('me/accounts',{access_token:tok,fields:'id,name,access_token',limit:100}).data)||[];
    if(L.length){pg=name?L.filter(x=>x.name===name)[0]:L[0];if(!pg)throw new Error('找不到粉專「'+name+'」，你管理的粉專有：'+L.map(x=>x.name).join('、'))}}
  catch(e){if(/找不到粉專/.test(e.message))throw e}
  if(!pg){const me=api_('me',{access_token:tok,fields:'id,name'});pg={id:me.id,name:me.name,access_token:tok}}
  P.setProperties({PAGE_ID:pg.id,PAGE_TOKEN:pg.access_token,PAGE_NAME:pg.name});trig_();return pg.name}
function trig_(){if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='run'))ScriptApp.newTrigger('run').timeBased().everyMinutes(15).create()}
function all_(){const a=P.getProperties();const r={q:{},d:{},e:{}};Object.keys(a).forEach(k=>{const m=k.match(/^([qde])_(.+)$/);if(m)try{r[m[1]][m[2]]=JSON.parse(a[k])}catch(x){}});return r}
function status_(){const a=all_();const err={};Object.keys(a.e).forEach(id=>err[id]=a.e[id].msg);
  return{ok:true,sv:SV,page:P.getProperty('PAGE_NAME')||'',ai:!!P.getProperty('CLAUDE_KEY'),done:a.d,err:err,queued:Object.keys(a.q),last:P.getProperty('LAST')||''}}
function blob_(id){return DriveApp.getFileById(id).getBlob()}
function publish_(it){const pg=page_();let id;const ids=it.imgs||[];
  if(ids.length===1){const j=api_(pg.id+'/photos',{source:blob_(ids[0]),caption:it.text,access_token:pg.tk},true);id=j.post_id||j.id}
  else if(ids.length>1){const p={message:it.text,access_token:pg.tk};ids.forEach((f,i)=>{const m=api_(pg.id+'/photos',{source:blob_(f),published:'false',access_token:pg.tk},true);p['attached_media['+i+']']=JSON.stringify({media_fbid:m.id})});id=api_(pg.id+'/feed',p,true).id}
  else{const p={message:it.text,access_token:pg.tk};if(it.link)p.link=it.link;id=api_(pg.id+'/feed',p,true).id}
  let link='';try{link=api_(id,{fields:'permalink_url',access_token:pg.tk}).permalink_url||''}catch(e){}
  if(!/^https:/.test(link))link='https://www.facebook.com/'+id;
  P.setProperty('d_'+it.id,JSON.stringify({post:id,link:link,at:now_()}));P.deleteProperty('q_'+it.id);P.deleteProperty('e_'+it.id)}
function try_(it){try{publish_(it)}catch(err){const o=JSON.parse(P.getProperty('e_'+it.id)||'{"n":0}');o.n++;o.msg=String(err.message||err);o.sig=JSON.stringify(it);P.setProperty('e_'+it.id,JSON.stringify(o));if(o.n>=3)P.deleteProperty('q_'+it.id)}}
// Google 每 15 分鐘自動執行一次
function run(){const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;try{const a=all_();const n=now_();const old=Utilities.formatDate(new Date(Date.now()-2*864e5),TZ,'yyyy-MM-dd');
  Object.keys(a.q).forEach(id=>{const it=a.q[id];if(a.d[id]){P.deleteProperty('q_'+id);return}
    if(it.date<old){P.setProperty('e_'+id,JSON.stringify({n:3,msg:'已過發文日兩天以上，沒有自動發出',sig:JSON.stringify(it)}));P.deleteProperty('q_'+id);return}
    if(it.date+' '+it.time<=n)try_(it)});P.setProperty('LAST',n)}finally{lock.releaseLock()}}
function queue_(items){const a=all_();Object.keys(a.q).forEach(id=>P.deleteProperty('q_'+id));
  (items||[]).forEach(it=>{if(a.d[it.id])return;const o={id:String(it.id),date:String(it.date),time:String(it.time||'09:00'),text:String(it.text||''),imgs:(it.imgs||[]).map(String).slice(0,10),link:/^https:\\/\\//.test(it.link||'')?String(it.link):''};
    if(!o.text.trim())return;const er=a.e[o.id];if(er){if(er.sig===JSON.stringify(o)&&er.n>=3)return;if(er.sig!==JSON.stringify(o))P.deleteProperty('e_'+o.id)}
    P.setProperty('q_'+o.id,JSON.stringify(o))});
  if(P.getProperty('PAGE_ID'))trig_();return status_()}
/* ---------- 圖片（存在你的雲端硬碟） ---------- */
function folder_(){const id=P.getProperty('FOLDER');if(id)try{return DriveApp.getFolderById(id)}catch(e){}
  const f=DriveApp.createFolder('花蓮營運平台－粉專圖片');P.setProperty('FOLDER',f.getId());return f}
/* ---------- Claude（Alex 寫稿、Athena 審稿） ---------- */
function claude_(b){const key=P.getProperty('CLAUDE_KEY');if(!key)throw new Error('還沒設定 Claude 金鑰');
  const msgs=JSON.parse(JSON.stringify(b.messages||[]));
  if(b.driveImgs&&b.driveImgs.length&&msgs.length){const c=msgs[0].content;const imgs=b.driveImgs.slice(0,6).map(id=>{const bl=blob_(String(id));return{type:'image',source:{type:'base64',media_type:bl.getContentType()||'image/jpeg',data:Utilities.base64Encode(bl.getBytes())}}});msgs[0].content=imgs.concat(typeof c==='string'?[{type:'text',text:c}]:c)}
  const body={model:MODEL,max_tokens:Math.min(+b.max_tokens||3000,6000),system:String(b.system||''),messages:msgs,output_config:{effort:'low'},fallbacks:'default'};
  if(b.format)body.output_config.format={type:'json_schema',schema:b.format};
  if(b.web)body.tools=[{type:'web_search_20260318',name:'web_search',max_uses:3}];
  let j;for(let i=0;i<5;i++){
    const hd={'x-api-key':key,'anthropic-version':'2026-10-21'};if(body.fallbacks)hd['anthropic-beta']='server-side-fallback-2026-07-01';
    const r=UrlFetchApp.fetch('https://api.anthropic.com/v1/messages',{method:'post',contentType:'application/json',headers:hd,payload:JSON.stringify(body),muteHttpExceptions:true});
    j=JSON.parse(r.getContentText()||'{}');
    if(j.error){if(body.fallbacks&&/fallback/i.test(j.error.message||'')){delete body.fallbacks;continue}throw new Error('Claude：'+(j.error.message||j.error.type))}
    if(j.stop_reason==='pause_turn'){body.messages=body.messages.concat([{role:'assistant',content:j.content}]);continue}
    break}
  if(j.stop_reason==='refusal')throw new Error('AI 不處理這則內容，請改寫後再試');
  return{ok:true,text:(j.content||[]).filter(c=>c.type==='text').map(c=>c.text).join(''),stop:j.stop_reason}}
/* ---------- 時事新聞（Google 每 3 小時自動收集，每天早上 Alex 挑出發文靈感） ---------- */
const NEWS_KW=['保險 理賠','保險','長照','健保','金管會 保險','遺產稅 OR 贈與稅','花蓮','颱風 OR 地震 OR 豪雨','車禍 OR 交通事故','癌症 OR 失智','退休 OR 年金','詐騙 保險'];
function newsTrig_(){if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='newsRun'))ScriptApp.newTrigger('newsRun').timeBased().everyHours(3).create()}
function newsFile_(){const id=P.getProperty('NEWS_FILE');if(id)try{return DriveApp.getFileById(id)}catch(e){}
  const f=folder_().createFile('時事新聞.json','{"items":[],"ideas":[]}','application/json');P.setProperty('NEWS_FILE',f.getId());return f}
function newsGet_(){try{return JSON.parse(newsFile_().getBlob().getDataAsString())}catch(e){return{items:[],ideas:[]}}}
function newsRun(){const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return;try{const db=newsGet_();db.items=db.items||[];const seen={};db.items.forEach(x=>seen[x.t]=1);
  NEWS_KW.forEach(kw=>{try{const r=UrlFetchApp.fetch('https://news.google.com/rss/search?q='+encodeURIComponent(kw+' when:1d')+'&hl=zh-TW&gl=TW&ceid=TW:zh-Hant',{muteHttpExceptions:true});if(r.getResponseCode()!==200)return;
    const ch=XmlService.parse(r.getContentText()).getRootElement().getChild('channel');
    ch.getChildren('item').slice(0,8).forEach(it=>{const src=it.getChildText('source')||'';let t=it.getChildText('title')||'';if(src&&t.slice(-src.length-3)===' - '+src)t=t.slice(0,-src.length-3);if(!t||seen[t])return;seen[t]=1;
      const at=new Date(it.getChildText('pubDate')||Date.now()).getTime();db.items.push({t:t,src:src,link:it.getChildText('link')||'',at:isNaN(at)?Date.now():at,kw:kw})})}catch(e){}});
  db.items=db.items.filter(x=>x.at>Date.now()-7*864e5).sort((a,b)=>b.at-a.at).slice(0,300);
  const day=Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd'),h=+Utilities.formatDate(new Date(),TZ,'H');
  if(P.getProperty('CLAUDE_KEY')&&db.ideaDay!==day&&(h>=6||!(db.ideas||[]).length)){try{ideas_(db,day);db.ideaDay=day;db.ideaErr=''}catch(e){db.ideaErr=String(e.message||e)}}
  db.at=now_();newsFile_().setContent(JSON.stringify(db))}finally{lock.releaseLock()}}
function ideas_(db,day){const L=db.items.filter(x=>x.at>Date.now()-36*3600e3).slice(0,80);if(!L.length)return;
  const r=claude_({system:'你是公勝保險經紀人公司花蓮業務中心的粉專小編 Alex。從新聞標題挑出適合寫成保險、稅務、傳承、法律知識貼文的時事，當作發文靈感。避開政治爭議、刑案和悲劇細節、特定保險公司的商品。',
    messages:[{role:'user',content:'以下是最近 36 小時的台灣新聞標題（編號. 標題｜來源）：\\n'+L.map((x,i)=>(i+1)+'. '+x.t+'｜'+x.src).join('\\n')+'\\n\\n挑 3～6 則最適合在地民眾的，給每則一個貼文主題和切入角度。'}],max_tokens:2000,
    format:{type:'object',properties:{ideas:{type:'array',items:{type:'object',properties:{n:{type:'integer'},title:{type:'string'},angle:{type:'string'},kind:{type:'string',enum:['小知識','專業']}},required:['n','title','angle','kind'],additionalProperties:false}}},required:['ideas'],additionalProperties:false}});
  const o=JSON.parse(r.text);const old=Utilities.formatDate(new Date(Date.now()-10*864e5),TZ,'yyyy-MM-dd');
  const nw=(o.ideas||[]).map(i=>{const x=L[(+i.n||0)-1];return x?{id:Utilities.getUuid().slice(0,8),day:day,title:String(i.title).slice(0,30),angle:String(i.angle).slice(0,80),kind:i.kind,news:x.t,src:x.src,link:x.link}:null}).filter(Boolean);
  db.ideas=nw.concat((db.ideas||[]).filter(i=>i.day>=old)).slice(0,40)}
function news_(force){newsTrig_();let db=newsGet_();if(force||!db.at){newsRun();db=newsGet_()}return{ok:true,items:(db.items||[]).slice(0,60),ideas:db.ideas||[],at:db.at||'',err:db.ideaErr||''}}
/* ---------- 網頁入口 ---------- */
function doGet(e){try{const p=e.parameter;if(p.key!==KEY&&p.key!==ADMIN)return out_({ok:false,error:'key'});
  if(p.action==='ping'||p.action==='status')return out_(status_());
  return out_({ok:false,error:'unknown action'})}catch(err){return out_({ok:false,error:String(err.message||err)})}}
function doPost(e){let lock=null;try{const b=JSON.parse(e.postData.contents);const adm=b.key===ADMIN;if(b.key!==KEY&&!adm)return out_({ok:false,error:'key'});
  if(b.action==='claude')return out_(claude_(b));
  if(b.action==='news')return out_(news_(!!b.force));
  if(b.action==='upload'){const f=folder_().createFile(Utilities.newBlob(Utilities.base64Decode(b.b64),b.mime||'image/jpeg',b.name||'image.jpg'));return out_({ok:true,id:f.getId()})}
  if(b.action==='img'){const bl=blob_(String(b.id));return out_({ok:true,mime:bl.getContentType(),b64:Utilities.base64Encode(bl.getBytes())})}
  lock=LockService.getScriptLock();lock.waitLock(30000);
  if(b.action==='queue')return out_(queue_(b.items));
  if(b.action==='publish'){const er=JSON.parse(P.getProperty('e_'+b.id)||'{}');const it=JSON.parse(P.getProperty('q_'+b.id)||er.sig||'null');
    if(!it){if(P.getProperty('d_'+b.id))return out_(status_());return out_({ok:false,error:'這則貼文不在待發清單（要先通過審核）'})}
    P.deleteProperty('e_'+b.id);try_(it);return out_(status_())}
  if(!adm)return out_({ok:false,error:'這個動作要由單位主管操作'});
  if(b.action==='setClaude'){const old=P.getProperty('CLAUDE_KEY');P.setProperty('CLAUDE_KEY',String(b.claudeKey||'').trim());
    try{claude_({messages:[{role:'user',content:'請只回覆：OK'}],max_tokens:300})}catch(err){if(old)P.setProperty('CLAUDE_KEY',old);else P.deleteProperty('CLAUDE_KEY');throw err}newsTrig_();return out_(status_())}
  if(b.action==='setFb'){setFb_(String(b.token||'').trim(),String(b.pageName||'').trim());return out_(status_())}
  if(b.action==='clearFb'){['PAGE_ID','PAGE_TOKEN','PAGE_NAME'].forEach(k=>P.deleteProperty(k));ScriptApp.getProjectTriggers().forEach(t=>{if(t.getHandlerFunction()==='run')ScriptApp.deleteTrigger(t)});return out_(status_())}
  if(b.action==='clearClaude'){P.deleteProperty('CLAUDE_KEY');return out_(status_())}
  return out_({ok:false,error:'unknown action'})}
  catch(err){return out_({ok:false,error:String(err.message||err)})}finally{if(lock)lock.releaseLock()}}
`}

/* --- 設定視窗（單位主管） --- */
function fbUpdate(){if(ROLE!=='boss')return;const a=fbA(),adm=fbAdm();if(!adm.key){toast('這台裝置沒有管理金鑰，請用當初設定小幫手的電腦更新');return}
  modal(`<h2>更新粉專小幫手程式</h2><p class="mute" style="margin-top:0">網址不會變，金鑰和 FB 設定都會保留。</p><ol class="steps">
  <li>按「複製新程式碼」。</li>
  <li>打開 <a href="https://script.google.com/home" target="_blank" rel="noopener">script.google.com</a>，點進「粉專小幫手」專案。</li>
  <li>把程式碼全部選取刪掉（Ctrl+A，再按 Delete），貼上新的，按💾儲存。</li>
  <li>右上角「部署」→「管理部署作業」→ 按右邊的✏️鉛筆 →「版本」選<b>「新版本」</b>→ 按「部署」。如果要求授權，跟第一次一樣按允許。</li>
  <li>回到這裡按「檢查」。</li></ol>
  <div class="acts"><button class="btn" data-x="c">關閉</button><button class="btn gold" id="fuCopy">複製新程式碼</button><button class="btn p" id="fuChk">檢查</button></div>`,m=>{
    m.querySelector('[data-x=c]').onclick=closeModal;m.querySelector('#fuCopy').onclick=()=>copy(fbScript(a.key,adm.key));
    m.querySelector('#fuChk').onclick=async e=>{const btn=e.target;btn.disabled=true;try{const j=await fbCall('status');fbApply(j);if((j.sv||1)>=FB_SV){toast('更新好了！Alex 會開始收集新聞');closeModal();AL.news=null;AL.newsErr='';render()}else toast('還是舊版本：請確認第 4 步有選「新版本」再部署',5000)}catch(err){toast(err.message,6000)}finally{btn.disabled=false}}})}
function fbRk(){return Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,'0')).join('')}
function fbAutoSetup(){if(ROLE!=='boss'){toast('請單位主管設定');return}
  const a=fbA();const adm=fbAdm();const conn=fbOn()&&!!adm.key;
  const key=a.key||fbRk();const admin=adm.key||fbRk();
  const priv=location.origin+location.pathname.replace(/[^/]*$/,'')+'privacy.html';
  const st=(ok,t)=>`<span class="tag ${ok?'ok':''}">${ok?'已完成':'未完成'}</span> ${t}`;
  modal(`<h2>粉專小幫手設定</h2>
  <p class="mute" style="margin-top:0">分三步，建議用電腦。做完第二步 Alex 就能寫稿；第三步可以之後再做。</p>
  <details class="duty"${conn?'':' open'}><summary>${st(conn,'<b>第一步：連接你的 Google（約 5 分鐘）</b>')}</summary><ol class="steps">
  <li>按「複製程式碼」。</li>
  <li>打開 <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com 新專案</a>，把原本的字全部刪掉，貼上，按💾儲存。專案名稱可以改成「粉專小幫手」。</li>
  <li>右上角「部署」→「新增部署作業」→ 齒輪選「網頁應用程式」。「執行身分」選<b>我</b>，「誰可以存取」選<b>所有人</b>，按「部署」。</li>
  <li>跳出授權時按「授權存取」→ 選你的帳號；看到「Google 尚未驗證這個應用程式」就按「進階」→「前往（不安全）」→「允許」。這是你自己的程式，所以 Google 會這樣提醒。</li>
  <li>複製「網頁應用程式網址」，貼到下面，按「連接」。</li></ol>
  <div class="bar"><button class="btn gold" id="fbCopy">複製程式碼</button></div>
  <label class="f"><span>網頁應用程式網址</span><input id="fbUrl" value="${esc(a.url)}" placeholder="https://script.google.com/macros/s/…/exec"></label>
  <div class="bar"><button class="btn p" id="fbConn">連接</button></div></details>
  <details class="duty"${conn&&!a.ai?' open':''}><summary>${st(a.ai,'<b>第二步：讓 Alex、Athena 會寫會審（約 10 分鐘）</b>')}</summary><ol class="steps">
  <li>打開 <a href="https://platform.claude.com/" target="_blank" rel="noopener">Claude Console（platform.claude.com）</a>，用你的 Email 註冊登入。這和你平常用的 Claude 是分開的帳號。</li>
  <li>左邊「Billing」（帳單）先儲值 US$5～10，大約可以用好幾個月。建議同時設定每月上限。</li>
  <li>左邊「API Keys」→「Create Key」，名稱打「花蓮粉專」，複製 sk-ant- 開頭的那串金鑰。</li>
  <li>貼到下面，按「儲存到 Google」。金鑰只會存在你的 Google，不會存在這個網站。</li></ol>
  <label class="f"><span>Claude API 金鑰</span><input id="fbCk" type="password" autocomplete="off" placeholder="${a.ai?'已設定（要換才需要重貼）':'sk-ant-…'}"></label>
  <div class="bar"><button class="btn p" id="fbCkSave">儲存到 Google</button>${a.ai?'<button class="btn danger-t" id="fbCkDel">移除金鑰</button>':''}</div>
  <p class="mute" style="font-size:12.5px">費用估算：每篇貼文（寫稿＋審稿）大約台幣 1～3 元，一個月約 15 篇，大約台幣幾十元。</p></details>
  <details class="duty"><summary>${st(!!a.page,'<b>第三步：FB 自動發文（約 20 分鐘，可以之後再做）</b>')}</summary>
  <p class="mute">用<b>你自己的 Facebook 帳號</b>（粉專管理員）操作。</p><ol class="steps">
  <li>打開 <a href="https://developers.facebook.com/apps" target="_blank" rel="noopener">Meta for Developers</a> 登入。第一次會請你註冊成開發者，照畫面驗證手機即可。</li>
  <li>按「建立應用程式」，名稱填「花蓮業務中心發文」。「使用案例」選<b>「管理粉絲專頁上的所有內容」</b>（Manage everything on your Page），企業資產組合選「我還不想連結」，一路下一步建立。</li>
  <li>左邊「應用程式設定」→「基本資料」：「隱私政策網址」貼 <code>${esc(priv)}</code>，類別選「商業和網頁」，儲存。</li>
  <li>左邊「使用案例」→「管理粉絲專頁上的所有內容」→「自訂」，確認 <b>pages_manage_posts</b>、<b>pages_read_engagement</b>、<b>pages_show_list</b> 都已新增。</li>
  <li>最上方「應用程式模式」切到<b>「上線」</b>（沒切的話，貼文只有你自己看得到）。</li>
  <li>打開 <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener">圖形 API 測試工具</a>：右邊選這個應用程式、「使用者權杖」，權限加入上面三項，按「Generate Access Token」，勾選你的粉專並允許。</li>
  <li>複製權杖，打開 <a href="https://developers.facebook.com/tools/debug/accesstoken/" target="_blank" rel="noopener">存取權杖偵錯工具</a>，貼上按「偵錯」，再按最下面的<b>「延長存取權杖」</b>，複製新的長權杖，貼到下面。</li></ol>
  <label class="f"><span>粉專名稱（只管理一個粉專可以留空）</span><input id="fbPage" value="${esc(a.page||'')}"></label>
  <label class="f"><span>FB 長期權杖</span><input id="fbTok" type="password" autocomplete="off" placeholder="${a.page?'已連接（要換才需要重貼）':'EAA…'}"></label>
  <div class="bar"><button class="btn p" id="fbTokSave">連接粉專</button>${a.page?'<button class="btn danger-t" id="fbOff">關閉自動發文</button>':''}</div></details>
  <p class="mute" style="font-size:12.5px">安全說明：Claude 金鑰和 FB 權杖都只存在你的 Google Apps Script 裡。只有通過 Athena 初審（或你核准）的貼文才會自動發出。</p>
  <div class="acts"><span class="sp"></span><button class="btn" data-x="c">關閉</button></div>`,m=>{
    m.querySelector('[data-x=c]').onclick=()=>{closeModal();render()};
    m.querySelector('#fbCopy').onclick=()=>copy(fbScript(key,admin));
    const busy=async(btn,fn)=>{btn.disabled=true;const t=btn.textContent;btn.textContent='處理中…';try{await fn()}catch(e){toast(e.message,6000)}finally{btn.disabled=false;btn.textContent=t}};
    const refresh=j=>{Object.assign(fbA(),{page:j.page||'',ai:!!j.ai});save();closeModal();fbAutoSetup()};
    m.querySelector('#fbConn').onclick=e=>busy(e.target,async()=>{const url=$('#fbUrl').value.trim();
      if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)){toast('網址要像 https://script.google.com/macros/s/…/exec');return}
      const old={...fbA()};const oldAdm=fbAdm();Object.assign(fbA(),{url,key});await Prefs.put('_fb_admin',{key:admin});
      try{const j=await fbCall('ping',null,null,true);log('連接粉專小幫手');toast('已連接你的 Google',3000);refresh(j)}
      catch(err){Object.assign(fbA(),old);await Prefs.put('_fb_admin',oldAdm);throw err}});
    m.querySelector('#fbCkSave').onclick=e=>busy(e.target,async()=>{const k=$('#fbCk').value.trim();if(!/^sk-ant-/.test(k)){toast('金鑰要是 sk-ant- 開頭');return}if(!conn){toast('請先完成第一步');return}
      toast('測試金鑰中…',8000);const j=await fbCall('setClaude',{claudeKey:k},null,true);log('設定 AI 金鑰');toast('金鑰可以用了，Alex 和 Athena 上工！',4000);refresh(j)});
    const ckd=m.querySelector('#fbCkDel');if(ckd)ckd.onclick=e=>busy(e.target,async()=>{const j=await fbCall('clearClaude',{},null,true);refresh(j)});
    m.querySelector('#fbTokSave').onclick=e=>busy(e.target,async()=>{const t=$('#fbTok').value.trim();if(t.length<30){toast('請貼上完整的長權杖');return}if(!conn){toast('請先完成第一步');return}
      const j=await fbCall('setFb',{token:t,pageName:$('#fbPage').value.trim()},null,true);log('連接 FB 粉專 '+j.page);toast('已連上粉專「'+j.page+'」',4000);refresh(j);fbQueueSync(true)});
    const off=m.querySelector('#fbOff');if(off)off.onclick=e=>busy(e.target,async()=>{await fbCall('queue',{items:[]});const j=await fbCall('clearFb',{},null,true);FBS.queued=[];toast('已關閉自動發文');refresh(j)});
  })}
