/* ========== FB 粉專全自動發文 ==========
   透過資訊組（或主管）自己帳號部署的 Google Apps Script：
   ・平台把「已審核」的貼文排入 Google 的待發清單
   ・Google 每 15 分鐘檢查一次，到了發文日＋時間就用 Meta Graph API 發到粉專（可附圖片）
   ・發完把貼文連結存起來，平台打開時自動標記「已發文」並回填連結
   粉專權杖只存在 Google Apps Script 裡，永遠不會出現在網站或資料庫。 */
"use strict";
const FB_VER='v25.0';
function fbA(){S.info.fbAuto=Object.assign({url:'',key:'',page:''},S.info.fbAuto||{});return S.info.fbAuto}
function fbAutoOn(){const a=fbA();return!!(a.url&&a.key)}
const FBS={done:{},err:{},queued:[],last:'',pulled:0,busy:false,msg:''};

async function fbCall(action,body,q){const a=fbA();if(!fbAutoOn())throw new Error('尚未設定自動發文');
  let r;
  if(body)r=await fetch(a.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...body,action,key:a.key})});
  else r=await fetch(a.url+(a.url.includes('?')?'&':'?')+new URLSearchParams({action,key:a.key,...(q||{})}));
  if(!r.ok)throw new Error('Google 連線失敗（'+r.status+'）');
  let j;try{j=await r.json()}catch(e){throw new Error('Google 回覆格式不正確，請確認部署時「誰可以存取」選了「所有人」')}
  if(!j.ok)throw new Error(j.error==='key'?'金鑰不符，請重新複製程式碼並部署':j.error||'Google 回覆錯誤');
  return j}

/* --- 哪些貼文要排入 --- */
function fbTime(p){return/^\d{2}:\d{2}$/.test(p.time||'')?p.time:'09:00'}
function fbImg(p){return/^https:\/\/\S+$/.test(p.img||'')?p.img:''}
function fbBlock(p){if(!p.text||!p.text.trim())return'沒有貼文內容';const hits=S.info.banned.filter(w=>w&&p.text.includes(w));if(hits.length)return'含禁用詞：'+hits.join('、');if(new Blob([p.text]).size>8000)return'內容太長（請少於約 2,500 字）';return''}
function fbQueueItems(){const from=addDays(today(),-2);return S.info.posts.filter(p=>p.status==='已審核'&&p.date>=from&&!fbBlock(p)).map(p=>({id:p.id,date:p.date,time:fbTime(p),text:p.text,img:fbImg(p)}))}
let fbT=null;
function fbAutoKick(){if(!fbAutoOn()||!can('info'))return;clearTimeout(fbT);fbT=setTimeout(fbQueueSync,1500)}
async function fbQueueSync(quiet){if(!fbAutoOn())return;try{const j=await fbCall('queue',{items:fbQueueItems()});FBS.queued=j.queued||[];FBS.msg='';if(!quiet)toast('已排入自動發文：'+FBS.queued.length+' 則');fbApply(j)}catch(e){FBS.msg=e.message;if(!quiet)toast('自動發文排程失敗：'+e.message,5000)}}

/* --- 拉回發文結果 --- */
async function fbPull(force){if(!fbAutoOn()||!(ROLE==='boss'||can('info'))||FBS.busy)return;if(!force&&Date.now()-FBS.pulled<5*60e3)return;
  FBS.busy=true;try{const j=await fbCall('status');FBS.pulled=Date.now();FBS.msg='';fbApply(j)}catch(e){FBS.msg=e.message}finally{FBS.busy=false}}
function fbApply(j){FBS.done=j.done||{};FBS.err=j.err||{};FBS.queued=j.queued||FBS.queued;FBS.last=j.last||'';if(j.page&&fbA().page!==j.page&&can('info'))fbA().page=j.page;
  let n=0;for(const[id,d]of Object.entries(FBS.done)){const p=S.info.posts.find(x=>x.id===id);if(p&&p.status!=='已發文'){p.status='已發文';if(d.link&&/^https:\/\//.test(d.link))p.link=d.link;n++}}
  if(n&&can('info')){log('自動發文完成 '+n+' 則');save()}
  if(R==='info'||R==='home'||n)render()}
function fbState(p){if(!fbAutoOn())return'';if(FBS.done[p.id])return'<span class="tag ok">自動已發</span>';
  if(FBS.err[p.id])return`<span class="tag bad" title="${esc(FBS.err[p.id])}">自動發文失敗</span>`;
  if(p.status==='已審核'){const b=fbBlock(p);if(b)return`<span class="tag bad">不會自動發：${esc(b)}</span>`;if(FBS.queued.includes(p.id))return`<span class="tag">${esc(fbTime(p))} 自動發${fbImg(p)?'・附圖':''}</span>`;return`<span class="tag w">待排入</span>`}return''}
async function fbNow(id){const p=S.info.posts.find(x=>x.id===id);if(!p)return;if(p.status!=='已審核'){toast('要先把狀態改成「已審核」才能發文');return}const b=fbBlock(p);if(b){toast(b);return}
  confirmBox('現在就把這則貼文發到 Facebook 粉專？發出後就是公開的。',async()=>{try{toast('發文中…');await fbCall('queue',{items:fbQueueItems()});const j=await fbCall('publish',{id});fbApply(j);toast(FBS.done[id]?'已發到粉專':'發文失敗：'+(FBS.err[id]||'未知原因'),5000)}catch(e){toast('發文失敗：'+e.message,5000)}})}

/* --- 首頁提醒：自動發文失敗 --- */
function fbNote(){if(!fbAutoOn()||!(ROLE==='boss'||can('info')))return'';fbPull();
  const bad=S.info.posts.filter(p=>FBS.err[p.id]&&p.status!=='已發文');
  if(!bad.length&&!FBS.msg)return'';
  return`<div class="note warn" style="cursor:pointer" onclick="TAB.info='posts';go('info')">FB 自動發文：${bad.length?`${bad.length} 則沒發出去（${esc(bad.map(p=>fmtD(p.date)).join('、'))}）`:''}${FBS.msg?`連線問題：${esc(FBS.msg)}`:''}，點這裡看看。</div>`}

/* --- 發文頁上方的狀態列 --- */
function fbBar(ed){if(!fbAutoOn())return ed?`<div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="grow"><b>想讓貼文自動發到粉專？</b>設定一次後，狀態改成「已審核」的貼文會在發文日自動發出，發完自動回填連結。</span><button class="btn gold sm" onclick="fbAutoSetup()">設定自動發文</button></div>`:'';
  fbPull();const a=fbA();
  return`<div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="grow">🤖 <b>自動發文已開啟</b>${a.page?`（粉專：${esc(a.page)}）`:''}。只有「已審核」的貼文會自動發出，時間到後 15 分鐘內發布。${FBS.queued.length?`目前排了 ${FBS.queued.length} 則。`:''}${FBS.msg?`<br><span class="warn-t">連線問題：${esc(FBS.msg)}</span>`:''}</span>${ed?`<button class="btn sm" onclick="fbQueueSync()">重新排入</button><button class="btn sm" onclick="fbAutoSetup()">設定</button>`:''}</div>`}

/* --- Apps Script 程式碼 --- */
function fbScript(key,page){return`/* 花蓮營運平台 → Facebook 粉專自動發文
   這段程式在你自己的 Google 帳號執行。粉專權杖只存在這裡（指令碼屬性），
   平台只會送來「已審核」的貼文，到了發文日＋時間才會發出。 */

// ① 把 Meta 拿到的「長期權杖」貼在下面兩個引號中間（只要第一次，換好後可以刪掉）
const FB_TOKEN='';

// ② 你的粉專名稱（管理多個粉專時用來挑選；只有一個可以留空）
const PAGE_NAME=${JSON.stringify(page||'')};

const KEY=${JSON.stringify(key)};
const VER='${FB_VER}';
const TZ='Asia/Taipei';
const P=PropertiesService.getScriptProperties();
function out_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function api_(path,params,post){const u='https://graph.facebook.com/'+VER+'/'+path;let r;
  if(post)r=UrlFetchApp.fetch(u,{method:'post',payload:params,muteHttpExceptions:true});
  else r=UrlFetchApp.fetch(u+'?'+Object.keys(params).map(k=>k+'='+encodeURIComponent(params[k])).join('&'),{muteHttpExceptions:true});
  const j=JSON.parse(r.getContentText()||'{}');if(j.error)throw new Error(j.error.message||'Facebook 錯誤');return j}
function page_(){const id=P.getProperty('PAGE_ID'),tk=P.getProperty('PAGE_TOKEN');if(id&&tk)return{id:id,tk:tk,name:P.getProperty('PAGE_NAME')||''};
  if(!FB_TOKEN)throw new Error('還沒把 FB 權杖貼到程式碼第 ① 項');let pg=null;
  try{const j=api_('me/accounts',{access_token:FB_TOKEN,fields:'id,name,access_token',limit:100});const L=j.data||[];
    if(L.length){pg=PAGE_NAME?L.filter(x=>x.name===PAGE_NAME)[0]:L[0];if(!pg)throw new Error('找不到粉專「'+PAGE_NAME+'」，你管理的粉專有：'+L.map(x=>x.name).join('、'))}}
  catch(e){if(/找不到粉專/.test(e.message))throw e}
  if(!pg){const me=api_('me',{access_token:FB_TOKEN,fields:'id,name'});pg={id:me.id,name:me.name,access_token:FB_TOKEN}}
  P.setProperties({PAGE_ID:pg.id,PAGE_TOKEN:pg.access_token,PAGE_NAME:pg.name});return{id:pg.id,tk:pg.access_token,name:pg.name}}
function trig_(){if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='run'))ScriptApp.newTrigger('run').timeBased().everyMinutes(15).create()}
function all_(){const a=P.getProperties();const r={q:{},d:{},e:{}};Object.keys(a).forEach(k=>{const m=k.match(/^([qde])_(.+)$/);if(m)try{r[m[1]][m[2]]=JSON.parse(a[k])}catch(x){}});return r}
function status_(){const a=all_();const err={};Object.keys(a.e).forEach(id=>err[id]=a.e[id].msg);
  return{ok:true,page:P.getProperty('PAGE_NAME')||'',done:a.d,err:err,queued:Object.keys(a.q),last:P.getProperty('LAST')||''}}
function now_(){return Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd HH:mm')}
function publish_(it){const pg=page_();let id;
  if(it.img){const j=api_(pg.id+'/photos',{url:it.img,caption:it.text,access_token:pg.tk},true);id=j.post_id||j.id}
  else{const j=api_(pg.id+'/feed',{message:it.text,access_token:pg.tk},true);id=j.id}
  let link='';try{link=api_(id,{fields:'permalink_url',access_token:pg.tk}).permalink_url||''}catch(e){}
  if(!/^https:/.test(link))link='https://www.facebook.com/'+id;
  P.setProperty('d_'+it.id,JSON.stringify({post:id,link:link,at:now_()}));P.deleteProperty('q_'+it.id);P.deleteProperty('e_'+it.id)}
function try_(it){try{publish_(it)}catch(err){const o=JSON.parse(P.getProperty('e_'+it.id)||'{"n":0}');o.n++;o.msg=String(err.message||err);o.sig=JSON.stringify(it);P.setProperty('e_'+it.id,JSON.stringify(o));if(o.n>=3)P.deleteProperty('q_'+it.id)}}
// Google 每 15 分鐘自動執行一次
function run(){const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;try{const a=all_();const n=now_();const old=Utilities.formatDate(new Date(Date.now()-2*864e5),TZ,'yyyy-MM-dd');
  Object.keys(a.q).forEach(id=>{const it=a.q[id];if(a.d[id]){P.deleteProperty('q_'+id);return}
    if(it.date<old){P.setProperty('e_'+id,JSON.stringify({n:3,msg:'已過發文日兩天以上，沒有自動發出',sig:JSON.stringify(it)}));P.deleteProperty('q_'+id);return}
    if(it.date+' '+it.time<=n)try_(it)});P.setProperty('LAST',n)}finally{lock.releaseLock()}}
function doGet(e){try{const p=e.parameter;if(p.key!==KEY)return out_({ok:false,error:'key'});
  if(p.action==='ping'){const pg=page_();trig_();return out_({ok:true,page:pg.name})}
  if(p.action==='status')return out_(status_());
  return out_({ok:false,error:'unknown action'})}catch(err){return out_({ok:false,error:String(err.message||err)})}}
function doPost(e){const lock=LockService.getScriptLock();lock.waitLock(30000);try{const b=JSON.parse(e.postData.contents);if(b.key!==KEY)return out_({ok:false,error:'key'});
  if(b.action==='queue'){const a=all_();Object.keys(a.q).forEach(id=>P.deleteProperty('q_'+id));
    (b.items||[]).forEach(it=>{if(a.d[it.id])return;const o={id:String(it.id),date:String(it.date),time:String(it.time||'09:00'),text:String(it.text||''),img:/^https:\\/\\//.test(it.img||'')?String(it.img):''};
      if(!o.text.trim())return;const er=a.e[o.id];if(er){if(er.sig===JSON.stringify(o)&&er.n>=3)return;if(er.sig!==JSON.stringify(o))P.deleteProperty('e_'+o.id)}P.setProperty('q_'+o.id,JSON.stringify(o))});
    trig_();return out_(status_())}
  if(b.action==='publish'){const er=JSON.parse(P.getProperty('e_'+b.id)||'{}');const it=JSON.parse(P.getProperty('q_'+b.id)||er.sig||'null');if(!it){if(P.getProperty('d_'+b.id))return out_(status_());return out_({ok:false,error:'這則貼文不在待發清單（要先設成「已審核」）'})}
    P.deleteProperty('e_'+b.id);try_(it);return out_(status_())}
  return out_({ok:false,error:'unknown action'})}catch(err){return out_({ok:false,error:String(err.message||err)})}finally{lock.releaseLock()}}
`}

/* --- 設定視窗 --- */
function fbAutoSetup(){if(!can('info')){toast('請資訊推動組或主管設定');return}
  const a=fbA();const key=a.key||Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,'0')).join('');
  const priv=location.origin+location.pathname.replace(/[^/]*$/,'')+'privacy.html';
  modal(`<h2>設定 FB 粉專自動發文</h2>
  <p class="mute" style="margin-top:0">只要做一次，大約 30 分鐘。請用<b>粉專管理員</b>的 Facebook 帳號，和要放程式的 Google 帳號操作，建議用電腦。</p>
  <details class="duty" open><summary><b>第一部分：在 Meta 建立應用程式（約 15 分鐘）</b></summary><ol class="steps">
  <li>打開 <a href="https://developers.facebook.com/apps" target="_blank" rel="noopener">Meta for Developers</a>，用粉專管理員的 FB 帳號登入。第一次用會請你註冊成開發者，照畫面驗證手機即可。</li>
  <li>按「建立應用程式」。名稱填「花蓮業務中心發文」，聯絡信箱填你的。</li>
  <li>「使用案例」選<b>「管理粉絲專頁上的所有內容」</b>（英文是 Manage everything on your Page），企業資產組合選「我還不想連結」，一路按下一步到「建立應用程式」。</li>
  <li>進到應用程式後，左邊「應用程式設定」→「基本資料」：「隱私政策網址」貼上 <code>${esc(priv)}</code>，類別選「商業和網頁」，按「儲存變更」。</li>
  <li>左邊「使用案例」→「管理粉絲專頁上的所有內容」→「自訂」，確認 <b>pages_manage_posts</b>、<b>pages_read_engagement</b>、<b>pages_show_list</b> 三項都有「新增」。</li>
  <li>最上面把「應用程式模式」從「開發」切到<b>「上線」</b>（沒切的話，發出去的貼文只有你自己看得到）。</li>
  </ol></details>
  <details class="duty"><summary><b>第二部分：拿長期權杖（約 5 分鐘）</b></summary><ol class="steps">
  <li>打開 <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener">圖形 API 測試工具（Graph API Explorer）</a>。</li>
  <li>右邊「Meta 應用程式」選剛剛建的「花蓮業務中心發文」；「使用者或粉絲專頁」選「使用者權杖」。</li>
  <li>「權限」加入 <b>pages_manage_posts</b>、<b>pages_read_engagement</b>、<b>pages_show_list</b>，按「Generate Access Token」，跳出視窗時<b>勾選你的粉專</b>並允許。</li>
  <li>複製上方的「存取權杖」，打開 <a href="https://developers.facebook.com/tools/debug/accesstoken/" target="_blank" rel="noopener">存取權杖偵錯工具</a>，貼上按「偵錯」，再按最下面的<b>「延長存取權杖」</b>，複製新出現的那串長權杖。</li>
  </ol></details>
  <details class="duty"><summary><b>第三部分：放進 Google Apps Script（約 10 分鐘）</b></summary><ol class="steps">
  <li>按下面「複製程式碼」。</li>
  <li>打開 <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com 新專案</a>，把原本的字全部刪掉，貼上程式碼。</li>
  <li>找到第 ① 項 <code>const FB_TOKEN='';</code>，把長權杖貼在兩個引號中間，按💾儲存。</li>
  <li>右上角「部署」→「新增部署作業」→ 齒輪選「網頁應用程式」。「執行身分」選<b>我</b>，「誰可以存取」選<b>所有人</b>，按「部署」。</li>
  <li>跳出授權時按「授權存取」→ 選你的帳號；若看到「Google 尚未驗證這個應用程式」，按「進階」→「前往（不安全）」→「允許」。這是你自己的程式，所以 Google 會這樣提醒。</li>
  <li>複製「網頁應用程式網址」（https://script.google.com/macros/s/…/exec），貼到下面，按「測試並儲存」。成功後 Google 會自動每 15 分鐘檢查一次要發的貼文。</li>
  </ol></details>
  <label class="f"><span>粉專名稱（你只管理一個粉專可以留空）</span><input id="fbPage" value="${esc(a.page||'')}"></label>
  <div class="bar"><button class="btn gold" id="fbCopy">複製程式碼</button></div>
  <label class="f"><span>網頁應用程式網址</span><input id="fbUrl" value="${esc(a.url)}" placeholder="https://script.google.com/macros/s/…/exec"></label>
  <p class="mute" style="font-size:12.5px">安全說明：FB 權杖只存在你的 Google Apps Script 裡，不會放到這個網站。只有狀態是「已審核」、沒有禁用詞的貼文才會自動發出。</p>
  <div class="acts">${fbAutoOn()?'<button class="btn danger-t" id="fbOff">關閉自動發文</button><span class="sp"></span>':''}<button class="btn" data-x="c">取消</button><button class="btn p" id="fbSave">測試並儲存</button></div>`,m=>{
    m.querySelector('[data-x=c]').onclick=closeModal;
    m.querySelector('#fbCopy').onclick=()=>copy(fbScript(key,$('#fbPage').value.trim()));
    const off=m.querySelector('#fbOff');if(off)off.onclick=async()=>{try{await fbCall('queue',{items:[]})}catch(e){}Object.assign(fbA(),{url:'',key:''});FBS.queued=[];save();closeModal();render();toast('已關閉自動發文，Google 裡的待發清單也清空了')};
    m.querySelector('#fbSave').onclick=async()=>{const url=$('#fbUrl').value.trim();
      if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)){toast('網址要像 https://script.google.com/macros/s/…/exec');return}
      const old={...fbA()};Object.assign(fbA(),{url,key});
      try{toast('連線測試中…');const j=await fbCall('ping');fbA().page=j.page||'';save();closeModal();log('開啟 FB 自動發文 '+(j.page||''));await fbQueueSync(true);render();toast('已連上粉專「'+(j.page||'')+'」，已審核的貼文會自動發出',5000)}
      catch(e){Object.assign(fbA(),old);toast(e.message,6000)}}})}
function delPost(id){confirmBox('確定刪除這則貼文？',()=>{const i=S.info.posts.findIndex(x=>x.id===id);if(i>=0)S.info.posts.splice(i,1);log('刪除貼文');fbAutoKick()})}
