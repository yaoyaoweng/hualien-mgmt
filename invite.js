/* ========== 邀請成員 ==========
   主管填 Email、角色、組別 → 產生一條連結，自己貼到 LINE 給對方 → 對方打開連結設定密碼就登入，角色和組別已經套用好。
   ・系統不寄信、不自動傳訊息
   ・建立帳號需要最高權限的金鑰，那把金鑰只存在 Supabase 主機上的小程式（supabase/functions/invite），網站裡沒有
   ・連結 7 天有效、只能用一次；忘記密碼也用同一套連結重設 */
"use strict";
const INV_FN='invite',INV_SRC='supabase/functions/invite/index.ts';
const INV={users:null,loading:false,err:'',missing:false};
/* LINE 內建瀏覽器打開的連結，加這個參數會改用手機平常的瀏覽器，登入狀態才留得住 */
const invUrl=code=>location.origin+location.pathname+'?openExternalBrowser=1#join/'+code;

async function invCall(action,body){
  const pub=action==='peek'||action==='accept';const ses=pub?null:await Cloud.session();
  let r;try{r=await fetch(CFG.supabaseUrl.replace(/\/$/,'')+'/functions/v1/'+INV_FN,{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,...(ses?{Authorization:'Bearer '+ses.access_token}:{})},body:JSON.stringify({...body,action})})}
  catch(e){const x=new Error(navigator.onLine?'連不到邀請小程式':'目前沒有網路');x.missing=navigator.onLine;throw x}
  let j=null;try{j=await r.json()}catch(e){}
  if(!j||typeof j.ok!=='boolean'){const x=new Error(r.status===404?'還沒安裝邀請小程式':'邀請小程式沒有回應（'+r.status+'）');x.missing=r.status===404;throw x}
  if(!j.ok)throw new Error(j.error||'操作失敗');
  return j}
function invLoad(){if(INV.loading)return;INV.loading=true;
  invCall('list').then(j=>{INV.users=j.users;INV.err='';INV.missing=false}).catch(e=>{INV.users={};INV.err=e.message;INV.missing=!!e.missing}).finally(()=>{INV.loading=false;if(R==='boss'&&TAB.boss==='team'&&!$('#mask'))render()})}
function invReload(){INV.users=null;PROFILES=null;render()}

/* ---------- 帳號與權限頁 ---------- */
function invBar(){
  if(!INV.users){invLoad();return'<div class="bar"><span class="mute">讀取邀請狀態中…</span></div>'}
  if(!OPEN_READ)return`<div class="note warn" style="gap:10px"><span class="grow"><b>邀請之前，請先更新資料庫權限。</b>只要做一次，約 2 分鐘：各組負責人可以互相看、只能改自己組的，並且鎖住權限規則，避免被其他登入的人修改。</span><button class="btn gold sm" onclick="aclSetup()">開始更新</button></div>`;
  if(INV.missing)return`<div class="note" style="gap:10px"><span class="grow"><b>還沒啟用「邀請成員」。</b>只要設定一次，大約 5 分鐘。之後填 Email 就能產生邀請連結，貼到 LINE 給對方。</span><button class="btn gold sm" onclick="invSetup()">開始設定</button></div>`;
  if(INV.err)return`<div class="note warn"><span class="grow">讀取邀請狀態失敗：${esc(INV.err)}</span><button class="btn sm" onclick="invReload()">再試一次</button></div>`;
  const n=(PROFILES||[]).filter(p=>invPending(p.id)).length;
  return`<div class="bar"><button class="btn gold" onclick="invForm()">${I('plus',15)}邀請成員</button><span class="mute">${n?`${n} 位還沒加入。`:''}連結由你自己貼到 LINE，系統不會寄信。</span></div>`}
function invPending(id){const u=(INV.users||{})[id];return!!u&&u.kind==='join'}
function invState(p){const u=(INV.users||{})[p.id];if(!p.active)return'<span class="tag bad">停用</span>';
  if(u&&u.kind==='join')return u.exp<Date.now()?'<span class="tag bad">邀請已過期</span>':`<span class="tag w">等對方加入</span><br><small class="mute">連結到 ${fmtD(iso(new Date(u.exp)))}</small>`;
  return'<span class="tag ok">啟用</span>'}
function invOps(p){if(!INV.users||INV.missing||INV.err||p.role==='admin'||!p.active)return'';
  if(invPending(p.id))return`<button class="btn sm" onclick="invLink('${p.id}')">重發連結</button> <button class="btn sm danger-t" onclick="invCancel('${p.id}')">取消邀請</button>`;
  return`<button class="btn sm" onclick="invLink('${p.id}')">重設密碼連結</button> `}

/* ---------- 建立邀請 ---------- */
const INV_SEE={
  leader:'看得到每一組的資料，包含財務、增員和請款單，但只能新增、修改自己組的。每一組可以有好幾位，例如主委和副主委。',
  member:'只能看公告、課表、值星、活動和名冊（不含電話），可以自己報名活動。看不到財務、請款、增員和任務。'};
function invForm(){modal(`<h2>邀請成員</h2>
  <label class="f"><span>Email（對方的登入帳號）*</span><input id="iv_e" type="email" inputmode="email" autocomplete="off" placeholder="name@example.com"></label>
  <label class="f"><span>姓名</span><input id="iv_n" list="iv_dl" autocomplete="off"><datalist id="iv_dl">${S.roster.map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist></label>
  <label class="f"><span>角色</span><select id="iv_r"><option value="leader">組負責人（主委、副主委、組內幹部）</option><option value="member">一般成員</option></select></label>
  <div class="note" id="iv_h" style="font-size:13px"></div>
  <div class="row2" id="iv_g"><label class="f"><span>組別</span><select id="iv_k">${GK.map(k=>`<option value="${k}">${GROUPS[k].name}</option>`).join('')}</select></label><label class="f"><span>職稱（選填）</span><input id="iv_t" placeholder="主委／副主委"></label></div>
  <div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="iv_ok">建立邀請連結</button></div>`,m=>{
  const role=m.querySelector('#iv_r'),upd=()=>{m.querySelector('#iv_h').textContent=INV_SEE[role.value];m.querySelector('#iv_g').style.display=role.value==='leader'?'':'none'};role.onchange=upd;upd();
  m.querySelector('#iv_ok').onclick=async e=>{const b=e.target,v=id=>m.querySelector(id).value.trim();const o={email:v('#iv_e'),name:v('#iv_n'),role:role.value,group:v('#iv_k'),title:role.value==='leader'?v('#iv_t'):''};
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)){toast('請填寫正確的 Email');return}
    b.disabled=true;b.textContent='建立中…';
    try{const j=await invCall('create',o);invShow(j,{...o,kind:'join'});invRefresh()}catch(err){toast(err.message,5000);b.disabled=false;b.textContent='建立邀請連結'}}})}
/* 背景更新清單，不關掉正在看的連結視窗 */
async function invRefresh(){try{const[p,j]=await Promise.all([Cloud.profiles(),invCall('list')]);PROFILES=p;INV.users=j.users;INV.err='';if(R==='boss')render()}catch(e){INV.users=null;PROFILES=null}}
function invText(j,o){const nm=o.name?o.name+' 你好，':'你好，';const until=fmtD(iso(new Date(j.exp)));
  if(o.kind==='reset')return`${nm}這是花蓮業務中心系統的重設密碼連結：\n${invUrl(j.code)}\n\n打開後設定新密碼就能登入。連結到 ${until}前有效，只能用一次，請不要轉傳。`;
  return`${nm}邀請你使用花蓮業務中心的營運系統${o.role==='leader'?'，你的身分是'+GROUPS[o.group].name+(o.title||'負責人'):''}。\n\n1. 打開連結，設定自己的密碼：\n${invUrl(j.code)}\n2. 之後用 ${o.email} 和這組密碼登入。\n\n連結到 ${until}前有效，只能用一次，請不要轉傳。`}
function invShow(j,o){const t=invText(j,o);modal(`<h2>${o.kind==='reset'?'重設密碼連結':'邀請連結'}建立好了</h2>
  <p class="mute" style="margin-top:0">請私訊給 <b>${esc(o.name||o.email)}</b> 本人，不要貼到群組：先打開的人就能設定這個帳號的密碼。關掉這個視窗後就看不到這條連結，需要時可以再重發。</p>
  <textarea id="iv_x" rows="13" readonly>${esc(t)}</textarea>
  <div class="acts">${o.kind==='join'?'<button class="btn" id="iv_more">再邀請一位</button>':''}<span style="flex:1"></span><button class="btn" onclick="closeModal()">關閉</button><button class="btn" id="iv_line">用 LINE 傳送</button><button class="btn p" id="iv_copy">複製</button></div>`,m=>{
  m.querySelector('#iv_copy').onclick=()=>copy(t);m.querySelector('#iv_line').onclick=()=>window.open('https://line.me/R/share?text='+encodeURIComponent(t),'_blank','noopener');
  const mo=m.querySelector('#iv_more');if(mo)mo.onclick=invForm})}
async function invLink(id){const p=PROFILES.find(x=>x.id===id);if(!p)return;const go=async()=>{try{const j=await invCall('link',{id});invShow(j,{kind:j.kind,name:p.display_name,email:p.email,role:p.role,group:p.group_key,title:p.title});invRefresh()}catch(e){toast(e.message,5000)}};
  if(invPending(id)){go();return}
  modal(`<h2>重設密碼連結</h2><p>替 <b>${esc(p.display_name||p.email)}</b> 產生一條重設密碼的連結？對方設定新密碼之前，舊密碼還是可以用。</p><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="iv_go">產生連結</button></div>`,m=>{m.querySelector('#iv_go').onclick=go})}
function invCancel(id){const p=PROFILES.find(x=>x.id===id);if(!p)return;modal(`<h2>取消邀請</h2><p>取消 <b>${esc(p.display_name||p.email)}</b>（${esc(p.email)}）的邀請？連結會立刻失效，這個還沒啟用的帳號也會刪除。</p><div class="acts"><button class="btn" onclick="closeModal()">返回</button><button class="btn danger" id="iv_go">取消邀請</button></div>`,m=>{
  m.querySelector('#iv_go').onclick=async()=>{closeModal();try{await invCall('cancel',{id});toast('已取消邀請')}catch(e){toast(e.message,5000)}invReload()}})}

/* ---------- 第一次設定（主管做一次） ---------- */
const sbDash=p=>'https://supabase.com/dashboard/project/'+((CFG.supabaseUrl.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)||[])[1]||'_')+p;
/* 複製檔案內容的按鈕：先讀好，按下去才能立刻複製 */
function copySrc(btn,src,label){let t='';btn.onclick=()=>copy(t);fetch(src,{cache:'no-cache'}).then(r=>{if(!r.ok)throw 0;return r.text()}).then(x=>{t=x;btn.disabled=false;btn.textContent=label}).catch(()=>{btn.textContent='讀取失敗，請重新整理頁面'})}
function aclSetup(){modal(`<h2>更新資料庫權限</h2><p class="mute" style="margin-top:0">只要做一次，請用電腦操作。只會改「誰看得到」，不會動到任何資料。</p>
  <ol class="steps"><li>按下面「複製指令」。</li>
  <li>打開 <a href="${sbDash('/sql/new')}" target="_blank" rel="noopener">Supabase 的 SQL Editor</a>，貼上，按「Run」。</li>
  <li>看到「Success」就回到這裡按「檢查」。</li></ol>
  <p class="mute">更新後，各組負責人看得到：財務收支、同仁生日、增員、請款單（不含銀行帳號，帳號只留在填寫的裝置）、報名名單和各組任務。名冊的電話和備註維持只有教育訓練組、組織發展組看得到，一般成員看得到的範圍不變。</p>
  <div class="bar"><button class="btn gold" id="iv_cp" disabled>讀取指令中…</button></div>
  <div class="acts"><button class="btn" onclick="closeModal()">關閉</button><button class="btn p" id="iv_ck">檢查</button></div>`,m=>{
  copySrc(m.querySelector('#iv_cp'),'supabase/open-groups.sql','複製指令');
  m.querySelector('#iv_ck').onclick=async e=>{const b=e.target;b.disabled=true;try{if(await Cloud.openRead()){OPEN_READ=true;closeModal();render();toast('權限更新好了',4000)}else toast('還沒更新：請確認 SQL Editor 有顯示 Success',5000)}catch(err){toast(err.message,5000)}finally{b.disabled=false}}})}
function invSetup(){const url=sbDash('/functions');
  modal(`<h2>啟用邀請成員</h2><p class="mute" style="margin-top:0">只要做一次，請用電腦操作。這段小程式會放在你自己的 Supabase 主機上，負責建立帳號。</p>
  <ol class="steps"><li>按下面「複製程式碼」。</li>
  <li>打開 <a href="${url}" target="_blank" rel="noopener">Supabase 的 Edge Functions 頁面</a>，按「Deploy a new function」→「Via Editor」。</li>
  <li>把編輯區裡原本的字全部刪掉，貼上程式碼。</li>
  <li>函式名稱（Function name）改成 <b>invite</b>，要完全一樣、全部小寫。</li>
  <li>按「Deploy function」，等它顯示成功。其他設定都不用改，也不用貼任何金鑰。</li>
  <li>回到這裡按「檢查」。</li></ol>
  <div class="bar"><button class="btn gold" id="iv_cp" disabled>讀取程式碼中…</button></div>
  <div class="acts"><button class="btn" onclick="closeModal()">關閉</button><button class="btn p" id="iv_ck">檢查</button></div>`,m=>{
  copySrc(m.querySelector('#iv_cp'),INV_SRC,'複製程式碼');
  m.querySelector('#iv_ck').onclick=async e=>{const b=e.target;b.disabled=true;try{const j=await invCall('list');INV.users=j.users;INV.err='';INV.missing=false;closeModal();render();toast('設定完成，可以開始邀請了',4000)}
    catch(err){toast(err.missing?'還沒找到小程式：請確認名稱是 invite，並且已經按過 Deploy':err.message,6000)}finally{b.disabled=false}}})}

/* ---------- 對方打開連結 ---------- */
let JOIN=(location.hash.match(/^#join\/([\w.-]+)$/)||[])[1]||'';
window.addEventListener('hashchange',()=>{if(/^#join\//.test(location.hash))location.reload()});
const invBrand='<div class="auth-brand"><span class="logo lg">H</span><div><b>花蓮業務中心</b><small>TEAM WORKSPACE</small></div></div>';
async function joinView(){let j;
  try{j=await invCall('peek',{code:JOIN})}catch(e){return`<div class="auth"><div class="auth-card">${invBrand}<h2>打不開這個連結</h2><p>${esc(e.message)}</p><p class="mute">如果你已經設定過密碼，直接登入就可以。</p><button class="btn p wide" onclick="joinLeave()">前往登入</button></div></div>`}
  const ses=await Cloud.session().catch(()=>null);const other=ses&&ses.user&&ses.user.email!==j.email?ses.user.email:'';const nw=j.kind==='join';
  return`<div class="auth"><div class="auth-card">${invBrand}<h2>${nw?'歡迎加入':'重設密碼'}</h2>
  ${nw?`<p>你的身分是<b>${esc(j.role==='leader'&&GROUPS[j.group]?GROUPS[j.group].name+'負責人':'一般成員')}</b>。設定密碼後就可以開始使用。</p>`:''}
  ${other?`<div class="note warn">這台裝置目前登入的是 ${esc(other)}，按下面的按鈕會改用 ${esc(j.email)} 登入。</div>`:''}
  <label class="f"><span>登入帳號</span><input id="jn_e" type="email" value="${esc(j.email)}" readonly autocomplete="username"></label>
  ${nw?`<label class="f"><span>你的姓名</span><input id="jn_n" value="${esc(j.name||'')}" autocomplete="name"></label>`:''}
  <label class="f"><span>${nw?'設定密碼':'新密碼'}（至少 8 碼）</span><input id="jn_p" type="password" autocomplete="new-password"></label>
  <label class="f"><span>再輸入一次</span><input id="jn_q" type="password" autocomplete="new-password" onkeydown="if(event.key==='Enter')joinGo()"></label>
  <button class="btn p wide" id="jn_ok" onclick="joinGo()">${nw?'完成，開始使用':'儲存並登入'}</button></div></div>`}
function joinLeave(){JOIN='';history.replaceState(null,'',location.pathname);boot()}
async function joinGo(){const p=$('#jn_p').value,n=$('#jn_n')?$('#jn_n').value.trim():'';
  if($('#jn_n')&&!n){toast('請填寫你的姓名');return}if(p.length<8){toast('密碼至少 8 碼');return}if(p!==$('#jn_q').value){toast('兩次密碼不一樣');return}
  const b=$('#jn_ok');b.disabled=true;
  try{const j=await invCall('accept',{code:JOIN,password:p,name:n});JOIN='';history.replaceState(null,'',location.pathname);await Cloud.signIn(j.email,p);await boot()}
  catch(e){toast(e.message,5000);if(JOIN)b.disabled=false;else boot()}}

/* ---------- 第一次登入的簡短引導（每個人只出現一次） ---------- */
const WELCOME={
  edu:'排月課表、主持／記錄、值星表，以及產生 LINE 通知文字。',
  org:'記錄報聘、新秀和活動場次，並辦理活動、請款單。',
  biz:'填三強三傑榮耀榜、做例會海報，並辦理活動、抽獎和請款單。',
  info:'安排 FB 粉專發文、行動投保率、媒體查核表和短影音。',
  fin:'記錄收入和支出、做會議記錄，並核對活動繳費。'};
function welcomeShow(){if(!CLOUD||!ME||BOOT_VIEW||ROLE==='boss'||Prefs.get('_welcome'))return;const g=GROUPS[ROLE];
  const li=g?[`<b>你的工作區是${g.name}。</b>${WELCOME[ROLE]}`,'<b>主管交辦的任務</b>在「秘書長辦公室」。做完按「回報完成」，主管核可後就結案。','其他組的資料也看得到，但不能修改。你改過的內容會自動存檔。']
    :['<b>首頁</b>可以看主管公告和今天的行程。','<b>行事曆</b>可以看課表和活動。','<b>報名</b>可以自己報名課程和活動，也可以取消。'];
  const ios=/iPhone|iPad/.test(navigator.userAgent);const add=matchMedia('(display-mode: standalone)').matches?'':`放到手機桌面更方便：${ios?'按瀏覽器的「分享」→「加入主畫面」':'打開瀏覽器選單 →「加到主畫面」或「安裝應用程式」'}。`;
  modal(`<h2>${esc(ME.display_name||'你好')}，歡迎！</h2><ol class="steps">${li.map(x=>`<li>${x}</li>`).join('')}${add&&innerWidth<=820?`<li>${add}</li>`:''}</ol><div class="acts"><button class="btn p" id="wl_ok">開始使用</button></div>`,m=>{m.querySelector('#wl_ok').onclick=closeModal});
  Prefs.put('_welcome',{at:new Date().toISOString()}).catch(()=>{})}
