/* 花蓮業務中心 營運管理系統 — 畫面 */
"use strict";
function csv(name,head,rows){return xlsx(name.replace(/\.csv$/,'.xlsx'),{name:'資料',head,rows})}
const ROLE_LABEL={boss:'最高管理員',member:'團隊成員',view:'檢視模式',none:'未啟用'};

/* ========== 對話框與表單 ========== */
function modal(html,onMount){closeModal();const m=document.createElement('div');m.className='mask';m.id='mask';m.innerHTML=`<div class="modal">${html}</div>`;m.addEventListener('click',e=>{if(e.target===m)closeModal()});document.body.appendChild(m);onMount&&onMount(m);return m}
function closeModal(){const m=$('#mask');m&&m.remove()}
function form(title,fields,data,onSave,extra){
  data=data||{};
  const f=fd=>{const v=data[fd.k]??fd.def??'';const id='f_'+fd.k;let inp;
    if(fd.type==='select')inp=`<select id="${id}">${fd.opts.map(o=>{const[val,lab]=Array.isArray(o)?o:[o,o];return`<option value="${esc(val)}"${String(val)===String(v)?' selected':''}>${esc(lab)}</option>`}).join('')}</select>`;
    else if(fd.type==='multi')return`<div class="f" id="${id}"><span>${esc(fd.label)}${fd.req?' *':''}</span><div class="pick">${fd.opts.map(([val,lab])=>`<label><input type="checkbox" value="${esc(val)}"${[].concat(v).includes(val)?' checked':''}>${esc(lab)}</label>`).join('')}</div></div>`;
    else if(fd.type==='textarea')inp=`<textarea id="${id}" rows="${fd.rows||3}" placeholder="${esc(fd.ph||'')}">${esc(v)}</textarea>`;
    else inp=`<input id="${id}" type="${fd.type||'text'}" value="${esc(v)}" placeholder="${esc(fd.ph||'')}"${fd.type==='number'?' inputmode="decimal" step="any"':''}${fd.list?` list="dl_${fd.k}"`:''}>${fd.list?`<datalist id="dl_${fd.k}">${fd.list.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>`:''}`;
    return`<label class="f"><span>${esc(fd.label)}${fd.req?' *':''}</span>${inp}</label>`};
  let body='',i=0;while(i<fields.length){const a=fields[i];if(a.half&&fields[i+1]&&fields[i+1].half){body+=`<div class="row2">${f(a)}${f(fields[i+1])}</div>`;i+=2}else{body+=f(a);i++}}
  modal(`<h2>${esc(title)}</h2>${body}<div class="acts">${extra||''}<span style="flex:1"></span><button class="btn" data-x="cancel">取消</button><button class="btn p" data-x="ok">儲存</button></div>`,m=>{
    m.querySelector('[data-x=cancel]').onclick=closeModal;
    m.querySelector('[data-x=ok]').onclick=()=>{const out={};for(const fd of fields){if(fd.type==='multi'){out[fd.k]=[...m.querySelectorAll('#f_'+fd.k+' input:checked')].map(a=>a.value);if(fd.req&&!out[fd.k].length){toast('請選擇「'+fd.label.replace(/（.*/,'')+'」');return}continue}
      let v=m.querySelector('#f_'+fd.k).value;if(fd.type==='number')v=v===''?'':Number(v);else v=v.trim?v.trim():v;if(fd.req&&(v===''||v==null)){toast('請填寫「'+fd.label+'」');return}out[fd.k]=v}
      if(onSave(out)!==false){save();closeModal();render()}};
    const first=m.querySelector('input,select,textarea');if(first&&innerWidth>820)first.focus()});
}
function confirmBox(msg,ok){modal(`<h2>請確認</h2><p>${msg}</p><div class="acts"><button class="btn" data-x="n">取消</button><button class="btn danger" data-x="y">確定</button></div>`,m=>{m.querySelector('[data-x=n]').onclick=closeModal;m.querySelector('[data-x=y]').onclick=()=>{closeModal();ok();save();render()}})}
function table(head,rows,emptyText){if(!rows.length)return`<div class="tw"><div class="empty">${emptyText||'尚無資料'}</div></div>`;return`<div class="tw"><table><thead><tr>${head.map(h=>`<th${h.startsWith('#')?' class="n"':''}>${esc(h.replace(/^#/,''))}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${head[i]&&head[i].startsWith('#')?' class="n"':''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
function lockNote(m){if(can(m))return'';if(S.team.locked[m]&&ROLE===m)return`<div class="note warn">${I('lock',15)} 最高管理員已暫時鎖定本組編輯，目前只能檢視。</div>`;return`<div class="note">目前為檢視模式${CLOUD?'：這一區只有 '+GROUPS[m].name+' 負責人與最高管理員可以編輯。':'。要編輯請按右上角切換身分。'}</div>`}
function tabs(key,list,def){const cur=TAB[key]||def;return`<div class="tabs">${list.map(([k,t])=>`<a class="${cur===k?'on':''}" onclick="TAB['${key}']='${k}';render()">${t}</a>`).join('')}</div>`}

/* ========== 可見範圍（與資料庫權限一致；真正的限制在後端） ========== */
function canSee(r){
  if(r==='dash'||r==='office'||r==='cal'||r==='settings'||r==='ai'||r==='crew'||r==='event'||r==='roster'||r==='edu'||r==='biz')return true;
  if(r==='boss')return ROLE==='boss'||!!GROUPS[ROLE];
  if(r==='fin')return seeFin();
  if(r==='org')return seeGroup('org');
  if(r==='info')return ROLE==='boss'||!!GROUPS[ROLE];
  return false}

/* ========== 路由 ========== */
const ROUTES={dash:'首頁',office:'虛擬辦公室',cal:'行事曆',boss:'秘書長辦公室',edu:'教育訓練組',org:'組織發展組',biz:'業務推動組',info:'資訊推動組',fin:'總務財務組',event:'活動與課程報名',roster:'人員名冊',ai:'我的幕僚',crew:'幕僚團隊',settings:'設定'};
let R=location.hash.slice(1).split('/')[0]||'dash';if(!ROUTES[R])R='dash';
const TAB={};
window.addEventListener('hashchange',()=>{const r=location.hash.slice(1).split('/')[0]||'dash';if(ROUTES[r]){R=r;render();window.scrollTo(0,0)}});
function go(r){if(location.hash==='#'+r){R=r;render()}else location.hash=r}

const ICON_PATHS={
  home:'<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9.5V20.5h13V9.5"/><path d="M10 20.5v-5h4v5"/>',
  tasks:'<rect x="3.5" y="4" width="17" height="16.5" rx="2.5"/><path d="m8 12.2 2.8 2.8L16 9.5"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  book:'<path d="M3.5 5.5c2.5-1.3 5.5-1.3 8.5.5v14c-3-1.8-6-1.8-8.5-.5z"/><path d="M20.5 5.5c-2.5-1.3-5.5-1.3-8.5.5v14c3-1.8 6-1.8 8.5-.5z"/>',
  users:'<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19.5a6 6 0 0 1 12 0"/><path d="M15.5 5.3a3.3 3.3 0 0 1 0 6.4M17.5 14a6 6 0 0 1 3.5 5.5"/>',
  chart:'<path d="M4 20.5h16"/><path d="M7 16.5v-5M12 16.5V7M17 16.5v-8"/>',
  megaphone:'<path d="M4 10v4h3l7 4.5v-13L7 10z"/><path d="M17.5 9a4 4 0 0 1 0 6"/>',
  wallet:'<rect x="3.5" y="6" width="17" height="13.5" rx="2.5"/><path d="M3.5 10h17"/><path d="M15.5 15h2"/>',
  clipboard:'<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9 4.5V3.5h6v1M8.5 10h7M8.5 14h7"/>',
  idcard:'<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M5.8 16a3.4 3.4 0 0 1 6.4 0M14.5 10h3.5M14.5 13.5h3.5"/>',
  person:'<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  building:'<path d="M3.5 20.5h17"/><path d="M5.5 20.5V9.5L12 5l6.5 4.5v11"/><path d="M9.5 20.5v-4h5v4M9 11.5h1.5M13.5 11.5H15"/>',
  more:'<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  right:'<path d="m9.5 6 6 6-6 6"/>', left:'<path d="m14.5 6-6 6 6 6"/>',
  bell:'<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  lock:'<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  alert:'<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>',
  grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
  logout:'<path d="M14 4.5h4.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15"/>',
  pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  gift:'<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5M12 8c-1.5-4-6-4-5-1.2C7.5 8 12 8 12 8zM12 8c1.5-4 6-4 5-1.2C16.5 8 12 8 12 8z"/>',
};
function I(n,s=18){return`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[n]||''}</svg>`}
const GUI={edu:{icon:'book',short:'教育訓練組',en:'LEARNING STUDIO'},org:{icon:'users',short:'組織發展組',en:'GROWTH STUDIO'},biz:{icon:'chart',short:'業務推動組',en:'PERFORMANCE & HONOR'},info:{icon:'megaphone',short:'資訊推動組',en:'CREATIVE STUDIO'},fin:{icon:'wallet',short:'總務財務組',en:'FINANCE & ADMIN'}};
const RICON={dash:'home',office:'building',boss:'tasks',cal:'calendar',event:'clipboard',roster:'idcard',ai:'person',crew:'users',settings:'settings',edu:'book',org:'users',biz:'chart',info:'megaphone',fin:'wallet'};
function navItem(k){if(!canSee(k))return'';const on=R===k?' on':'';const sl=GROUPS[k]||k==='boss'?SLOT[k==='boss'?'athena':k]:null;
  const label=k==='boss'?'秘書長辦公室':sl?GUI[k].short:ROUTES[k];
  return`<a class="ni${on}" onclick="go('${k}')">${sl?avatar(k==='boss'?'athena':k,24):`<span class="nic">${I(RICON[k],18)}</span>`}<span class="nt">${label}</span>${sl?`<span class="ndot" style="background:${sl.color}"></span>`:''}</a>`}
function shell(inner){
  const me=CLOUD?(ME.display_name||ME.email):roleName(ROLE);
  const rl=GROUPS[ROLE]?GUI[ROLE].short+(CLOUD?'負責人':''):(ROLE_LABEL[ROLE]||'');
  const ini=(CLOUD?(ME.display_name||ME.email||'?'):(ROLE==='boss'?(S.team.bossName||'主'):GROUPS[ROLE]?GROUPS[ROLE].name:'訪')).trim().slice(0,1).toUpperCase();
  const t=today();const alerts=S.tasks.filter(x=>x.status!=='完成'&&(ROLE==='boss'?((x.due&&x.due<t)||x.status==='待核'):GROUPS[ROLE]?x.group===ROLE&&((x.due&&x.due<t)||x.status==='退回'):false)).length+(ROLE==='boss'&&typeof audPending==='function'?audPending().length:0)+(typeof rmDue==='function'&&rmDue()?1:0)+(typeof bdayAlert==='function'&&bdayAlert()?1:0)+(typeof maPending==='function'?maPending().length:0)+(typeof postPending==='function'?postPending().length:0)+(typeof ptAlert==='function'?ptAlert():0)+(typeof atAlert==='function'?atAlert():0)+(typeof mlAlert==='function'?mlAlert():0)+(typeof tcAlert==='function'?tcAlert():0)+(typeof acAlert==='function'?acAlert():0);
  const bn=[['dash','home','首頁'],['groups','grid','組別'],['cal','calendar','行事曆'],['event','clipboard','報名'],['me','person','我的']];
  return`<div class="app"><aside class="side">
   <div class="brand"><span class="logo">H</span><div><b>花蓮業務中心</b><small>TEAM WORKSPACE</small></div></div>
   <nav class="nav">${['dash','office','cal'].map(navItem).join('')}<div class="sep">組別工作空間</div>${['boss',...GK].map(navItem).join('')}<div class="sep">共用</div>${['event','roster'].map(navItem).join('')}<div class="sep">個人</div>${['ai','crew','settings'].map(navItem).join('')}</nav>
   <div class="me" onclick="${CLOUD?'accountMenu()':'switchRole()'}">${selfPic('ini')||`<span class="ini">${esc(ini)}</span>`}<span><b>${esc(me)}</b><small>${esc(rl)}</small></span></div>
   <div class="sidefoot">v${VER}・${CLOUD?'雲端版':'本機試用模式'}</div></aside>
  <div class="main"><header class="top"><div class="tb-brand"><span class="logo sm">H</span><b>花蓮業務中心</b></div><h1>${R==='dash'?'':ROUTES[R]}</h1>${CLOUD?'<span id="syncBadge" class="sync" data-st="ok">已同步</span>':''}
   <button class="modebtn" onclick="voToggle()" title="${R==='office'?'切換到一般工作模式':'切換到虛擬辦公室'}">${R==='office'?I('grid',17)+'<span>工作模式</span>':I('building',17)+'<span>虛擬辦公室</span>'}</button>
   ${ROLE==='boss'||GROUPS[ROLE]?`<button class="bell" aria-label="提醒 ${alerts} 件" onclick="bellGo()">${I('bell',18)}${alerts?`<span class="bdot">${alerts}</span>`:''}</button>`:''}
   <button class="chip" onclick="${CLOUD?'accountMenu()':'switchRole()'}">${selfPic('ini sm')||`<span class="ini sm">${esc(ini)}</span>`}<span class="chip-t">${esc(me)}</span></button></header>
  <main class="content">${inner}</main></div></div>
  <nav class="bnav">${bn.map(([k,ic,tx])=>{const on=k==='groups'?(GROUPS[R]||R==='boss'):k==='me'?(R==='ai'||R==='crew'||R==='settings'):R===k;return`<a class="${on?'on':''}" onclick="${k==='groups'?'groupSheet()':k==='me'?'meSheet()':`go('${k}')`}">${I(ic,22)}<span>${tx}</span></a>`}).join('')}</nav>`;
}
function moreSheet(){const ks=Object.keys(ROUTES).filter(canSee);modal(`<h2>全部功能</h2><div class="sheet">${ks.map(k=>`<button class="tile" onclick="closeModal();go('${k}')">${GROUPS[k]||k==='boss'?avatar(k==='boss'?'athena':k,32):`<span class="nic">${I(RICON[k],20)}</span>`}<span>${k==='boss'?'秘書長辦公室':ROUTES[k]}</span></button>`).join('')}</div>`)}
function groupSheet(){modal(`<h2>組別工作空間</h2><div class="gsheet">${['boss',...GK].filter(canSee).map(k=>{const s=k==='boss'?'athena':k;return`<button class="gs" style="--gc:${SLOT[s].color};--gl:${SLOT[s].light}" onclick="closeModal();go('${k}')">${avatar(s,40)}<span><b>${k==='boss'?'秘書長辦公室':GUI[k].short}</b><small>${esc(pName(s))}</small></span></button>`}).join('')}</div>`)}
function meSheet(){modal(`<h2>我的</h2><div class="sheet">${['ai','crew','settings','roster'].map(k=>`<button class="tile" onclick="closeModal();go('${k}')"><span class="nic">${I(RICON[k],20)}</span><span>${ROUTES[k]}</span></button>`).join('')}<button class="tile" onclick="closeModal();${CLOUD?'accountMenu()':'switchRole()'}"><span class="nic">${I('logout',20)}</span><span>${CLOUD?'帳號':'切換身分'}</span></button></div>`)}
function switchRole(){
  const opts=[['view','檢視模式（不需密碼）'],['boss','★ 單位主管（最高管理員）'],...GK.map(k=>{const g=S.team.groups[k];const who=[g.chair,g.vice].filter(Boolean).join('、');return[k,GROUPS[k].name+(who?'（'+who+'）':'')]})];
  modal(`<h2>切換身分</h2><label class="f"><span>身分</span><select id="r_role">${opts.map(([v,l])=>`<option value="${v}"${v===ROLE?' selected':''}>${esc(l)}</option>`).join('')}</select></label>
  <label class="f" id="r_pwl"><span>密碼</span><input id="r_pw" type="password" autocomplete="current-password"></label><p class="mute" id="r_hint"></p><p class="mute">本機試用模式的密碼只在這台裝置檢查，不是正式的帳號保護。正式上線請改用雲端多人版。</p>
  <div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="r_ok">切換</button></div>`,m=>{
    const sel=m.querySelector('#r_role'),pwl=m.querySelector('#r_pwl'),hint=m.querySelector('#r_hint');
    const upd=()=>{const v=sel.value;pwl.style.display=v==='view'?'none':'';hint.textContent=v!=='view'&&v!=='boss'&&!S.team.groups[v].hash?'這一組還沒設定密碼，請單位主管到「任務與管理 → 團隊與權限」設定。':''};sel.onchange=upd;upd();
    m.querySelector('#r_ok').onclick=async()=>{const v=sel.value;if(v==='view'){setRole('view');closeModal();render();return}
      const h=await hash(m.querySelector('#r_pw').value);const need=v==='boss'?S.team.bossHash:S.team.groups[v].hash;
      if(!need){toast('尚未設定密碼');return}if(h!==need){toast('密碼不正確');return}
      setRole(v);log('登入');save();closeModal();render();toast('已切換為 '+roleName(v))}});
}
/* 雲端：帳號選單 */
function accountMenu(){modal(`<h2>${esc(ME.display_name||ME.email)}</h2><p class="mute" style="margin-top:-8px">${esc(ME.email)}・${esc(GROUPS[ROLE]?GROUPS[ROLE].name+'負責人':ROLE_LABEL[ROLE])}${ME.title?'・'+esc(ME.title):''}</p>
  <label class="f"><span>顯示名稱</span><input id="am_n" value="${esc(ME.display_name)}"></label><button class="btn" id="am_save">儲存名稱</button>
  <hr><label class="f"><span>新密碼（至少 8 碼）</span><input id="am_p" type="password" autocomplete="new-password"></label><button class="btn" id="am_pw">變更密碼</button>
  <div class="acts"><button class="btn danger" onclick="Cloud.signOut()">登出</button><span style="flex:1"></span><button class="btn" onclick="closeModal()">關閉</button></div>`,m=>{
  m.querySelector('#am_save').onclick=async()=>{try{await Cloud.updateProfile(ME.id,{display_name:m.querySelector('#am_n').value.trim()});ME.display_name=m.querySelector('#am_n').value.trim();toast('已儲存');closeModal();render()}catch(e){toast(e.message)}};
  m.querySelector('#am_pw').onclick=async()=>{const p=m.querySelector('#am_p').value;if(p.length<8){toast('密碼至少 8 碼');return}try{await Cloud.setPw(p);toast('密碼已變更');closeModal()}catch(e){toast(e.message)}}})}

/* ========== 本機模式：首次設定（v1 保留） ========== */
function setupView(){
  return`<div class="auth"><div class="auth-card"><div class="auth-brand"><span class="logo lg">H</span><div><b>花蓮業務中心</b><small>TEAM WORKSPACE</small></div></div>
  <div class="note">目前是<b>本機試用模式</b>：資料只存在這台裝置。正式讓團隊使用，請依「雲端設定教學」連上資料庫。</div>
  <label class="f"><span>你的稱呼（可留空）</span><input id="s_name"></label>
  <label class="f"><span>設定主管密碼（至少 4 碼）</span><input id="s_pw" type="password" autocomplete="new-password"></label>
  <label class="f"><span>再輸入一次</span><input id="s_pw2" type="password" autocomplete="new-password"></label>
  <button class="btn p wide" onclick="doSetup()">建立主控帳號</button>
  <div class="or">或</div><button class="btn wide" onclick="importFile()">匯入團隊設定包／完整備份</button></div></div>`}
async function doSetup(){const pw=$('#s_pw').value,pw2=$('#s_pw2').value;if(pw.length<4){toast('密碼至少 4 碼');return}if(pw!==pw2){toast('兩次密碼不一樣');return}
  S.team.bossName=$('#s_name').value.trim();S.team.bossHash=await hash(pw);setRole('boss');log('建立主控帳號');save();go('boss');render()}

/* ========== 雲端：登入、設定密碼、初始化 ========== */
function loginView(msg){return`<div class="auth"><div class="auth-card"><div class="auth-brand"><span class="logo lg">H</span><div><b>花蓮業務中心</b><small>TEAM WORKSPACE</small></div></div>
  ${msg?`<div class="note warn">${msg}</div>`:''}
  <label class="f"><span>Email</span><input id="li_e" type="email" autocomplete="username"></label>
  <label class="f"><span>密碼</span><input id="li_p" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')doLogin()"></label>
  <button class="btn p wide" onclick="doLogin()">登入</button>
  <p class="mute center"><a href="#" onclick="forgotPw();return false">忘記密碼</a>・帳號由單位主管邀請開通</p></div></div>`}
async function doLogin(){const e=$('#li_e').value.trim(),p=$('#li_p').value;if(!e||!p){toast('請輸入 Email 與密碼');return}try{await Cloud.signIn(e,p);await boot()}catch(err){toast(/Invalid login/i.test(err.message)?'Email 或密碼不正確':err.message)}}
function forgotPw(){form('重設密碼',[{k:'email',label:'Email',type:'email',req:1}],{},o=>{Cloud.resetPw(o.email).then(()=>{closeModal();toast('已寄出重設密碼信，請到信箱點連結。沒收到的話，請向單位主管要「重設密碼連結」',6000)}).catch(()=>toast('重設信寄不出去，請向單位主管要「重設密碼連結」',6000));return false})}
function setPwView(){return`<div class="auth"><div class="auth-card"><h2>設定你的密碼</h2><p class="mute">歡迎加入！請設定登入密碼（至少 8 碼）。</p><label class="f"><span>新密碼</span><input id="sp1" type="password" autocomplete="new-password"></label><label class="f"><span>再輸入一次</span><input id="sp2" type="password" autocomplete="new-password"></label><button class="btn gold wide" onclick="doSetPw()">完成</button></div></div>`}
async function doSetPw(){const a=$('#sp1').value,b=$('#sp2').value;if(a.length<8){toast('密碼至少 8 碼');return}if(a!==b){toast('兩次密碼不一樣');return}try{await Cloud.setPw(a);NEED_PW=false;history.replaceState(null,'',location.pathname);toast('密碼已設定');await boot()}catch(e){toast(e.message)}}
function claimView(){return`<div class="auth"><div class="auth-card"><h2>系統初始化</h2><p>系統還沒有最高管理員。如果你是單位主管，請按下面按鈕，把這個帳號設為最高管理員。</p><p class="mute">只有第一次能領取，之後由管理員在「帳號管理」指派。</p><button class="btn gold wide" onclick="doClaim()">我是單位主管，設為最高管理員</button><button class="btn wide" style="margin-top:8px" onclick="Cloud.signOut()">登出</button></div></div>`}
async function doClaim(){try{const ok=await Cloud.claimAdmin();if(!ok){toast('系統已經有管理員了');}await boot()}catch(e){toast(e.message)}}
function inactiveView(){return`<div class="auth"><div class="auth-card"><h2>帳號尚未啟用</h2><p>你的帳號目前停用中，請聯絡最高管理員。</p><button class="btn wide" onclick="Cloud.signOut()">登出</button></div></div>`}

/* ========== 首頁（營運中心） ========== */
function vDash(){
  const m=ym(),t=today(),d=new Date();const lead=ROLE==='boss'||!!GROUPS[ROLE];
  const hr=d.getHours(),en=hr<12?'Good morning.':hr<18?'Good afternoon.':'Good evening.',zh=hr<12?'早安':hr<18?'午安':'晚安';
  const who=CLOUD?(ME.display_name||''):ROLE==='boss'?(S.team.bossName||''):'';
  const heroSlot=ROLE==='boss'?'athena':GROUPS[ROLE]?ROLE:'athena';const hp=persona(heroSlot);
  const todayItems=calItems(t,t);const open=S.tasks.filter(x=>x.status!=='完成');const mine=GROUPS[ROLE]?open.filter(x=>x.group===ROLE):open;const overdue=mine.filter(x=>x.due&&x.due<t);
  const pins=S.announcements.slice().sort((a,b)=>(b.pin?1:0)-(a.pin?1:0)||b.date.localeCompare(a.date));
  const days=S.settings.lastBackup?Math.floor((Date.now()-new Date(S.settings.lastBackup))/864e5):999;
  const enter=ROLE==='boss'?["go('boss')",'進入秘書長辦公室']:GROUPS[ROLE]?[`go('${ROLE}')`,'進入'+GUI[ROLE].short]:["go('event')",'活動與課程報名'];
  let o=`<div class="bento">`;
  o+=`<section class="welcome b8"><div class="ring rg1"></div><div class="ring rg2"></div><div class="wl-tx"><div class="wl-k">花蓮業務中心 · TEAM WORKSPACE</div><h1>${en}</h1><div class="wl-n">${who?esc(who)+'，':''}${zh}</div>
    <div class="wl-s">${d.getMonth()+1} 月 ${d.getDate()} 日 星期${WD[d.getDay()]}　·　今天 ${todayItems.length} 項行程${lead?`、${mine.length} 件待辦${overdue.length?`，其中 ${overdue.length} 件已逾期`:''}`:''}</div>
    <div class="wl-b"><button class="wb1" onclick="${enter[0]}">${enter[1]}</button>${lead?`<button class="wb2" onclick="TAB.boss='tasks';go('boss')">查看待辦</button>`:''}</div></div>
    <div class="wl-p">${avatar(heroSlot,128,'wl-av')}<div class="wl-pn">${esc(hp.name)}</div><div class="wl-pt">${esc(heroSlot==='athena'?(hp.title||'秘書長'):GUI[heroSlot].short)}</div></div></section>`;
  o+=voDashCard();
  o+=sayBar('b12');
  if(typeof athenaAuditNote==='function')o+=athenaAuditNote();
  if(typeof atCard==='function')o+=atCard();
  if(typeof mlCard==='function')o+=mlCard();
  if(typeof tcCard==='function')o+=tcCard();
  if(typeof acCard==='function')o+=acCard();
  if(typeof wkNote==='function')o+=wkNote();
  if(typeof propNote==='function')o+=propNote();
  if(typeof bdayNote==='function')o+=bdayNote();
  if(typeof maNote==='function')o+=maNote();
  if(typeof fbNote==='function')o+=fbNote();
  if(typeof postNote==='function')o+=postNote();
  if(typeof ptCard==='function')o+=ptCard();
  if(typeof rmCard==='function')o+=rmCard();
  if(typeof dyCard==='function')o+=dyCard();
  if(ROLE==='boss'&&!CLOUD&&days>14)o+=`<div class="note warn b12">${I('alert',16)} ${days>900?'還沒有備份過':'已經 '+days+' 天沒備份'}，換手機或清除瀏覽器會讓資料消失。<a href="#settings">前往備份</a></div>`;
  // 今日行程
  o+=`<div class="c b4"><div class="ch">今日行程<span class="sp"></span><span class="mute">${todayItems.length} 項</span></div>${todayItems.length?todayItems.slice(0,5).map(i=>`<div class="row"><b class="tm">${esc(i.time||'全天')}</b><span class="bar-v" style="background:${i.color}"></span><span class="grow">${esc(i.title)}</span></div>`).join(''):'<div class="empty-s">今天沒有排定的行程</div>'}</div>`;
  // 待辦
  o+=`<div class="c b4"><div class="ch">待辦事項<span class="sp"></span>${lead?`<a class="link" onclick="TAB.boss='tasks';go('boss')">全部</a>`:''}</div>${!lead?'<div class="empty-s">任務由各組負責人管理</div>':mine.length?mine.slice().sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')).slice(0,4).map(x=>{const od=x.due&&x.due<t;return`<div class="row"><span class="cbx"></span><span class="grow">${esc(x.title)}</span>${od?'<span class="tag bad">逾期</span>':x.status==='待核'?'<span class="tag pu">待核</span>':`<span class="mute">${x.due?fmtShort(x.due):''}</span>`}</div>`}).join(''):'<div class="empty-s">沒有待辦任務</div>'}</div>`;
  // 公告
  o+=`<div class="c b4"><div class="ch">最新公告</div>${pins.length?`<div class="pin"><div class="pin-k">${pins[0].pin?'置頂・':''}${fmtShort(pins[0].date)}</div><div>${esc(pins[0].text)}</div></div>${pins.slice(1,3).map(a=>`<div class="row"><span class="grow">${esc(a.text)}</span><span class="mute">${fmtShort(a.date)}</span></div>`).join('')}`:'<div class="empty-s">目前沒有公告</div>'}</div>`;
  // 本週重點
  const ws=weekStart(t),we=addDays(ws,6);
  const wt=S.tasks.filter(x=>x.due&&x.due>=ws&&x.due<=we&&(!GROUPS[ROLE]||x.group===ROLE));const wp=S.info.posts.filter(p=>p.date>=ws&&p.date<=we&&p.status!=='取消');const nev=S.event.events.filter(e=>e.date>=t).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const bars=[];
  if(lead&&wt.length)bars.push(['本週到期任務',wt.filter(x=>x.status==='完成').length,wt.length,'#244B43']);
  if(lead&&wp.length)bars.push(['本週粉專發文',wp.filter(p=>p.status==='已發文').length,wp.length,'#344A65']);
  if(nev&&nev.cap&&lead)bars.push([nev.title+' 報名',nev.regs.length,nev.cap,'#697F5A']);
  const wc=S.edu.courses.filter(c=>c.date>=ws&&c.date<=we&&c.status!=='已取消').length;
  o+=`<div class="c b5"><div class="ch">本週工作重點<span class="sp"></span><span class="mute">${fmtShort(ws)}–${fmtShort(we)}</span></div>${bars.map(([n,a,b,c])=>`<div class="pr"><div class="pr-t"><span>${esc(n)}</span><span class="mute">${a} / ${b}</span></div><div class="pr-b"><i style="width:${Math.min(100,Math.round(a/b*100))}%;background:${c}"></i></div></div>`).join('')}<div class="row" style="border-top:${bars.length?'1px solid var(--line2)':'0'}"><span class="grow">本週課程</span><b>${wc} 堂</b></div></div>`;
  // 常用功能
  const qa=[];
  if(ROLE==='boss')qa.push(['tasks','交辦任務',"editTask()",'athena'],['bell','發布公告',"editAnn()",'athena']);
  if(can('edu'))qa.push(['book','排課',"go('edu');setTimeout(()=>editCourse(),0)",'edu']);
  if(canEvent())qa.push(['clipboard','開活動',"editEvent(null,'')",'org']);
  qa.push(['chart','榮耀榜',"TAB.biz='honor';go('biz')",'biz']);
  if(can('info')||ROLE==='boss')qa.push(['megaphone','發文排程',"go('info')",'info']);
  if(can('fin'))qa.push(['wallet','記一筆',"go('fin');setTimeout(()=>editEntry(),0)",'fin']);
  if(can('org'))qa.push(['users','新增報聘',"go('org');setTimeout(()=>orgEdit('hire'),0)",'org']);
  if(!lead)qa.push(['book','本月課表',"go('edu')",'edu'],['clipboard','活動報名',"go('event')",'org'],['calendar','行事曆',"go('cal')",'athena']);
  o+=`<div class="c b7"><div class="ch">常用功能</div><div class="qgrid">${qa.slice(0,6).map(([i,tx,f,s])=>`<button class="qb" onclick="${f}"><span class="qi" style="background:${SLOT[s].light};color:${SLOT[s].color}">${I(i,18)}</span>${tx}</button>`).join('')}</div></div>`;
  // 組別工作空間
  o+=`<div class="sec b12"><h2>組別工作空間</h2><span class="en-i">Our Team, Our Future.</span></div>`;
  if(ROLE==='boss'){const prog=GK.map(k=>{const ts=S.tasks.filter(x=>x.group===k);return[k,ts.length?Math.round(ts.filter(x=>x.status==='完成').length/ts.length*100)+'%':'—']});
    const pend=S.tasks.filter(x=>x.status==='待核');const od=S.tasks.filter(x=>x.status!=='完成'&&x.due&&x.due<t);
    o+=`<div class="ath b6 r2"><div class="ath-h" onclick="go('boss')">${avatar('athena',64,'ring-w')}<div class="grow"><div class="ath-t">秘書長辦公室</div><div class="ath-s">${esc(pName('athena'))}・統籌五組營運</div></div>${pend.length?`<span class="pill">待核可 ${pend.length}</span>`:''}</div>
      <div class="ath-g">${prog.map(([k,v])=>`<div><small>${GUI[k].short.slice(0,2)}</small><b>${v}</b></div>`).join('')}</div>
      <div class="ath-d"><div class="ath-dk">今日決策摘要</div>${[...od.slice(0,2).map(x=>['bad','逾期',`${GUI[x.group].short}「${x.title}」已過期限`]),...pend.slice(0,2).map(x=>['ok','核可',`${GUI[x.group].short}回報「${x.title}」待你核可`]),...todayItems.filter(i=>i.kind==='主管行程').slice(0,2).map(i=>['nv','行程',`${i.time||'全天'} ${i.title}`]),...todayItems.filter(i=>i.kind==='活動').slice(0,1).map(i=>['nv','活動',`今天 ${i.title}`])].map(([c,a,b])=>`<div class="dr"><span class="dk ${c}">${a}</span><span class="grow">${esc(b)}</span></div>`).join('')||'<div class="empty-s">今天沒有需要你決策的事項</div>'}</div>
      <a class="ath-go" onclick="go('boss')">進入秘書長辦公室 →</a></div>`}
  for(const k of ['edu','org','biz','info'])if(canSee(k))o+=groupCard(k,ROLE==='boss'?'b3':'b3');
  if(canSee('fin'))o+=groupCard('fin','b12');
  // 本月課程
  const mc=S.edu.courses.filter(c=>c.date.startsWith(m)&&c.status!=='已取消').sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));const cd=new Set(mc.map(c=>c.date));
  const first=new Date(m+'-01T00:00');const lead0=(first.getDay()+6)%7;const dim=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  let cells='';for(let i=0;i<lead0;i++)cells+='<span></span>';for(let dd=1;dd<=dim;dd++){const ds=m+'-'+pad(dd);const wk=new Date(ds+'T00:00').getDay();cells+=`<span class="${ds===t?'td':cd.has(ds)?'hc':''}${wk===0||wk===6?' we':''}">${dd}</span>`}
  const nx=mc.find(c=>c.date>=t);
  o+=`<div class="c b5"><div class="ch">本月課程摘要<span class="sp"></span><span class="mute">${+m.slice(5)} 月・${mc.length} 堂</span></div><div class="cal-h"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div><div class="cal">${cells}</div>${nx?`<div class="row" onclick="go('edu')" style="cursor:pointer"><span class="mute" style="width:72px">${fmtD(nx.date)}</span><span class="grow">${esc(nx.topic)}</span><span class="mute">${esc(nx.teacher||'')}</span></div>`:'<div class="empty-s">本月沒有接下來的課程</div>'}</div>`;
  // 近期活動
  const evs=S.event.events.filter(e=>e.date>=t).sort((a,b)=>a.date.localeCompare(b.date));
  o+=`<div class="c b4"><div class="ch">近期活動與報名</div>${evs.length?`<div class="evh" style="--gc:${SLOT[evs[0].g]?.color||'#697F5A'};--gl:${SLOT[evs[0].g]?.light||'#D5DFCE'}" onclick="TAB.ev='${evs[0].id}';go('event')"><div class="mute">${GROUPS[evs[0].g]?.name||''}・${fmtD(evs[0].date)}</div><div class="evt">${esc(evs[0].title)}</div>${lead&&evs[0].cap?`<div class="pr-l"><div class="pr-b"><i style="width:${Math.min(100,Math.round(evs[0].regs.length/evs[0].cap*100))}%;background:var(--gc)"></i></div><span>${evs[0].regs.length} / ${evs[0].cap}</span></div>`:lead?`<div class="mute">已報名 ${evs[0].regs.length} 人</div>`:''}</div>${evs.slice(1,3).map(e=>`<div class="row" onclick="TAB.ev='${e.id}';go('event')" style="cursor:pointer"><span class="grow">${esc(e.title)}</span><span class="mute">${fmtShort(e.date)}</span></div>`).join('')}`:'<div class="empty-s">目前沒有即將舉辦的活動</div>'}</div>`;
  // 榮耀榜
  const hb=S.biz.months[m]||S.biz.months[shiftM(m,-1)];const hm=S.biz.months[m]?m:shiftM(m,-1);
  o+=`<div class="hof b3" onclick="TAB.biz='honor';go('biz')"><div class="en-k" style="color:#793E49">HALL OF FAME</div><div class="hof-t">${+hm.slice(5)} 月榮耀榜</div>${hb&&((hb.strong||[])[0]?.dept||(hb.elite||[])[0]?.name)?`${(hb.strong||[])[0]?.dept?`<div class="hr"><span class="md">1</span><span class="grow">${esc(hb.strong[0].dept)}</span><span class="mute">三強</span></div>`:''}${(hb.elite||[])[0]?.name?`<div class="hr"><span class="md">1</span><span class="grow">${esc(hb.elite[0].name)}</span><span class="mute">三傑</span></div>`:''}`:'<div class="empty-s">尚未公布</div>'}<div class="hof-f">MDRT／COT／TOT 目標：尚未設定</div></div>`;
  if(ROLE==='member'){const myRegs=S.event.events.flatMap(e=>e.regs.filter(r=>r._by===ME.id).map(r=>({e,r})));o+=`<div class="c b12"><div class="ch">我的報名</div>${myRegs.length?myRegs.map(({e,r})=>`<div class="row"><span class="mute" style="width:84px">${fmtD(e.date)}</span><span class="grow">${esc(e.title)}</span>${e.fee?`<span class="tag ${r.paid?'ok':'w'}">${r.paid?'已繳':'未繳'}</span>`:''}</div>`).join(''):'<div class="empty-s">目前沒有報名</div>'}</div>`}
  return o+`</div>`}
function fmtShort(s){return s?(+s.slice(5,7))+'/'+(+s.slice(8,10)):''}
function weekStart(s){const d=new Date(s+'T00:00');const k=(d.getDay()+6)%7;d.setDate(d.getDate()-k);return iso(d)}
function calItems(from,to){const L=[];const lead=ROLE==='boss'||!!GROUPS[ROLE];const inR=d=>d&&d>=from&&d<=to;
  if(typeof calHolidays==='function'){const H=calHolidays();for(const d of Object.keys(H))if(inR(d)){const seg=String(H[d]).split(/[｜|]/).map(x=>x.trim()).filter(Boolean);const nm=seg[0]==='放假'||seg[0]==='補班'?(seg[0]==='補班'?'補班・':'')+(seg[1]||seg[0]):seg[0];L.push({date:d,time:'00',title:nm,kind:'假日',hol:1,color:'#B5524B',go:"TAB.edu='calset';go('edu')"})}}
  for(const c of S.edu.courses)if(inR(c.date)&&c.status!=='已取消')L.push({date:c.date,time:c.time||'',title:c.topic+(c.teacher?'・'+c.teacher:''),kind:'課程',color:SLOT.edu.color,go:"go('edu')"});
  for(const e of S.event.events)if(inR(e.date))L.push({date:e.date,time:(e.time||'').slice(0,5),title:e.title,kind:'活動',color:SLOT[e.g]?.color||SLOT.org.color,go:`TAB.ev='${e.id}';go('event')`});
  for(const r of S.edu.draw.rows)if(inR(r.date)&&r.name)L.push({date:r.date,time:'',title:r.type+'：'+r.name,kind:'主持記錄',color:SLOT.edu.color,go:"TAB.edu='draw';go('edu')"});
  if(lead){for(const p of S.info.posts)if(inR(p.date)&&p.status!=='取消')L.push({date:p.date,time:'',title:'粉專：'+(p.topic||'未定主題'),kind:'發文',color:SLOT.info.color,go:"go('info')"});
    for(const x of S.tasks)if(inR(x.due)&&x.status!=='完成'&&(ROLE==='boss'||x.group===ROLE))L.push({date:x.due,time:'',title:'到期：'+x.title,kind:'任務',color:SLOT.athena.color,go:"go('boss')"})}
  if(lead)L.push(...gcalItems(from,to));
  return L.sort((a,b)=>(a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99')))}
/* 行事曆類別：像 Google 一樣勾選要顯示哪些；每個人記自己的選擇，只影響行事曆頁 */
function calCats(){const lead=ROLE==='boss'||!!GROUPS[ROLE],L=[];
  if(gbOn())L.push(['own','個人','#2F7D6B'],['boss',gbcfg().calName,'#8A63A8'],...(gbcfg().extra||[]).map(n=>['x:'+n,n,gbColor(n)]));if(lead&&gcalOn())L.push(['Google',gcfg().calName,'#4C6E9E']);
  L.push(['課程','課程',SLOT.edu.color],['活動','活動',SLOT.org.color],['主持記錄','主持與記錄','#8C8175']);if(lead)L.push(['發文','粉專發文',SLOT.info.color],['任務','任務期限',SLOT.athena.color]);L.push(['假日','假日','#B5524B']);return L}
function calHide(){return(Prefs.get('_prefs')||{}).calHide||[]}
function calToggle(k){const h=calHide();const n=k==='*'?[]:h.includes(k)?h.filter(x=>x!==k):[...h,k];const p={...(Prefs.get('_prefs')||{}),calHide:n};Prefs.data._prefs=p;render();Promise.resolve(Prefs.put('_prefs',p)).catch(()=>toast('這次的選擇沒有存到雲端，重新整理後會還原',3500))}
function calPick(all){const h=calHide(),n={};for(const i of all)n[i.cat||i.kind]=(n[i.cat||i.kind]||0)+1;const L=calCats();
  return`<div class="calp" role="group" aria-label="要顯示的行事曆"><div class="calp-h">顯示的行事曆${L.some(x=>h.includes(x[0]))?'<a onclick="calToggle(\'*\')">全部顯示</a>':''}</div>${L.map(([k,t,c])=>`<label style="--gc:${c}"><input type="checkbox"${h.includes(k)?'':' checked'} data-k="${esc(k)}" onchange="calToggle(this.dataset.k)"><span class="grow">${esc(t)}</span><small>${n[k]||''}</small></label>`).join('')}${gbOn()&&GB.old?`<div class="calp-n">更新一次行事曆程式，才會顯示「個人」和「${esc((gbcfg().extra||[])[0]||'其他行事曆')}」。<a onclick="gcalUpdate()">怎麼更新</a></div>`:gbOn()?`${(GB.miss||[]).length?`<div class="calp-n">找不到「${esc(GB.miss.join('」「'))}」</div>`:''}<a class="calp-a" onclick="gbPickCals()">＋ 其他行事曆</a>`:''}</div>`}
function calDay(ds){const h=calHide(),nm=Object.fromEntries(calCats().map(x=>[x[0],x[1]]));const L=calItems(ds,ds).filter(i=>!h.includes(i.cat||i.kind));
  modal(`<h2>${fmtD(ds)}</h2>${L.map(i=>`<div class="row" onclick="closeModal();${i.go}" style="cursor:pointer"><span class="bar-v" style="background:${i.color}"></span><b class="tm">${i.hol?'':esc(i.time||'全天')}</b><span class="grow">${esc(i.title)}</span><span class="mute">${esc(nm[i.cat||i.kind]||i.kind)}</span></div>`).join('')}<div class="acts"><button class="btn" onclick="closeModal()">關閉</button></div>`)}
function vCal(){const m=TAB.calM||ym();const t=today();const dim=new Date(+m.slice(0,4),+m.slice(5),0).getDate();const all=calItems(m+'-01',m+'-'+pad(dim)),hide=calHide(),nm=Object.fromEntries(calCats().map(x=>[x[0],x[1]]));const items=all.filter(i=>!hide.includes(i.cat||i.kind));const by={};items.forEach(i=>(by[i.date]=by[i.date]||[]).push(i));
  const first=new Date(m+'-01T00:00');const l0=(first.getDay()+6)%7;let g='';for(let i=0;i<l0;i++)g+='<div class="mc e"></div>';
  for(let d=1;d<=dim;d++){const ds=m+'-'+pad(d);const it=by[ds]||[];g+=`<div class="mc${ds===t?' td':''}${it.some(i=>i.hol)?' hol':''}"><span class="mn">${d}</span>${it.slice(0,3).map(i=>`<span class="mi" style="--gc:${i.color}" onclick="${i.go}">${esc(i.title)}</span>`).join('')}${it.length>3?`<a class="mi-m" onclick="calDay('${ds}')">還有 ${it.length-3} 項</a>`:''}</div>`}
  let h=`<div class="ghead" style="--gc:#244B43;--gl:#DCE7DE"><span class="nic g lg">${I('calendar',22)}</span><div class="grow"><div class="en-k">CALENDAR</div><h2>行事曆</h2><div class="mute">課程、活動、主持記錄${ROLE==='boss'||GROUPS[ROLE]?'、發文與任務期限':''}一次看</div></div></div>
  <div class="bar"><button class="btn sm" onclick="TAB.calM=shiftM('${m}',-1);render()" aria-label="上個月">${I('left',16)}</button><b style="min-width:110px;text-align:center">${m.slice(0,4)} 年 ${+m.slice(5)} 月</b><button class="btn sm" onclick="TAB.calM=shiftM('${m}',1);render()" aria-label="下個月">${I('right',16)}</button><button class="btn sm" onclick="TAB.calM='';render()">本月</button><span class="sp"></span>${(ROLE==='boss'||GROUPS[ROLE])?(gcalOn()?`<span class="mute">${GC.err?`<span class="warn-t">Google：${esc(GC.err)}</span>`:GC.loading[m]?'讀取 Google 行事曆…':GB.err&&gbOn()?`<span class="warn-t">Google：${esc(GB.err)}</span>`:GB.loading[m]?'讀取 Google 行事曆…':gbOn()?'個人和公司行事曆只有你看得到':''}</span><button class="btn sm" onclick="delete GC.months['${m}'];delete GB.months['${m}'];render()">重新整理</button><button class="btn sm" onclick="gcalOpen()">開啟 Google 日曆</button>`:ROLE==='boss'?`<button class="btn sm gold" onclick="gcalSetup()">連結 Google 行事曆</button>`:''):''}</div>
  ${sayBar('say-mb')}<div class="calw">${calPick(all)}<div class="calm"><div class="mcal"><div class="mh">一</div><div class="mh">二</div><div class="mh">三</div><div class="mh">四</div><div class="mh">五</div><div class="mh">六</div><div class="mh">日</div>${g}</div>
  <div class="agl">${Object.keys(by).sort().map(ds=>`<div class="agd${ds===t?' td':''}"><div class="agh">${fmtD(ds)}</div>${by[ds].map(i=>`<div class="row" onclick="${i.go}" style="cursor:pointer"><span class="bar-v" style="background:${i.color}"></span><b class="tm">${i.hol?'':esc(i.time||'')}</b><span class="grow">${esc(i.title)}</span><span class="mute">${esc(nm[i.cat||i.kind]||i.kind)}</span></div>`).join('')}</div>`).join('')||`<div class="empty-s">${all.length?'勾選的行事曆這個月沒有行程':'這個月沒有排定的行程'}</div>`}</div></div></div>`;
  return h}
function groupCard(k,span){const t=today(),m=ym();const p=persona(k);const lead=ROLE==='boss'||!!GROUPS[ROLE];
  const ts=S.tasks.filter(x=>x.group===k&&x.status!=='完成');const od=ts.filter(x=>x.due&&x.due<t).length;
  const desc={edu:'月課表、主持記錄抽籤、值星、授課時數認證',org:'活動企劃、請款單、報名收費、增員追蹤',biz:'三強三傑、例會得獎海報、獎狀、抽獎',info:'FB 粉專發文、行動投保率、社群媒體查核表',fin:'公基金、營運基金、教育訓練費用三本帳、活動記帳、同仁生日'}[k];
  let foot='';
  if(k==='edu'){const nx=S.edu.courses.filter(c=>c.date>=t&&c.status!=='已取消').sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))[0];foot=nx?`下一堂 ${fmtShort(nx.date)} ${nx.topic}`:'尚未排下一堂課'}
  if(k==='org'){const pl=S.event.events.filter(e=>['org','biz'].includes(e.g)&&['規劃中','待主管核准'].includes(e.st)).length;foot=`本月報聘 ${orgRecs('hire',m).length} 人・活動 ${ORG_SESS.reduce((n,t)=>n+orgRecs(t,m).length,0)} 場${pl?`・企劃待處理 ${pl}`:''}`}
  if(k==='info'){const ws=weekStart(t),we=addDays(ws,6);const wp=S.info.posts.filter(x=>x.date>=ws&&x.date<=we&&x.status!=='取消');foot=`本週發文 ${wp.filter(x=>x.status==='已發文').length} / ${wp.length}`}
  const badge=lead&&ts.length?`${ts.length} 件待辦`:'';
  if(k==='biz'){const b=S.biz.months[m]||{};foot=b.st?(b.st==='已公布'?'本月榮耀榜已公布':'榮耀榜'+b.st):'本月榮耀榜尚未公布'}
  if(k==='fin'){const bal=f=>(+S.fin.opening[f]||0)+S.fin.entries.filter(e=>e.fund===f).reduce((s,e)=>s+(e.type==='收入'?1:-1)*(+e.amount||0),0);
    return`<a class="gc strip ${span}" style="--gc:${SLOT[k].color};--gl:${SLOT[k].light}" onclick="go('fin')">${avatar(k,44)}<div class="grow"><div class="gc-t">${GUI[k].short} <span class="mute" style="font-weight:400">${esc(p.name)}</span></div><div class="mute">${desc}</div></div>${FUNDS.map((f,i)=>`<div class="num${i?' bl':''}"><small>${f}</small><b>$ ${money(bal(f))}</b></div>`).join('')}</a>`}
  return`<a class="gc ${span}" style="--gc:${SLOT[k].color};--gl:${SLOT[k].light}" onclick="go('${k}')"><div class="gc-top">${avatar(k,44)}${badge?`<span class="pill" ${od?'style="background:#F3E3E5;color:#793E49"':''}>${od?'逾期 '+od:badge}</span>`:''}</div><div><div class="gc-t">${GUI[k].short}</div><div class="gc-p">${esc(p.name)}</div></div><div class="gc-d">${desc}</div><div class="gc-f">${esc(foot)}</div></a>`}
function sharedCard(){return''}
function taskLi(x){const t=today();const od=x.due&&x.due<t&&x.status!=='完成';return`<li><span class="gdot" style="--gc:${SLOT[x.group]?.color}"></span><span class="grow">${esc(x.title)}${x.pri==='急'?' <span class="tag bad">急</span>':''}<br><span class="mute">${GUI[x.group]?.short||''}${x.owner?'・'+esc(x.owner):''}・${x.due?'期限 '+fmtD(x.due):'無期限'}</span></span>${statusTag(x.status,od)}</li>`}
function statusTag(s,od){const c={'待辦':'','進行中':'w','待核':'gold','完成':'ok','退回':'bad'}[s]||'';return`<span class="tag ${od?'bad':c}">${od?'逾期・':''}${esc(s)}</span>`}
function personaHead(g){const p=persona(g);const ts=S.tasks.filter(x=>x.group===g&&x.status!=='完成').length;const lead=ROLE==='boss'||!!GROUPS[ROLE];
  return`<div class="ghead" style="--gc:${SLOT[g].color};--gl:${SLOT[g].light}">${avatar(g,52)}<div class="grow"><div class="en-k">${GUI[g].en}</div><h2>${GUI[g].short}</h2><div class="mute">負責幕僚 ${esc(p.name)}・${esc(moduleStat(g))}${lead&&ts?`・待辦 ${ts} 件`:''}</div></div><button class="btn sm" onclick="go('ai')">自訂幕僚</button></div>`}
/* ========== 任務與管理（Athena 主控） ========== */
function vBoss(){
  const isB=ROLE==='boss';
  const list=[['tasks','任務交辦'],['progress','各組進度'],...(isB?[['week','每週摘要'],['prop','幕僚提案'],...ATH_TOOLS.map(t=>[t[0],t[1]]),['ann','公告'],['team',CLOUD?'帳號與權限':'團隊與權限'],['log',CLOUD?'修改紀錄':'操作紀錄']]:[])];
  const tab=list.some(x=>x[0]===TAB.boss)?TAB.boss:'tasks';
  let h=personaHeadAthena()+tabs('boss',list,'tasks');
  const t=today();
  if(tab==='tasks'){
    if(isB)h+=sayBar('say-mb')+(typeof atCard==='function'?atCard('say-mb'):'');
    if(isB&&typeof gbOn==='function'&&gbOn()){const ws=today(),we=addDays(ws,6);const bi=gbItems(ws,we).sort((a,b)=>(a.date+(a.time||'00')).localeCompare(b.date+(b.time||'00')));h+=`<div class="card" style="margin-bottom:16px;--gc:#A67D5D"><h3>${avatar('athena',30)}<span class="ttl">Athena 掌握的主管行程・未來 7 天</span><span class="sp"></span><span class="mute">「${esc(gbcfg().calName)}」和你自己的行事曆・平台上只有你看得到</span></h3>${bi.length?bi.map(i=>`<div class="row" onclick="${i.go}" style="cursor:pointer"><span class="mute" style="width:84px">${fmtD(i.date)}</span><b class="tm" style="width:52px">${esc(i.time||'全天')}</b><span class="grow">${esc(i.title)}</span></div>`).join(''):`<div class="empty-s">${GB.err?'讀取失敗：'+esc(GB.err):Object.keys(GB.loading).length?'讀取中…':'未來 7 天沒有主管行程'}</div>`}</div>`}
    const f=TAB.bossF||(isB?'open':ROLE);
    let ls=S.tasks.slice().sort((a,b)=>(a.status==='完成')-(b.status==='完成')||(a.due||'9').localeCompare(b.due||'9'));
    if(f==='open')ls=ls.filter(x=>x.status!=='完成');else if(f==='review')ls=ls.filter(x=>x.status==='待核');else if(GROUPS[f])ls=ls.filter(x=>x.group===f);
    h+=`<div class="bar">${isB?`<button class="btn gold" onclick="editTask()">${I('plus',15)}交辦任務</button>`:''}<select onchange="TAB.bossF=this.value;render()">${[['open',isB?'未完成':'各組未完成'],['review','待主管核可'],['all','全部'],...(isB||OPEN_READ?GK:[ROLE]).map(k=>[k,GROUPS[k].name])].map(([v,l])=>`<option value="${v}"${f===v?' selected':''}>${l}</option>`).join('')}</select><span class="sp"></span><span class="mute">各組完成後按「回報」，主管核可後結案</span></div>`;
    h+=table(['任務','組別','負責人','期限','狀態','操作'],ls.map(x=>{const od=x.due&&x.due<t&&x.status!=='完成';const mine=ROLE===x.group&&can(x.group);
      let ops='';if(isB){ops+=`<button class="btn sm" onclick="editTask('${x.id}')">編輯</button> `;if(x.status==='待核')ops+=`<button class="btn sm teal" onclick="taskSet('${x.id}','完成')">核可</button> <button class="btn sm danger-t" onclick="taskSet('${x.id}','退回')">退回</button>`}
      else if(mine&&x.status!=='完成'&&x.status!=='待核'){ops+=`<button class="btn sm" onclick="taskSet('${x.id}','進行中')">進行中</button> <button class="btn sm teal" onclick="taskReport('${x.id}')">回報完成</button>`}
      return[`<b>${esc(x.title)}</b>${x.pri==='急'?' <span class="tag bad">急</span>':''}${x.note?`<br><span class="mute">${esc(x.note)}</span>`:''}${x.reply?`<br><span class="mute">↳ 回報：${esc(x.reply)}</span>`:''}`,`<span class="gdot" style="--gc:${SLOT[x.group]?.color}"></span>${esc(GROUPS[x.group]?.name||'')}`,esc(x.owner||'—'),x.due?fmtD(x.due):'—',statusTag(x.status,od),ops]}),'沒有任務');
  }
  if(tab==='progress'){
    h+=`<div class="pgrid wide">${GK.filter(k=>isB||OPEN_READ||k===ROLE).sort((a,b)=>(b===ROLE)-(a===ROLE)).map(k=>{const ts=S.tasks.filter(x=>x.group===k);const done=ts.filter(x=>x.status==='完成').length;const od=ts.filter(x=>x.status!=='完成'&&x.due&&x.due<t).length;const rv=ts.filter(x=>x.status==='待核').length;const pct=ts.length?Math.round(done/ts.length*100):0;
      return`<div class="card" style="--gc:${SLOT[k].color}"><h3>${avatar(k,34)}<span><b>${esc(pName(k))}</b><br><small class="mute">${GROUPS[k].name}</small></span><span class="sp"></span>${S.team.locked[k]?'<span class="tag w">已鎖定</span>':''}</h3>
      <div class="progress"><div class="prog"><i style="width:${pct}%;background:var(--gc)"></i></div><b>${pct}%</b></div>
      <div class="mute">任務 ${ts.length}・完成 ${done}・待核 ${rv}${od?`・<span class="warn-t">逾期 ${od}</span>`:''}</div><div class="mute">${moduleStat(k)}</div></div>`}).join('')}</div>`;
  }
  if(tab==='week')h+=wkView();
  if(tab==='prop')h+=propView();
  if(tab==='ann'){
    h+=`<div class="bar"><button class="btn gold" onclick="editAnn()">${I('plus',15)}發布公告</button><span class="mute">公告會顯示在每位成員的首頁${CLOUD?'':'（本機模式需匯入團隊設定包）'}</span></div>`;
    h+=table(['日期','內容','置頂','操作'],S.announcements.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(a=>[fmtD(a.date),esc(a.text),a.pin?'<span class="tag gold">置頂</span>':'',`<button class="btn sm" onclick="editAnn('${a.id}')">編輯</button> <button class="btn sm danger-t" onclick="delItem(S.announcements,'${a.id}')">刪除</button>`]),'還沒有公告');
  }
  if(tab==='team')h+=CLOUD?accountsView():teamLocalView();
  const tool=ATH_TOOLS.find(t=>t[0]===tab);
  if(tool)h+=`${tool[0]==='tclaim'&&typeof tcView==='function'?tcView():''}<div class="bar"><span class="mute" id="tsBadge" data-k="${tool[3]}">${typeof tsStatus==='function'?tsStatus(tool[3]):''}</span><span class="sp"></span><a class="btn sm" href="tools/${tool[2]}/" target="_blank" rel="noopener">在新視窗開啟</a></div>${tool[0]==='audit'&&typeof athenaAuditBar==='function'?`<div class="note">${athenaAuditBar()}</div>`:''}<iframe class="toolf" src="tools/${tool[2]}/${tool[0]==='audit'&&TAB.audM?'#month='+TAB.audM:tool[0]==='tclaim'&&typeof tcHash==='function'?tcHash():''}" title="${tool[1]}"></iframe>`;
  if(tab==='log'){
    if(CLOUD){h+=`<div id="auditBox"><div class="mute">讀取中…</div></div>`;setTimeout(loadAudit,0)}
    else h+=table(['時間','身分','動作'],S.log.slice(0,200).map(l=>[new Date(l.t).toLocaleString('zh-TW',{hour12:false}),esc(l.who),esc(l.msg)]),'沒有紀錄');
  }
  return h;
}
const ATH_TOOLS=[['audit','每月稽核表','audit','mgmtChecklist.v1'],['sclaim','業務請款單','sales-claim','gs-sales-claim-v1'],['tclaim','出差請款單','trip-claim','gs-trip-claim-v1'],['lmap','學習地圖','learningmap','hualien-learning-map-2027']];
function personaHeadAthena(){const p=persona('athena');return`<div class="ghead" style="--gc:#244B43;--gl:#DCE7DE">${avatar('athena',52)}<div class="grow"><div class="en-k">EXECUTIVE OFFICE</div><h2>秘書長辦公室</h2><div class="mute">${esc(p.name)}・任務交辦、五組進度${ROLE==='boss'?'、每月稽核、請款單、學習地圖、公告、帳號與權限':''}</div></div></div>`}
function teamLocalView(){
  let h=`<div class="card gold-b" style="margin-bottom:14px"><h3><span class="ttl">單位主管</span></h3><div class="bar" style="margin:0"><span>稱呼：<b>${esc(S.team.bossName||'（未填）')}</b></span><span class="sp"></span><button class="btn sm" onclick="bossEdit()">修改稱呼／密碼</button></div></div>`;
  h+=table(['組別','主委','副主委','組別密碼','編輯權限','操作'],GK.map(k=>{const g=S.team.groups[k];return[`<b>${GROUPS[k].name}</b>`,esc(g.chair||'—'),esc(g.vice||'—'),g.hash?'<span class="tag ok">已設定</span>':'<span class="tag bad">未設定</span>',S.team.locked[k]?'<span class="tag w">鎖定</span>':'<span class="tag ok">開放</span>',`<button class="btn sm" onclick="groupEdit('${k}')">設定</button> <button class="btn sm" onclick="S.team.locked['${k}']=!S.team.locked['${k}'];log('${GROUPS[k].name} '+(S.team.locked['${k}']?'鎖定':'開放')+'編輯');save();render()">${S.team.locked[k]?'開放':'鎖定'}</button>`]}));
  h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">派送給各組</span></h3><p class="mute">本機試用模式不連網，改完人事、任務或公告後，匯出「團隊設定包」傳給各組匯入。</p><button class="btn gold" onclick="exportPack('team')">匯出團隊設定包</button></div>`;
  return h}
let PROFILES=null;
function accountsView(){
  if(!PROFILES){Cloud.profiles().then(p=>{PROFILES=p;render()}).catch(e=>toast(e.message));return'<div class="mute">讀取帳號中…</div>'}
  const roleOpt=(p)=>`<select style="min-width:124px" onchange="roleChange('${p.id}',this.value)" ${p.id===ME.id?'disabled':''}>${[['admin','最高管理員'],['leader','組負責人'],['member','一般成員']].map(([v,l])=>`<option value="${v}"${p.role===v?' selected':''}>${l}</option>`).join('')}</select>`;
  let h=invBar();
  h+=table(['成員','角色','組別','職稱','狀態',''],PROFILES.map(p=>[`<b>${esc(p.display_name||'（未填）')}</b>${p.id===ME.id?' <span class="tag gold">你</span>':''}<br><small class="mute" style="word-break:break-all">${esc(p.email||'')}</small>`,roleOpt(p),
    p.role==='leader'?`<select style="min-width:136px" onchange="setAcct('${p.id}',{group_key:this.value})">${GK.map(k=>`<option value="${k}"${p.group_key===k?' selected':''}>${GROUPS[k].name}</option>`).join('')}</select>`:'—',
    `<input value="${esc(p.title||'')}" placeholder="主委／副主委" style="width:110px" onchange="setAcct('${p.id}',{title:this.value.trim()})">`,
    invState(p),p.id===ME.id?'':invOps(p)+(invPending(p.id)&&p.active?'':`<button class="btn sm" onclick="setAcct('${p.id}',{active:${!p.active}})">${p.active?'停用':'啟用'}</button>`)]));
  h+=`<div class="sec-h">組別編輯鎖定</div><div class="bar">${GK.map(k=>`<button class="btn sm${S.team.locked[k]?' warn-b':''}" onclick="toggleLock('${k}')">${S.team.locked[k]?I('lock',13):''}${GROUPS[k].name}</button>`).join('')}</div><p class="mute">鎖定後該組負責人暫時不能新增或修改資料（資料庫端阻擋）。</p>`;
  return h}
function roleChange(id,role){if(role!=='leader'){setAcct(id,{role,group_key:null});return}
  form('指定負責組別',[{k:'g',label:'負責組別',type:'select',opts:GK.map(k=>[k,GROUPS[k].name])},{k:'t',label:'職稱（選填）',ph:'主委／副主委'}],{},o=>{setAcct(id,{role:'leader',group_key:o.g,title:o.t||''});return false});
  const c=document.querySelector('[data-x=cancel]');if(c)c.onclick=()=>{closeModal();PROFILES=null;render()}}
async function setAcct(id,patch){closeModal();try{await Cloud.updateProfile(id,patch);PROFILES=null;toast('已更新');render()}catch(e){toast(e.message);PROFILES=null;render()}}
async function toggleLock(g){try{await Cloud.setLock(g,!S.team.locked[g]);render()}catch(e){toast(e.message)}}
async function loadAudit(){const box=$('#auditBox');if(!box)return;try{const rows=await Cloud.audit(300);const lab=k=>({ann:'公告',task:'任務',person:'名冊',person_pii:'名冊聯絡資料','fin.entry':'財務收支','biz.honor':'榮耀榜',event:'活動',reg:'報名',claim:'請款','edu.course':'課程','org.recruit':'增員','info.post':'發文'}[k]||k||'帳號');
  box.innerHTML=table(['時間','成員','動作','資料','內容'],rows.map(r=>[new Date(r.at).toLocaleString('zh-TW',{hour12:false}),esc(r.actor_email||''),{insert:'新增',update:'修改',delete:'刪除'}[r.action]||r.action,esc(lab(r.kind)),`<span class="mute">${esc(JSON.stringify(r.new_data||r.old_data||{}).slice(0,80))}</span>`]),'沒有紀錄')}catch(e){box.innerHTML=`<div class="note warn">${esc(e.message)}</div>`}}
function moduleStat(k){const t=today(),m=ym();switch(k){
  case'edu':return`本月課程 ${S.edu.courses.filter(c=>c.date.startsWith(m)).length} 堂・抽籤 ${S.edu.draw.rows.length} 格`;
  case'biz':{const b=S.biz.months[m];return`本月榮耀榜 ${b&&(b.strong||[]).some(x=>x.dept)?'已填':'未填'}`}
  case'org':return`本月報聘 ${orgRecs('hire',m).length} 人・新秀財補 ${orgRecs('rookie',m).length} 人・活動 ${ORG_SESS.reduce((n,t)=>n+orgRecs(t,m).length,0)} 場`;
  case'fin':return seeFin()?`本月收支 ${S.fin.entries.filter(e=>e.date.startsWith(m)).length} 筆`:'財務資料僅限各組負責人與主管';
  case'info':{const s=typeof mobSum==='function'?mobSum(m):null;const eo=typeof maPending==='function'?maPending().length:0;return`本月貼文 ${S.info.posts.filter(p=>p.date.startsWith(m)).length} 則・已發 ${S.info.posts.filter(p=>p.date.startsWith(m)&&p.status==='已發文').length}${s&&s.p!=null?`・行動投保 ${s.p}%`:''}${eo?`・查核表待確認`:''}`}}return''}
/* 一件任務派給好幾組：每一組各有一筆，分開回報、分開核可。回傳新任務的 id */
function taskAdd(gs,o){return gs.map(group=>{const id=uid();S.tasks.push({status:'待辦',pri:'一般',owner:'',...o,id,group,created:today(),updated:Date.now()});return id})}
function taskOwnerOK(gs,owner){if(gs.length>1&&owner){toast('派給好幾組時，負責人請留空，由各組自己安排',4000);return false}return true}
const groupNames=gs=>gs.map(g=>GROUPS[g].name).join('、');
function editTask(id){const x=id?S.tasks.find(a=>a.id===id):{};form(id?'編輯任務':'交辦任務',[
  {k:'title',label:'任務內容',req:1},...(id?[{k:'group',label:'交辦組別',type:'select',opts:GK.map(k=>[k,GROUPS[k].name+'（'+pName(k)+'）']),half:1},{k:'owner',label:'負責人',half:1}]:[{k:'groups',label:'交辦組別（可以選好幾組）',type:'multi',opts:GK.map(k=>[k,GROUPS[k].name+'（'+pName(k)+'）']),req:1},{k:'owner',label:'負責人（只派一組時可填）'}]),
  {k:'due',label:'期限',type:'date',half:1},{k:'pri',label:'優先',type:'select',opts:['一般','急'],half:1},{k:'status',label:'狀態',type:'select',opts:['待辦','進行中','待核','完成','退回']},{k:'note',label:'說明',type:'textarea'}],x,o=>{
  if(id)Object.assign(x,o,{updated:Date.now()});else{const{groups,...r}=o;if(!taskOwnerOK(groups,r.owner))return false;taskAdd(groups,r);toast('已交辦給'+groupNames(groups))}log((id?'修改':'交辦')+'任務：'+o.title)},id?`<button class="btn danger-t" onclick="closeModal();delItem(S.tasks,'${id}')">刪除</button>`:'')}
function taskSet(id,s){const x=S.tasks.find(a=>a.id===id);x.status=s;x.updated=Date.now();log('任務「'+x.title+'」→ '+s);save();render()}
function taskReport(id){const x=S.tasks.find(a=>a.id===id);form('回報完成：'+x.title,[{k:'reply',label:'回報說明（選填）',type:'textarea'}],x,o=>{x.reply=o.reply;x.status='待核';x.updated=Date.now();log('回報任務「'+x.title+'」')})}
function editAnn(id){const a=id?S.announcements.find(x=>x.id===id):{date:today()};form(id?'編輯公告':'發布公告',[{k:'text',label:'公告內容',type:'textarea',req:1},{k:'date',label:'日期',type:'date',half:1},{k:'pin',label:'置頂',type:'select',opts:[['','否'],['1','是']],half:1}],{...a,pin:a.pin?'1':''},o=>{o.pin=!!o.pin;if(id)Object.assign(a,o);else S.announcements.push({id:uid(),...o});log('公告：'+o.text.slice(0,20))})}
function delItem(arr,id){confirmBox('確定刪除這一筆？',()=>{const i=arr.findIndex(x=>x.id===id);if(i>=0)arr.splice(i,1);log('刪除一筆資料')})}
function bossEdit(){modal(`<h2>單位主管設定</h2><label class="f"><span>稱呼</span><input id="b_n" value="${esc(S.team.bossName)}"></label><label class="f"><span>新密碼（不改請留空）</span><input id="b_p" type="password" autocomplete="new-password"></label><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="b_ok">儲存</button></div>`,m=>{m.querySelector('#b_ok').onclick=async()=>{S.team.bossName=m.querySelector('#b_n').value.trim();const p=m.querySelector('#b_p').value;if(p){if(p.length<4){toast('密碼至少 4 碼');return}S.team.bossHash=await hash(p)}log('修改主管設定');save();closeModal();render();toast('已儲存')}})}
function groupEdit(k){const g=S.team.groups[k];modal(`<h2>${GROUPS[k].name}</h2><div class="row2"><label class="f"><span>主委</span><input id="g_c" value="${esc(g.chair)}"></label><label class="f"><span>副主委</span><input id="g_v" value="${esc(g.vice)}"></label></div><label class="f"><span>${g.hash?'重設':'設定'}組別密碼（不改請留空）</span><input id="g_p" type="password" autocomplete="new-password"></label><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="g_ok">儲存</button></div>`,m=>{m.querySelector('#g_ok').onclick=async()=>{g.chair=m.querySelector('#g_c').value.trim();g.vice=m.querySelector('#g_v').value.trim();const p=m.querySelector('#g_p').value;if(p){if(p.length<4){toast('密碼至少 4 碼');return}g.hash=await hash(p)}log('設定 '+GROUPS[k].name+' 人事／密碼');save();closeModal();render();toast('已儲存')}})}

/* ========== 名冊 ========== */
function vRoster(){
  const ed=canRoster();const q=(TAB.rq||'').trim();const pii=seePII();
  const list=S.roster.filter(p=>!q||(p.name+(p.dept||'')+(p.rank||'')).includes(q));
  let h=ed?'':`<div class="note">名冊由最高管理員、教育訓練組、組織發展組維護${pii?'':'；聯絡資料僅限上述人員查看'}。</div>`;
  h+=`<div class="bar">${ed?`<button class="btn p" onclick="editPerson()">${I('plus',15)}新增</button><button class="btn" onclick="batchRoster()">批次貼上</button>`:''}<input class="search" placeholder="搜尋姓名／單位" value="${esc(q)}" oninput="TAB.rq=this.value;clearTimeout(window._rq);window._rq=setTimeout(()=>{render();const i=document.querySelector('.search');i.focus();i.setSelectionRange(i.value.length,i.value.length)},300)"><span class="sp"></span><span class="mute">共 ${S.roster.length} 人</span>${ROLE==='boss'||GROUPS[ROLE]?`<button class="btn sm" onclick="csv('名冊.csv',['姓名','職級','單位','到職日','排除抽籤'${pii?",'電話','備註'":''}],S.roster.map(p=>[p.name,p.rank,p.dept,p.join,p.ex?'是':''${pii?',p.phone,p.note':''}]))">匯出 Excel</button>`:''}</div>`;
  h+=table(['姓名','職級','單位／事業部','到職日','抽籤',...(pii?['電話','備註']:[]),''],list.map(p=>[`<b>${esc(p.name)}</b>`,esc(p.rank||''),esc(p.dept||''),esc(p.join||''),p.ex?'<span class="tag w">排除</span>':'',...(pii?[esc(p.phone||''),esc(p.note||'')]:[]),ed?`<button class="btn sm" onclick="editPerson('${p.id}')">編輯</button>`:'']),'名冊是空的');
  return h}
function editPerson(id){const p=id?S.roster.find(x=>x.id===id):{rank:'業務員'};form(id?'編輯成員':'新增成員',[{k:'name',label:'姓名',req:1,half:1},{k:'rank',label:'職級',type:'select',opts:RANKS,half:1},{k:'dept',label:'單位／事業部',half:1},{k:'join',label:'到職日',type:'date',half:1},{k:'phone',label:'電話（僅限名冊管理者可見）',type:'tel'},{k:'ex',label:'主持／記錄抽籤',type:'select',opts:[['','參加'],['1','排除']]},{k:'note',label:'備註（僅限名冊管理者可見）'}],{...p,ex:p.ex?'1':''},o=>{o.ex=!!o.ex;if(id)Object.assign(p,o);else S.roster.push({id:uid(),...o});log((id?'修改':'新增')+'名冊：'+o.name)},id?`<button class="btn danger-t" onclick="closeModal();delItem(S.roster,'${id}')">刪除</button>`:'')}
function batchRoster(){modal(`<h2>批次貼上名冊</h2><p class="mute">一行一人：「姓名 職級 單位」，用空白、逗號或 Tab 分隔。重複姓名會略過。</p><textarea id="br" rows="10"></textarea><label class="f" style="margin-top:8px"><span>沒寫職級時預設</span><select id="brk">${RANKS.map(r=>`<option${r==='業務員'?' selected':''}>${r}</option>`).join('')}</select></label><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="bok">匯入</button></div>`,m=>{m.querySelector('#bok').onclick=()=>{const def=m.querySelector('#brk').value;let n=0,sk=0;for(const line of splitLines(m.querySelector('#br').value)){const parts=line.split(/[\s,，、;；\t]+/).filter(Boolean);const name=parts[0];if(!name||S.roster.some(p=>p.name===name)){sk++;continue}let rank=def,dept='';for(const x of parts.slice(1)){if(RANKS.includes(x))rank=x;else dept=dept?dept+' '+x:x}S.roster.push({id:uid(),name,rank,dept});n++}log('批次匯入名冊 '+n+' 人');save();closeModal();render();toast(`新增 ${n} 人${sk?'，略過 '+sk:''}`)}})}

/* ========== 教育訓練組 ========== */
function vEdu(){
  const ed=can('edu');const lead=ROLE==='boss'||!!GROUPS[ROLE];
  const list0=[['courses','月課表'],['line','LINE 通知'],['plan','年度預排'],['draw','主持／記錄'],['duty','值星表'],...(lead?[['daily','每日學習'],['hours','授課時數認證']]:[]),['reg','課程報名'],['calset','課表設定']];
  const tab=list0.some(x=>x[0]===TAB.edu)?TAB.edu:'courses';TAB.edu=tab;
  let h=personaHead('edu')+lockNote('edu')+tabs('edu',list0,'courses');
  if(tab==='courses'||tab==='line'){
    const m=TAB.eduM||ym();
    h+=`<div class="calhero"><div><div class="en-k">${m.slice(0,4)} · COURSE CALENDAR</div><h2>${+m.slice(5)} 月課程行事曆</h2><div class="bar" style="margin:10px 0 0"><button class="btn sm" aria-label="上個月" onclick="TAB.eduM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" value="${m}" onchange="TAB.eduM=this.value;render()"><button class="btn sm" aria-label="下個月" onclick="TAB.eduM=shiftM('${m}',1);render()">${I('right',16)}</button><button class="btn" onclick="calPreview('${m}')">預覽圖檔</button><button class="btn p" onclick="calImage('${m}')">下載 PNG</button><button class="btn" onclick="calZipYear('${m.slice(0,4)}')">全年 12 張（ZIP）</button><button class="btn" onclick="printCourses('${m}')">列印</button></div></div></div>`;
    if(tab==='courses'&&ed)h+=gcalOn()?`<div class="bar"><span class="gdot" style="--gc:#4C6E9E"></span><span class="mute">${gcalStatus()}</span><span class="sp"></span><button class="btn sm" onclick="gcalSyncMonth('${m}')">同步本月到 Google</button><button class="btn sm" onclick="gcalSyncYear('${m.slice(0,4)}')">同步全年</button></div>`:ROLE==='boss'?`<div class="bar"><span class="mute">課程可以自動同步到 Google 行事曆</span><button class="btn sm gold" onclick="gcalSetup()">連結 Google 行事曆</button></div>`:'';
    h+=tab==='courses'?calEditor(m,ed):lineView(m);
  }
  if(tab==='daily')h+=dyView();
  if(tab==='plan')h+=planView(ed);
  if(tab==='draw'){
    const d=S.edu.draw;const rows=d.rows.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.type.localeCompare(b.type));
    const pool=S.roster.filter(p=>!p.ex);const cnt={};rows.forEach(r=>{if(r.name)cnt[r.name]=(cnt[r.name]||0)+1});
    if(ed)h+=`<div class="card" style="margin-bottom:16px"><h3><span class="ttl">抽籤設定</span></h3><div class="bar" style="margin:0">年度 <input type="number" style="width:90px" value="${d.year}" onchange="S.edu.draw.year=+this.value;save()"> 主持人每週 <select onchange="S.edu.draw.hostWd=+this.value;save()">${[1,2,3,4,5].map(i=>`<option value="${i}"${d.hostWd==i?' selected':''}>週${WD[i]}</option>`).join('')}</select> 記錄每月第一個 <select onchange="S.edu.draw.recWd=+this.value;save()">${[1,2,3,4,5].map(i=>`<option value="${i}"${d.recWd==i?' selected':''}>週${WD[i]}</option>`).join('')}</select> 同一人至少間隔 <input type="number" style="width:70px" value="${d.gap}" onchange="S.edu.draw.gap=+this.value;save()"> 場</div>
    <p class="mute">名單＝名冊中沒有勾「排除」的人（目前 ${pool.length} 人）。「年度預排」裡設定的不上課日期會自動跳過。勾「鎖定」的格子重抽時不會被換掉。</p><div class="bar" style="margin:0"><button class="btn p" onclick="drawAll()">${rows.length?'重新抽全年（保留鎖定）':'抽全年籤'}</button><button class="btn" onclick="exportDraw()">匯出 Excel</button><button class="btn" onclick="printDraw()">列印</button></div></div>`;
    h+=table(['日期','類別','擔任','鎖定','完成',''],rows.map(r=>[fmtD(r.date),r.type==='主持'?'<span class="tag">主持</span>':'<span class="tag gold">記錄</span>',`<b>${esc(r.name||'—')}</b>${r.name&&ed?` <span class="mute">(${cnt[r.name]})</span>`:''}`,ed?`<input type="checkbox" class="cb" aria-label="鎖定" ${r.lock?'checked':''} onchange="drawLock('${r.id}',this.checked)">`:(r.lock?'鎖定':''),ed?`<input type="checkbox" class="cb" aria-label="完成" ${r.done?'checked':''} onchange="drawDone('${r.id}',this.checked)">`:(r.done?'✓':''),ed&&!r.lock?`<button class="btn sm" onclick="redraw('${r.id}')">重抽</button> <button class="btn sm" onclick="drawPick('${r.id}')">指定</button>`:'']),'還沒有抽籤');
  }
  if(tab==='duty')h+=dutyView(ed);
  if(tab==='hours')h+=certView(ed);
  if(tab==='calset')h+=calSettings(ed);
  if(tab==='reg'){h+=`<div class="note">課程報名和活動共用同一套報名系統。在這裡開的課，主辦組別會是教育訓練組。Google 試算表同步：<b>尚未串接</b>。</div>`+eventList('edu')}
  return h}
function dutyView(ed){const d=S.edu.duty;const rows=(d.rows||[]).slice().sort((a,b)=>a.date.localeCompare(b.date));
  let h='';
  if(ed)h+=`<div class="card" style="margin-bottom:16px"><h3><span class="ttl">值星設定</span></h3><div class="bar" style="margin:0">年度 <input type="number" style="width:90px" value="${d.year}" onchange="S.edu.duty.year=+this.value;save()"> 每週 <select onchange="S.edu.duty.wd=+this.value;save()">${[1,2,3,4,5].map(i=>`<option value="${i}"${d.wd==i?' selected':''}>週${WD[i]}</option>`).join('')}</select> 起算</div>
  <label class="f" style="margin-top:12px"><span>值星名單（一行一位，依順序輪流；值星和主持／記錄是分開的兩份名單）</span><textarea id="dutyMembers" rows="5">${esc((d.members||[]).join('\n'))}</textarea></label>
  <div class="bar" style="margin:0"><button class="btn" onclick="S.edu.duty.members=splitLines($('#dutyMembers').value);save();toast('名單已儲存')">儲存名單</button><button class="btn" onclick="$('#dutyMembers').value=S.roster.filter(p=>!p.ex).map(p=>p.name).join('\\n')">從名冊帶入</button><button class="btn p" onclick="genDuty()">${rows.length?'重新排全年值星':'排全年值星'}</button><span class="sp"></span><button class="btn" onclick="exportDuty()">匯出 Excel</button><button class="btn" onclick="printDuty()">列印</button></div></div>`;
  h+=table(['週次（起）','值星',''],rows.map(r=>[fmtD(r.date),`<b>${esc(r.name||'—')}</b>`,ed?`<button class="btn sm" onclick="dutyPick('${r.id}')">換人</button>`:'']),'還沒有排值星表');
  return h}
function genDuty(){const d=S.edu.duty;const ms=splitLines(($('#dutyMembers')||{}).value||'');if(ms.length)d.members=ms;if(!d.members||!d.members.length){toast('請先填值星名單');return}
  const go2=()=>{const rows=[];let i=0;for(let dt=new Date(d.year,0,1);dt.getFullYear()===d.year;dt.setDate(dt.getDate()+1)){if(dt.getDay()===d.wd){rows.push({id:uid(),date:iso(dt),name:d.members[i%d.members.length]});i++}}d.rows=rows;log('排 '+d.year+' 全年值星 '+rows.length+' 週');save();render();toast('已排 '+rows.length+' 週')};
  if((d.rows||[]).length)confirmBox('重新排會覆蓋目前的值星表，確定？',go2);else go2()}
function dutyPick(id){const r=S.edu.duty.rows.find(x=>x.id===id);form('值星 '+fmtD(r.date),[{k:'name',label:'值星',list:[...(S.edu.duty.members||[]),...S.roster.map(p=>p.name)]}],r,o=>{log(`值星 ${r.date}：${r.name}→${o.name}`);r.name=o.name})}
function exportDuty(){csv('值星表_'+S.edu.duty.year+'.csv',['週次起日','星期','值星'],S.edu.duty.rows.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(r=>[r.date,wd(r.date),r.name]))}
function printDuty(){const rows=S.edu.duty.rows.slice().sort((a,b)=>a.date.localeCompare(b.date));printHTML('值星表',`<h1>花蓮業務中心 ${S.edu.duty.year} 年 值星表</h1><div class="m">教育訓練組</div><table><tr><th>週次（起）</th><th>值星</th><th>週次（起）</th><th>值星</th></tr>${Array.from({length:Math.ceil(rows.length/2)},(_,i)=>{const a=rows[i],b=rows[i+Math.ceil(rows.length/2)];return`<tr><td>${fmtD(a.date)}</td><td>${esc(a.name)}</td><td>${b?fmtD(b.date):''}</td><td>${b?esc(b.name):''}</td></tr>`}).join('')}</table>`)}
function planView(ed){const P=S.edu.plan;const y=TAB.planY||new Date().getFullYear()+(new Date().getMonth()>=10?1:0);
  let h=`<div class="note">先建立「固定課程規則」（例如：每週一 09:00 早會課），再設定不上課的日期，按「預覽」看會排出哪些課，確認後才寫入月課表。規則與假日都由你設定，系統不會自己假設。</div>`;
  h+=`<div class="grid g2" style="margin-bottom:16px"><div class="card"><h3><span class="ttl">課程規則</span><span class="sp"></span>${ed?`<button class="btn sm p" onclick="editRule()">${I('plus',14)}新增規則</button>`:''}</h3>${(P.rules||[]).length?(P.rules||[]).map(r=>`<div class="row"><span class="grow"><b>${esc(r.topic||'（未定主題）')}</b><br><span class="mute">${ruleText(r)}${r.teacher?'・'+esc(r.teacher):''}${r.place?'・'+esc(r.place):''}</span></span>${ed?`<button class="btn sm" onclick="editRule('${r.id}')">編輯</button>`:''}</div>`).join(''):'<div class="empty-s">還沒有規則</div>'}</div>
  <div class="card"><h3><span class="ttl">不上課日期</span></h3><p class="mute" style="margin-top:0">一行一個日期（例：${y}-02-16），國定假日、中心活動日等請自行填入。</p><textarea id="planEx" rows="6" ${ed?'':'disabled'}>${esc((P.exclude||[]).join('\n'))}</textarea>${ed?`<div style="margin-top:8px"><button class="btn" onclick="savePlanEx()">儲存日期</button></div>`:''}</div></div>`;
  h+=`<div class="bar">預排年度 <input type="number" style="width:90px" value="${y}" onchange="TAB.planY=+this.value;TAB.planPrev=null;render()"><button class="btn" onclick="TAB.planPrev=planPreview(${y});render()">預覽</button>${ed&&TAB.planPrev&&TAB.planPrev.length?`<button class="btn p" onclick="applyPlan()">寫入月課表（${TAB.planPrev.filter(x=>!x.exists).length} 堂）</button>`:''}</div>`;
  if(TAB.planPrev)h+=table(['日期','時間','主題','講師','狀態'],TAB.planPrev.map(x=>[fmtD(x.date),esc(x.time||''),esc(x.topic),esc(x.teacher||''),x.exists?'<span class="tag">已在課表</span>':x.deleted?'<span class="tag w">之前刪除過，略過</span>':'<span class="tag ok">新增</span>']),'這些規則在這一年沒有排出任何課');
  return h}
function ruleText(r){const ws=(r.wds||[]).map(i=>'週'+WD[i]).join('、');const nth={every:'每週',1:'每月第 1 個',2:'每月第 2 個',3:'每月第 3 個',4:'每月第 4 個',last:'每月最後一個'}[r.nth||'every'];const ms=(r.months||[]).length&&(r.months||[]).length<12?`（${r.months.join('、')} 月）`:'';return`${nth}${ws} ${r.time||''}${ms}`}
function editRule(id){const P=S.edu.plan;P.rules=P.rules||[];const r=id?P.rules.find(x=>x.id===id):{nth:'every',wds:[1],time:'09:00',hours:1,months:[]};
  form(id?'編輯課程規則':'新增課程規則',[{k:'topic',label:'課程主題',req:1},{k:'nth',label:'頻率',type:'select',opts:[['every','每週'],['1','每月第 1 個'],['2','每月第 2 個'],['3','每月第 3 個'],['4','每月第 4 個'],['last','每月最後一個']],half:1},{k:'wd',label:'星期',type:'select',opts:[1,2,3,4,5,6,0].map(i=>[i,'週'+WD[i]]),half:1},{k:'time',label:'時間',type:'time',half:1},{k:'hours',label:'時數',type:'number',half:1},{k:'teacher',label:'講師（可留空）',half:1},{k:'place',label:'地點',half:1},{k:'months',label:'只排這些月份（逗號分隔，留空＝全年）',ph:'例如：1,2,3'}],{...r,wd:(r.wds||[1])[0],months:(r.months||[]).join(',')},o=>{const v={topic:o.topic,nth:o.nth,wds:[+o.wd],time:o.time,hours:o.hours||1,teacher:o.teacher,place:o.place,months:String(o.months||'').split(/[,，、\s]+/).map(Number).filter(n=>n>=1&&n<=12)};if(id)Object.assign(r,v);else P.rules.push({id:uid(),...v});TAB.planPrev=null;log((id?'修改':'新增')+'課程規則：'+o.topic)},id?`<button class="btn danger-t" onclick="closeModal();confirmBox('刪除這條規則？已寫入課表的課程不會被刪除。',()=>{S.edu.plan.rules=S.edu.plan.rules.filter(x=>x.id!=='${id}');TAB.planPrev=null})">刪除</button>`:'')}
function savePlanEx(){const v=splitLines($('#planEx').value);const bad=v.filter(s=>!/^\d{4}-\d{2}-\d{2}$/.test(s));if(bad.length){toast('日期格式要像 2027-02-16：'+bad[0]);return}S.edu.plan.exclude=[...new Set(v)].sort();log('更新不上課日期 '+v.length+' 天');save();TAB.planPrev=null;render();toast('已儲存')}
function planDates(r,y){const out=[];const ms=(r.months||[]).length?r.months:[1,2,3,4,5,6,7,8,9,10,11,12];const w=(r.wds||[1])[0];
  for(const mo of ms){const days=[];for(let dt=new Date(y,mo-1,1);dt.getMonth()===mo-1;dt.setDate(dt.getDate()+1))if(dt.getDay()===w)days.push(iso(dt));
    if((r.nth||'every')==='every')out.push(...days);else if(r.nth==='last'){if(days.length)out.push(days[days.length-1])}else{const d=days[+r.nth-1];if(d)out.push(d)}}
  return out}
function planPreview(y){const P=S.edu.plan;const ex=calExclude();const del=new Set(P.deleted||[]);const out=[];
  for(const r of P.rules||[])for(const d of planDates(r,y)){if(ex.has(d))continue;const key=r.id+'|'+d;out.push({key,date:d,time:r.time,topic:r.topic,teacher:r.teacher,place:r.place,hours:r.hours,exists:S.edu.courses.some(c=>c.planKey===key),deleted:del.has(key)})}
  return out.sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))}
function applyPlan(){const add=(TAB.planPrev||[]).filter(x=>!x.exists&&!x.deleted);for(const x of add)S.edu.courses.push({id:uid(),date:x.date,time:x.time,topic:x.topic,teacher:x.teacher,place:x.place,hours:x.hours,status:'正常',src:'預排',planKey:x.key});log('年度預排寫入 '+add.length+' 堂');save();TAB.planPrev=null;render();toast('已寫入 '+add.length+' 堂課')}
async function courseImage(m){const l=S.edu.courses.filter(c=>c.date.startsWith(m)&&c.status!=='已取消').sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
  if(!l.length){toast('這個月沒有課程');return}
  const W=1080,pad=64,rowH=118;const H=330+l.length*rowH+130;const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const F='"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  g.fillStyle='#F6F2EB';g.fillRect(0,0,W,H);g.fillStyle='#244B43';g.fillRect(0,0,W,250);
  g.strokeStyle='rgba(198,175,137,.45)';g.lineWidth=2;g.beginPath();g.arc(W-60,40,190,0,Math.PI*2);g.stroke();
  g.fillStyle='#C6AF89';g.font=`500 26px ${F}`;g.fillText('花蓮業務中心 · LEARNING STUDIO',pad,82);
  g.fillStyle='#F6F2EB';g.font=`700 64px ${F}`;g.fillText(`${+m.slice(5)} 月課程表`,pad,170);g.font=`400 28px ${F}`;g.fillStyle='rgba(246,242,235,.8)';g.fillText(`${m.slice(0,4)} 年・共 ${l.length} 堂`,pad,218);
  let y=300;for(const x of l){g.fillStyle='#FFFFFF';rr(g,pad,y,W-pad*2,rowH-16,18);g.fill();g.fillStyle='#A67D5D';rr(g,pad,y,10,rowH-16,5);g.fill();
    g.fillStyle='#34332F';g.font=`700 34px ${F}`;g.fillText(`${+x.date.slice(5,7)}/${+x.date.slice(8)}`,pad+36,y+50);g.font=`400 24px ${F}`;g.fillStyle='#71665B';g.fillText(`週${wd(x.date)} ${x.time||''}`,pad+36,y+84);
    g.fillStyle='#34332F';g.font=`700 32px ${F}`;g.fillText(fit(g,x.topic,W-pad*2-260),pad+230,y+50);g.font=`400 24px ${F}`;g.fillStyle='#71665B';g.fillText(fit(g,[x.teacher,x.ttl,x.place].filter(Boolean).join('・'),W-pad*2-260),pad+230,y+84);y+=rowH}
  g.fillStyle='#71665B';g.font=`400 24px ${F}`;g.fillText('歡迎夥伴準時出席・教育訓練組',pad,H-60);
  const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));const name=`${m}_月課表.png`;
  try{const file=new File([blob],name,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[file]})&&/Mobi|Android|iPhone/i.test(navigator.userAgent)){await navigator.share({files:[file],title:name});return}}catch(e){}
  dl(name,blob);toast('已下載課表圖片，可傳到 LINE')}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function fit(g,t,w){t=String(t||'');if(g.measureText(t).width<=w)return t;while(t.length&&g.measureText(t+'…').width>w)t=t.slice(0,-1);return t+'…'}
function shiftM(m,n){const d=new Date(m+'-01T00:00');d.setMonth(d.getMonth()+n);return iso(d).slice(0,7)}
function editCourse(id){const c=id?S.edu.courses.find(x=>x.id===id):{date:(TAB.eduM||ym())+'-01',time:'09:00',hours:1,status:'正常'};form(id?'編輯課程':'排課',[{k:'date',label:'日期',type:'date',req:1,half:1},{k:'time',label:'時間',type:'time',half:1},{k:'topic',label:'課程主題',req:1},{k:'teacher',label:'講師',half:1},{k:'ttl',label:'講師職稱',half:1},{k:'place',label:'地點',half:1},{k:'hours',label:'時數',type:'number',half:1},{k:'cat',label:'類別',type:'select',opts:CAL_CATS.map(x=>[x[0],x[1]]),half:1},{k:'status',label:'狀態',type:'select',opts:['正常','已取消'],half:1},{k:'host',label:'主持',half:1,list:calCfg().hosts},{k:'venue',label:'主場',half:1,list:calCfg().venues}],c,o=>{if(id)Object.assign(c,o);else S.edu.courses.push({id:uid(),...o});log((id?'修改':'新增')+'課程：'+o.topic)},id?`<button class="btn danger-t" onclick="closeModal();delCourse('${id}')">刪除</button>`:'')}
function delCourse(id){confirmBox('確定刪除這堂課？',()=>{const c=S.edu.courses.find(x=>x.id===id);if(c&&c.planKey){S.edu.plan.deleted=[...(S.edu.plan.deleted||[]),c.planKey]}S.edu.courses=S.edu.courses.filter(x=>x.id!==id);log('刪除課程')})}
function courseText(m){const l=S.edu.courses.filter(c=>c.date.startsWith(m)&&c.status!=='已取消').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));return`【花蓮業務中心 ${+m.slice(5)}月課表】\n`+l.map(c=>`${fmtD(c.date)} ${c.time||''}\n${c.topic}｜${c.teacher||''}${c.ttl?' '+c.ttl:''}${c.place?'｜'+c.place:''}`).join('\n\n')+'\n\n歡迎夥伴準時出席'}
function printCourses(m){const l=S.edu.courses.filter(c=>c.date.startsWith(m)&&c.status!=='已取消').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));printHTML(m+' 月課表',`<div style="border-top:8px solid #34332F;padding-top:10px"><h1>花蓮業務中心　${m.slice(0,4)} 年 ${+m.slice(5)} 月課表</h1><div class="m">教育訓練組 製表</div><table><tr><th>日期</th><th>時間</th><th>課程主題</th><th>講師</th><th>地點</th></tr>${l.map(c=>`<tr><td>${fmtD(c.date)}</td><td>${esc(c.time||'')}</td><td><b>${esc(c.topic)}</b></td><td>${esc(c.teacher||'')} ${esc(c.ttl||'')}</td><td>${esc(c.place||'')}</td></tr>`).join('')||'<tr><td colspan=5>本月無課程</td></tr>'}</table></div>`)}
function printCert(name,y){const l=S.edu.courses.filter(c=>c.date.startsWith(y)&&c.teacher===name&&c.status!=='已取消').sort((a,b)=>a.date.localeCompare(b.date));const tot=l.reduce((s,c)=>s+(+c.hours||0),0);printHTML('講師時數證明',`<div style="text-align:center;margin-top:10mm"><h1 style="font-size:26pt;letter-spacing:.3em">講師授課時數證明</h1></div><p style="font-size:13pt;line-height:2;margin:12mm 0 6mm">茲證明 <b style="font-size:16pt">${esc(name)}</b> 於 ${y} 年度擔任花蓮業務中心內部訓練講師，共授課 <b>${l.length}</b> 堂，合計 <b>${tot}</b> 小時，明細如下：</p><table><tr><th>日期</th><th>課程主題</th><th class="n">時數</th></tr>${l.map(c=>`<tr><td>${c.date}</td><td>${esc(c.topic)}</td><td class="n">${c.hours||''}</td></tr>`).join('')}</table><div style="margin-top:20mm;display:flex;justify-content:space-between;font-size:13pt"><span>教育訓練組</span><span>花蓮業務中心　單位主管</span></div><p style="text-align:center;margin-top:14mm">${rocDate()}</p>`)}
function drawDates(){const d=S.edu.draw,y=d.year,out=[];const ex=calExclude();for(let dt=new Date(y,0,1);dt.getFullYear()===y;dt.setDate(dt.getDate()+1)){const s=iso(dt);if(dt.getDay()===d.hostWd&&!ex.has(s))out.push({date:s,type:'主持'})}for(let mo=0;mo<12;mo++){const dt=new Date(y,mo,1);while(dt.getDay()!==d.recWd||ex.has(iso(dt)))dt.setDate(dt.getDate()+1);if(dt.getMonth()===mo)out.push({date:iso(dt),type:'記錄'})}return out.sort((a,b)=>a.date.localeCompare(b.date))}
function pickName(rows,idx,exclude){const pool=S.roster.filter(p=>!p.ex).map(p=>p.name);if(!pool.length)return'';const gap=S.edu.draw.gap||0;const cnt={};pool.forEach(n=>cnt[n]=0);rows.forEach((r,i)=>{if(i!==idx&&r.name&&cnt[r.name]!=null)cnt[r.name]++});
  for(let g=gap;g>=0;g--){const near=new Set();rows.forEach((r,i)=>{if(i!==idx&&r.name&&Math.abs(i-idx)<=g)near.add(r.name)});let c=pool.filter(n=>n!==exclude&&!near.has(n));if(!c.length)continue;const mn=Math.min(...c.map(n=>cnt[n]));c=c.filter(n=>cnt[n]===mn);return c[Math.floor(Math.random()*c.length)]}
  return pool[Math.floor(Math.random()*pool.length)]}
function drawAll(){if(!S.roster.filter(p=>!p.ex).length){toast('名冊是空的，請先建立名冊');return}
  const go2=()=>{const keep=new Map(S.edu.draw.rows.filter(r=>r.lock).map(r=>[r.date+'|'+r.type,r]));
    const rows=drawDates().map(r=>keep.get(r.date+'|'+r.type)||{id:uid(),...r,name:'',done:false});
    for(const r of keep.values())if(!rows.includes(r))rows.push(r);rows.sort((a,b)=>a.date.localeCompare(b.date)||a.type.localeCompare(b.type));
    rows.forEach((r,i)=>{if(!r.lock)r.name=pickName(rows,i)});S.edu.draw.rows=rows;log('抽 '+S.edu.draw.year+' 全年主持／記錄籤（保留鎖定 '+keep.size+' 格）');save();render();toast('已抽完 '+rows.length+' 格')};
  if(S.edu.draw.rows.length)confirmBox('重新抽籤會換掉沒有鎖定的格子，確定？',go2);else go2()}
function calExclude(){return new Set([...(S.edu.plan.exclude||[]),...Object.keys(calHolidays())])}
function drawLock(id,v){S.edu.draw.rows.find(x=>x.id===id).lock=v;save();render()}
function drawSorted(){return S.edu.draw.rows.sort((a,b)=>a.date.localeCompare(b.date)||a.type.localeCompare(b.type))}
function redraw(id){const rows=drawSorted();const i=rows.findIndex(r=>r.id===id);const old=rows[i].name;rows[i].name=pickName(rows,i,old);log(`重抽 ${rows[i].date}${rows[i].type}：${old}→${rows[i].name}`);save();render()}
function drawPick(id){const r=S.edu.draw.rows.find(x=>x.id===id);form('指定 '+fmtD(r.date)+r.type,[{k:'name',label:'擔任人',type:'select',opts:['',...S.roster.map(p=>p.name)]}],r,o=>{log(`指定 ${r.date}${r.type}：${o.name}`);r.name=o.name})}
function drawDone(id,v){S.edu.draw.rows.find(x=>x.id===id).done=v;save()}
function exportDraw(){csv('主持記錄_'+S.edu.draw.year+'.csv',['日期','星期','類別','擔任','完成'],drawSorted().map(r=>[r.date,wd(r.date),r.type,r.name,r.done?'是':'']))}
function printDraw(){printHTML('主持記錄表',`<h1>花蓮業務中心 ${S.edu.draw.year} 年 主持人／記錄表</h1><div class="m">教育訓練組</div><table><tr><th>日期</th><th>類別</th><th>擔任</th><th>完成</th></tr>${drawSorted().map(r=>`<tr><td>${fmtD(r.date)}</td><td>${r.type}</td><td>${esc(r.name)}</td><td>${r.done?'✓':''}</td></tr>`).join('')}</table>`)}

/* ========== 業務推動組 ========== */
function vBiz(){
  const ed=can('biz');const lead=ROLE==='boss'||!!GROUPS[ROLE];
  let h=personaHead('biz')+lockNote('biz')+tabs('biz',[['honor','三強三傑榮耀榜'],['poster','例會海報與頒獎'],['events','活動與文件'],['claims','請款單'],['lottery','抽獎']],'honor');const tab=TAB.biz||'honor';
  if(tab==='honor'){
    const m=TAB.bizM||ym();const b=S.biz.months[m]||{};const st=b.strong||[],el=b.elite||[],kg=b.kings||{};
    h+=`<div class="bar"><button class="btn sm" onclick="TAB.bizM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" value="${m}" onchange="TAB.bizM=this.value;render()"><button class="btn sm" onclick="TAB.bizM=shiftM('${m}',1);render()">${I('right',16)}</button>${b.st?`<span class="tag ${b.st==='已公布'?'ok':b.st==='已核對'?'gold':''}">${esc(b.st)}</span>`:''}${ed?`<button class="btn p" onclick="editHonor('${m}')">編輯</button><button class="btn" onclick="pasteHonor('${m}')">貼上業績表自動排名</button><select onchange="setHonorSt('${m}',this.value)"><option value="">狀態…</option>${['草稿','已核對','已公布'].map(s=>`<option${b.st===s?' selected':''}>${s}</option>`).join('')}</select>`:''}<span class="sp"></span>${lead?`<button class="btn gold" onclick="printAwards('${m}')">列印獎狀</button><button class="btn" onclick="copy(honorText('${m}'))">複製 LINE 賀報</button>`:''}</div>`;
    if(CLOUD&&ed)h+=`<p class="mute">狀態設為「已公布」後，一般成員才看得到這個月的榮耀榜。</p>`;
    const medal=[1,2,3].map(n=>`<span class="medal m${n}">${n}</span>`);
    h+=`<div class="grid g2"><div class="card gold-b"><h3><span class="ttl">三強（事業部）</span></h3>${[0,1,2].map(i=>`<div class="rank"><span>${medal[i]}</span><b>${esc(st[i]?.dept||'—')}</b><span class="mute">${esc(st[i]?.leader||'')}</span><b>${esc(st[i]?.score||'')}</b></div>`).join('')}</div>
    <div class="card gold-b"><h3><span class="ttl">三傑（個人）</span></h3>${[0,1,2].map(i=>`<div class="rank"><span>${medal[i]}</span><b>${esc(el[i]?.name||'—')}</b><span class="mute">${esc(el[i]?.unit||'')}</span><b>${esc(el[i]?.score||'')}</b></div>`).join('')}</div></div>
    <div class="kgrid" style="margin-top:14px">${[['case','件數王'],['prem','保費王'],['recruit','增員王']].map(([k,t])=>`<div class="kpi g"><div class="l">${t}</div><div class="v sm">${esc(kg[k]?.name||'—')}</div><div class="s">${esc(kg[k]?.val||'')}</div></div>`).join('')}</div>`;
  }
  if(tab==='poster')h+=ptView(TAB.ptM||ptCurM());
  if(tab==='events')h+=`<div class="note">活動的企劃書、結案報告、業務連繫單、請款單都在活動裡面：點進活動往下捲到「活動文件」。</div>`+eventList('biz');
  if(tab==='claims')h+=clmView(can('biz')||can('org'));
  if(tab==='lottery'){
    if(ed)h+=`<div class="card"><h3><span class="ttl">現場抽獎</span></h3><label class="f"><span>抽獎名單（一行一人；留空就用名冊全體）</span><textarea id="lt" rows="5">${esc(TAB.lt||'')}</textarea></label><div class="bar"><span>獎項</span><input id="lp" style="width:160px" value="${esc(TAB.lp||'')}"><span>抽</span><input id="ln" type="number" style="width:70px" value="${TAB.ln||1}"><span>人</span><label class="inl"><input id="lr" type="checkbox" class="cb" checked>排除已中獎</label><button class="btn gold" onclick="doLottery()">開始抽獎</button></div><div id="lres"></div></div>`;
    h+=`<div style="margin-top:14px">`+table(['時間','獎項','得獎者'],S.biz.lottery.slice().reverse().map(l=>[new Date(l.t).toLocaleString('zh-TW',{hour12:false}),esc(l.prize),esc(l.names.join('、'))]),'還沒有抽獎紀錄')+`</div>`+(S.biz.lottery.length&&ed?`<div style="margin-top:8px"><button class="btn sm danger-t" onclick="confirmBox('清除全部抽獎紀錄？',()=>{S.biz.lottery=[]})">清除紀錄</button></div>`:'');
  }
  return h}
function setHonorSt(m,v){if(!v)return;const b=S.biz.months[m]=S.biz.months[m]||{strong:[],elite:[],kings:{}};b.st=v;log(m+' 榮耀榜 → '+v);save();render()}
function editHonor(m){const b=S.biz.months[m]||{strong:[{},{},{}],elite:[{},{},{}],kings:{}};const st=b.strong||[],el=b.elite||[],kg=b.kings||{};
  const F=[];const d={};[0,1,2].forEach(i=>{F.push({k:'sd'+i,label:`三強第${i+1}名 事業部`,half:1},{k:'sl'+i,label:'主管｜成績',half:1});d['sd'+i]=st[i]?.dept||'';d['sl'+i]=[st[i]?.leader,st[i]?.score].filter(Boolean).join('｜')});
  [0,1,2].forEach(i=>{F.push({k:'en'+i,label:`三傑第${i+1}名 姓名`,half:1},{k:'eu'+i,label:'單位｜成績',half:1});d['en'+i]=el[i]?.name||'';d['eu'+i]=[el[i]?.unit,el[i]?.score].filter(Boolean).join('｜')});
  [['case','件數王'],['prem','保費王'],['recruit','增員王']].forEach(([k,t])=>{F.push({k:'kn'+k,label:t,half:1},{k:'kv'+k,label:'成績',half:1});d['kn'+k]=kg[k]?.name||'';d['kv'+k]=kg[k]?.val||''});
  form(m+' 榮耀榜',F,d,o=>{const sp=s=>String(s||'').split(/[｜|]/).map(x=>x.trim());S.biz.months[m]={st:b.st||'草稿',strong:[0,1,2].map(i=>{const[a,b2]=sp(o['sl'+i]);return{dept:o['sd'+i],leader:a||'',score:b2||''}}),elite:[0,1,2].map(i=>{const[a,b2]=sp(o['eu'+i]);return{name:o['en'+i],unit:a||'',score:b2||''}}),kings:Object.fromEntries(['case','prem','recruit'].map(k=>[k,{name:o['kn'+k],val:o['kv'+k]}]))};log('更新 '+m+' 榮耀榜')})}
function pasteHonor(m){modal(`<h2>貼上業績表自動排名</h2><p class="mute">一行一筆：「名稱 單位 成績」，最後一個數字當成績，由高到低取前三名。套用後狀態為「草稿」，請核對後再改「已核對」。</p><select id="ph_t"><option value="elite">個人 → 三傑</option><option value="strong">事業部 → 三強</option></select><textarea id="ph" rows="9" style="margin-top:8px"></textarea><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="phok">套用到本月</button></div>`,mm=>{mm.querySelector('#phok').onclick=()=>{const tp=mm.querySelector('#ph_t').value;const rows=splitLines(mm.querySelector('#ph').value).map(l=>{const nums=l.match(/[\d,]+(\.\d+)?/g)||[];const last=nums.length?nums[nums.length-1]:'';const v=+last.replace(/,/g,'');const parts=l.replace(last,'').split(/[\s,\t]+/).filter(Boolean);return{name:parts[0]||'',unit:parts.slice(1).join(' '),v,score:last}}).filter(r=>r.name&&r.v).sort((a,b)=>b.v-a.v).slice(0,3);if(!rows.length){toast('沒有讀到資料');return}const b=S.biz.months[m]=S.biz.months[m]||{strong:[],elite:[],kings:{}};b.st='草稿';if(tp==='elite')b.elite=rows.map(r=>({name:r.name,unit:r.unit,score:r.score}));else b.strong=rows.map(r=>({dept:r.name,leader:r.unit,score:r.score}));log('貼上業績表更新 '+m);save();closeModal();render();toast('已套用前三名（草稿）')}})}
function honorText(m){const b=S.biz.months[m]||{};const md=['🥇','🥈','🥉'];const kg=b.kings||{};return`🏆 花蓮業務中心 ${+m.slice(5)}月榮耀榜 🏆\n\n【三強・事業部】\n${(b.strong||[]).map((x,i)=>x.dept?`${md[i]} ${x.dept}${x.leader?'（'+x.leader+'）':''} ${x.score||''}`:'').filter(Boolean).join('\n')}\n\n【三傑・個人】\n${(b.elite||[]).map((x,i)=>x.name?`${md[i]} ${x.name}${x.unit?'（'+x.unit+'）':''} ${x.score||''}`:'').filter(Boolean).join('\n')}\n\n${[['case','件數王'],['prem','保費王'],['recruit','增員王']].filter(([k])=>kg[k]?.name).map(([k,t])=>`👑 ${t}：${kg[k].name} ${kg[k].val||''}`).join('\n')}\n\n恭喜以上夥伴！`}
function printAwards(m){const b=S.biz.months[m]||{};const kg=b.kings||{};const rk=['第一名','第二名','第三名'];const items=[];
  (b.strong||[]).forEach((x,i)=>x.dept&&items.push({t:'三強 '+rk[i],n:x.dept,sub:x.leader?'主管 '+x.leader:'',s:x.score}));
  (b.elite||[]).forEach((x,i)=>x.name&&items.push({t:'三傑 '+rk[i],n:x.name,sub:x.unit,s:x.score}));
  [['case','件數王'],['prem','保費王'],['recruit','增員王']].forEach(([k,t])=>kg[k]?.name&&items.push({t,n:kg[k].name,sub:'',s:kg[k].val}));
  if(!items.length){toast('本月還沒有得獎資料');return}
  const y=+m.slice(0,4),mo=+m.slice(5);
  printHTML('榮譽獎狀',items.map(it=>`<div class="pg"><div class="in"><div class="hd">HONOR AWARD</div><div class="tt">榮 譽 獎 狀</div><div class="aw">${esc(it.t)}</div><div class="nm">${esc(it.n)}</div>${it.sub?`<div class="sb">${esc(it.sub)}</div>`:''}<p class="tx">於 ${y} 年 ${mo} 月業績競賽中表現卓越，${it.s?'成績 <b>'+esc(it.s)+'</b>，':''}榮獲「${esc(it.t)}」，特頒此狀，以資表揚。</p><div class="sg"><span>花蓮業務中心</span><span>單位主管</span></div><div class="dt">中華民國 ${y-1911} 年 ${mo} 月</div></div></div>`).join(''),
  `body{padding:0}.pg{width:210mm;height:297mm;padding:12mm;page-break-after:always;background:#FBF9F4}.in{height:100%;border:3mm double #B3A18B;outline:1mm solid #34332F;outline-offset:-6mm;padding:22mm 18mm;text-align:center;position:relative;font-family:"Noto Serif TC","PMingLiU",serif}.hd{letter-spacing:.6em;color:#8F7E69;font-size:12pt}.tt{font-size:46pt;font-weight:700;color:#34332F;letter-spacing:.2em;margin:8mm 0 10mm}.aw{display:inline-block;background:#34332F;color:#F7F5F0;padding:3mm 10mm;font-size:18pt;border-radius:2mm}.nm{font-size:40pt;font-weight:700;margin:14mm 0 3mm}.sb{font-size:15pt;color:#555}.tx{font-size:16pt;line-height:2.1;margin:14mm 6mm;text-align:left;text-indent:2em}.sg{position:absolute;left:18mm;right:18mm;bottom:40mm;display:flex;justify-content:space-between;font-size:15pt}.dt{position:absolute;left:0;right:0;bottom:24mm;font-size:14pt;letter-spacing:.2em}`)}
function doLottery(){TAB.lt=$('#lt').value;TAB.lp=$('#lp').value;TAB.ln=+$('#ln').value||1;let pool=splitLines(TAB.lt);if(!pool.length)pool=S.roster.map(p=>p.name);if($('#lr').checked){const won=new Set(S.biz.lottery.flatMap(l=>l.names));pool=pool.filter(n=>!won.has(n))}if(!pool.length){toast('名單是空的');return}const n=Math.min(TAB.ln,pool.length);const res=$('#lres');let k=0;const iv=setInterval(()=>{res.innerHTML=`<div class="winner">${esc(pool[Math.floor(Math.random()*pool.length)])}</div>`;if(++k>18){clearInterval(iv);const win=[];const p=pool.slice();for(let i=0;i<n;i++)win.push(p.splice(Math.floor(Math.random()*p.length),1)[0]);S.biz.lottery.push({id:uid(),t:new Date().toISOString(),prize:TAB.lp||'獎項',names:win});save();res.innerHTML=`<div class="winner">${win.map(esc).join('、')}</div><div class="mute center">${esc(TAB.lp||'')}</div>`;setTimeout(render,2500)}},70)}

/* ========== 組織發展組 ========== */
function vOrg(){
  const ed=can('org');let h=personaHead('org')+lockNote('org')+tabs('org',[['recruit','每月追蹤'],['claims','請款單'],['events','活動（與業推共用）']],'recruit');const tab=TAB.org||'recruit';
  if(tab==='recruit')h+=orgMonthView(ed);
  if(tab==='events')h+=eventList('org');
  if(tab==='claims')h+=clmView(ed);
  return h}
/* 組發每月追蹤：新報聘、新秀財補、軟性活動／OPP 說明會／客說會場次（沿用 org.recruit 紀錄，以 t 區分） */
const ORG_T={hire:'新報聘',rookie:'新秀財補',soft:'軟性活動',opp:'OPP 說明會',cs:'客說會'};
const ORG_SESS=['soft','opp','cs'];
function orgRecs(t,m){return S.org.recruits.filter(r=>r.t===t&&(!m||(r.date||'').startsWith(m)))}
function orgMonthView(ed){const m=TAB.orgM||ym();const y=m.slice(0,4);
  const cnt=t=>orgRecs(t,m).length;
  let h=`<div class="bar"><button class="btn sm" aria-label="上個月" onclick="TAB.orgM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" value="${m}" onchange="TAB.orgM=this.value;render()"><button class="btn sm" aria-label="下個月" onclick="TAB.orgM=shiftM('${m}',1);render()">${I('right',16)}</button><span class="sp"></span><button class="btn sm" onclick="orgYearCsv('${y}')">匯出 ${y} 年 Excel</button></div>`;
  h+=`<div class="kgrid" style="grid-template-columns:repeat(5,minmax(0,1fr))">${[['hire','人'],['rookie','人'],['soft','場'],['opp','場'],['cs','場']].map(([t,u],i)=>`<div class="kpi${i<2?' g':''}"><div class="l">${ORG_T[t]}</div><div class="v">${cnt(t)}<small style="font-size:14px;font-weight:500"> ${u}</small></div></div>`).join('')}</div>`;
  const ppl=(t)=>{const L=orgRecs(t,m).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
    return`<div class="card"><h3><span class="ttl">${ORG_T[t]}${t==='hire'?'人員':'參與人員'}</span><span class="sp"></span>${ed?`<button class="btn sm p" onclick="orgEdit('${t}')">${I('plus',14)}新增</button>`:''}</h3>`+
    table(['姓名','單位',t==='hire'?'推薦人':'備註','日期',''],L.map(r=>[`<b>${esc(r.name||'')}</b>`,esc(r.unit||''),esc(t==='hire'?(r.ref||''):(r.memo||'')),fmtD(r.date),ed?`<button class="btn sm" onclick="orgEdit('${t}','${r.id}')">編輯</button>`:'']),'這個月還沒有')+`</div>`};
  h+=`<div class="grid g2" style="margin-top:14px">${ppl('hire')}${ppl('rookie')}</div>`;
  const ss=S.org.recruits.filter(r=>ORG_SESS.includes(r.t)&&(r.date||'').startsWith(m)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">活動場次</span><span class="sp"></span>${ed?ORG_SESS.map(t=>`<button class="btn sm" onclick="orgEdit('${t}')">${I('plus',14)}${ORG_T[t]}</button>`).join(' '):''}</h3>`+
    table(['日期','類型','主題／地點','人數',''],ss.map(r=>[fmtD(r.date),`<span class="tag">${ORG_T[r.t]}</span>`,esc(r.name||''),r.count?esc(r.count)+' 人':'',ed?`<button class="btn sm" onclick="orgEdit('${r.t}','${r.id}')">編輯</button>`:'']),'這個月還沒有活動')+`</div>`;
  const ms=Array.from({length:12},(_,i)=>`${y}-${pad(i+1)}`);const keys=Object.keys(ORG_T);
  h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">${y} 年累計</span></h3><div class="tw"><table class="calt"><thead><tr><th>月份</th>${keys.map(k=>`<th style="text-align:right">${ORG_T[k]}</th>`).join('')}</tr></thead><tbody>${ms.map(mm=>`<tr${mm===m?' style="background:#F3F6F1"':''}><td><a href="#" onclick="TAB.orgM='${mm}';render();return false">${+mm.slice(5)} 月</a></td>${keys.map(k=>`<td style="text-align:right">${orgRecs(k,mm).length||'<span class="mute">—</span>'}</td>`).join('')}</tr>`).join('')}<tr><td><b>合計</b></td>${keys.map(k=>`<td style="text-align:right"><b>${orgRecs(k,y).length}</b></td>`).join('')}</tr></tbody></table></div></div>`;
  return h}
function orgEdit(t,id){const r=id?S.org.recruits.find(x=>x.id===id):{t,date:(TAB.orgM||ym())===ym()?today():(TAB.orgM)+'-01'};const sess=ORG_SESS.includes(t);
  const F=sess?[{k:'t',label:'類型',type:'select',opts:ORG_SESS.map(k=>[k,ORG_T[k]]),half:1},{k:'date',label:'日期',type:'date',req:1,half:1},{k:'name',label:'主題／地點'},{k:'count',label:'人數（選填）',type:'number',half:1}]
    :[{k:'name',label:'姓名',req:1,half:1,list:S.roster.map(p=>p.name)},{k:'unit',label:'單位／事業部',half:1},{k:'date',label:t==='hire'?'報聘日期':'日期',type:'date',req:1,half:1},t==='hire'?{k:'ref',label:'推薦人',half:1}:{k:'memo',label:'備註',half:1}];
  form((id?'編輯':'新增')+ORG_T[t],F,r,o=>{if(!sess&&!o.unit){const p=S.roster.find(x=>x.name===o.name);if(p)o.unit=p.dept||''}if(id)Object.assign(r,o);else S.org.recruits.push({id:uid(),t,...o});log((id?'修改':'新增')+ORG_T[o.t||t]+'：'+(o.name||o.date))},id?`<button class="btn danger-t" onclick="closeModal();delItem(S.org.recruits,'${id}')">刪除</button>`:'')}
function orgYearCsv(y){const keys=Object.keys(ORG_T);const rows=S.org.recruits.filter(r=>r.t&&(r.date||'').startsWith(y)).sort((a,b)=>(a.date||'').localeCompare(b.date||'')).map(r=>[r.date,ORG_T[r.t],r.name||'',r.unit||'',r.ref||r.memo||'',r.count||'']);
  csv(`組發每月追蹤_${y}.csv`,['日期','類型','姓名／主題','單位','推薦人／備註','人數'],rows)}

/* ========== 總務財務組 ========== */
const FUNDS=['公基金','營運基金','教育訓練費用'];
const FUND_SUB={'公基金':'事業部＆業務人員公基金','營運基金':'單位日常支出基金','教育訓練費用':'教育訓練課程收支（報名費、講師禮、茶點）'};
function vFin(){
  const map={ledger:FUNDS.includes(TAB.fund)?TAB.fund:'公基金',year:'公基金',acts:'公基金',fee:'events'};if(map[TAB.finSec])TAB.finSec=map[TAB.finSec];
  if(!seeFin())TAB.finSec='minutes';const sec=TAB.finSec||'公基金';
  const secTabs=tabs('finSec',[...(seeFin()?[...FUNDS.map(f=>[f,f]),['events','活動收支'],['bday','同仁生日']]:[]),['minutes','會議記錄']],'公基金');
  const head=personaHead('fin')+lockNote('fin')+secTabs;
  if(sec==='bday'&&seeFin())return head+bdayView(can('fin'));
  if(sec==='events'&&seeFin())return head+finEventsView();
  if(sec==='minutes'||!FUNDS.includes(sec)){
    if(!(ROLE==='boss'||GROUPS[ROLE]))return personaHead('fin')+`<div class="note">會議記錄僅限各組負責人與最高管理員查看。</div>`;
    return head+minutesView(can('fin'));
  }
  if(typeof finNorm==='function')finNorm();const ed=can('fin');const fund=sec;TAB.fund=fund;
  const y=TAB.finY||today().slice(0,4);const r=finRows();const startBal=finYearStart(fund,y);const nowBal=finYearStart(fund,'9999');
  let h=head+`<div class="bar" style="margin-bottom:6px"><span class="mute">${FUND_SUB[fund]}</span><span class="sp"></span><span>目前結餘 <b style="font-size:20px">$${money(nowBal)}</b></span></div>`;
  h+=`<div class="bar"><select onchange="TAB.finY=this.value;render()">${finYears().map(v=>`<option value="${v}"${v===y?' selected':''}>${v==='all'?'全部年度':v+' 年'}</option>`).join('')}</select>${ed?`<button class="btn p" onclick="editEntry()">${I('plus',15)}記一筆</button><button class="btn gold" onclick="finActEntry()">活動記帳（一次記多筆）</button>`:''}<span class="sp"></span>${ed?`<button class="btn" onclick="finImport()">匯入 Excel</button><button class="btn" onclick="editOpening()">期初餘額</button>`:''}<button class="btn" onclick="finExport()">匯出 Excel</button><button class="btn" onclick="finPrint()">列印</button></div>`;
  const ti=r.filter(e=>e.type==='收入').reduce((s,e)=>s+(+e.amount||0),0),to=r.filter(e=>e.type==='支出').reduce((s,e)=>s+(+e.amount||0),0);
  const rows=[[y==='all'?'':'',`<b>${y==='all'?'期初餘額':'前期結餘'}</b>`,'','',`<b>${money(startBal)}</b>`,'',''],
    ...r.map(e=>[fmtD(e.date),esc(e.cat||''),e.type==='收入'?money(e.amount):'',e.type==='支出'?money(e.amount):'',money(e.bal),esc(e.note||''),ed?`<button class="btn sm" onclick="editEntry('${e.id}')">編輯</button>`:'']),
    ['','<b>合計</b>',`<b>${money(ti)}</b>`,`<b>${money(to)}</b>`,`<b>${money(startBal+ti-to)}</b>`,'','']];
  h+=table(['日期','項目','#收入','#支出','#餘額','備註',''],rows,'');
  return h}
function finYears(){const ys=new Set([today().slice(0,4)]);S.fin.entries.forEach(e=>e.date&&ys.add(e.date.slice(0,4)));return[...[...ys].sort().reverse(),'all']}
function finYearStart(fund,y){let b=+S.fin.opening[fund]||0;if(y==='all')return b;return b+S.fin.entries.filter(e=>e.fund===fund&&(e.date||'')<y+'-01-01').reduce((s,e)=>s+(e.type==='收入'?1:-1)*(+e.amount||0),0)}
function editOpening(){form('期初餘額與項目',[...FUNDS.map((f,i)=>({k:'o'+i,label:f+' 期初餘額',type:'number',half:1})),{k:'ci',label:'收入項目（一行一個）',type:'textarea'},{k:'co',label:'支出項目（一行一個）',type:'textarea'}],{...Object.fromEntries(FUNDS.map((f,i)=>['o'+i,S.fin.opening[f]])),ci:S.fin.cats['收入'].join('\n'),co:S.fin.cats['支出'].join('\n')},o=>{S.fin.opening=Object.fromEntries(FUNDS.map((f,i)=>[f,o['o'+i]]));S.fin.cats={'收入':splitLines(o.ci),'支出':splitLines(o.co)};log('修改期初餘額與分類')})}
function editEntry(id){const e=id?S.fin.entries.find(x=>x.id===id):{fund:FUNDS.includes(TAB.fund)?TAB.fund:'公基金',date:today(),type:'支出'};form(id?'編輯收支':'記一筆',[{k:'fund',label:'帳別',type:'select',opts:FUNDS,half:1},{k:'date',label:'日期',type:'date',req:1,half:1},{k:'type',label:'收支',type:'select',opts:['收入','支出'],half:1},{k:'amount',label:'金額',type:'number',req:1,half:1},{k:'cat',label:'項目（例：月例會&慶生、總公司匯入款）',list:finItems()},{k:'note',label:'備註／明細（例：水果、3月慶生）'},{k:'evId',label:'相關活動（選填，方便活動統計）',type:'select',opts:[['','不指定'],...S.event.events.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,30).map(x=>[x.id,fmtD(x.date)+' '+x.title])]},{k:'voucher',label:'憑證編號',half:1},{k:'handler',label:'經手人',half:1}],e,o=>{if(!(o.amount>0)){toast('金額要大於 0');return false}if(id)Object.assign(e,o);else S.fin.entries.push({id:uid(),...o});log(`${o.fund} ${o.type} ${o.amount}`)},id?`<button class="btn danger-t" onclick="closeModal();delItem(S.fin.entries,'${id}')">刪除</button>`:'')}
function finRows(){const fund=FUNDS.includes(TAB.fund)?TAB.fund:'公基金',y=TAB.finY||today().slice(0,4);let run=finYearStart(fund,y);return S.fin.entries.filter(e=>e.fund===fund&&(y==='all'||(e.date||'').startsWith(y))).sort((a,b)=>a.date.localeCompare(b.date)).map(e=>{run+=(e.type==='收入'?1:-1)*(+e.amount||0);return{...e,bal:run}})}
function finExport(){const f=FUNDS.includes(TAB.fund)?TAB.fund:'公基金',y=TAB.finY||today().slice(0,4);csv(`${f}_${y==='all'?'全部':y+'年'}.csv`,['日期','項目','收入','支出','餘額','備註'],[['',y==='all'?'期初餘額':'前期結餘','','',finYearStart(f,y),''],...finRows().map(e=>[e.date,e.cat||'',e.type==='收入'?+e.amount:'',e.type==='支出'?+e.amount:'',e.bal,e.note||''])])}
function finPrint(){const f=FUNDS.includes(TAB.fund)?TAB.fund:'公基金',y=TAB.finY||today().slice(0,4);const r=finRows();const st=finYearStart(f,y);const inc=r.filter(e=>e.type==='收入').reduce((s,e)=>s+(+e.amount),0),out=r.filter(e=>e.type==='支出').reduce((s,e)=>s+(+e.amount),0);
  printHTML(f,`<h1>${y==='all'?'':(+y-1911)+' 年'}花蓮業務中心　${esc(FUND_SUB[f]||f)}</h1><div class="m">製表：總務財務組　列印日 ${today()}</div><table><tr><th>日期</th><th>項目</th><th class="n">收入</th><th class="n">支出</th><th class="n">餘額</th><th>備註</th></tr><tr><td></td><td>${y==='all'?'期初餘額':'前期結餘'}</td><td></td><td></td><td class="n">${money(st)}</td><td></td></tr>${r.map(e=>`<tr><td>${e.date}</td><td>${esc(e.cat||'')}</td><td class="n">${e.type==='收入'?money(e.amount):''}</td><td class="n">${e.type==='支出'?money(e.amount):''}</td><td class="n">${money(e.bal)}</td><td>${esc(e.note||'')}</td></tr>`).join('')}<tr><th></th><th>合計</th><th class="n">${money(inc)}</th><th class="n">${money(out)}</th><th class="n">${money(st+inc-out)}</th><th></th></tr></table>`)}

/* ========== 資訊推動組 ========== */
function vInfo(){
  const ed=can('info');let h=personaHead('info')+lockNote('info')+tabs('info',[['posts','FB 粉專發文'],['mobile','行動投保率'],['maudit','媒體查核表'],['video','短影音']],'posts');const tab=TAB.info==='check'?'posts':TAB.info||'posts';
  if(tab==='mobile')h+=mobView(ed);
  if(tab==='maudit')h+=maView(ed);
  if(tab==='posts')h+=postsView(ed);
  if(tab==='video')h+=vidStudioView(ed);
  return h}
function fbSet(){form('Facebook 粉專網址',[{k:'u',label:'粉專網址（例：https://www.facebook.com/你的粉專）'}],{u:S.info.fbUrl||''},o=>{const u=(o.u||'').trim();if(u&&!/^https:\/\/(www\.|m\.)?(facebook|fb)\.com\//.test(u)){toast('請貼 facebook.com 開頭的網址');return false}S.info.fbUrl=u;log('設定粉專網址')})}
function fbDone(id){const p=S.info.posts.find(x=>x.id===id);if(!p)return;form('標記已發文',[{k:'link',label:'貼文連結（選填，貼上 FB 貼文網址）'}],{link:p.link||''},o=>{const lk=(o.link||'').trim();if(lk&&!/^https:\/\//.test(lk)){toast('連結要是 https:// 開頭');return false}p.status='已發文';p.link=lk;log('已發文 '+p.date);if(typeof fbAutoKick==='function')fbAutoKick()})}

/* ========== 活動與課程報名（組發、業推、教育共用） ========== */
function vEvent(){const id=TAB.ev;const e=id&&S.event.events.find(x=>x.id===id);if(e)return eventDetail(e);return eventList(null)}
function eventList(g){
  const ed=canEvent();const t=today();const all=S.event.events.filter(x=>!g||x.g===g||(g==='org'&&x.g==='biz')||(g==='biz'&&x.g==='org'));
  const up=all.filter(x=>x.date>=t).sort((a,b)=>a.date.localeCompare(b.date)),past=all.filter(x=>x.date<t).sort((a,b)=>b.date.localeCompare(a.date));
  const lead=ROLE==='boss'||GROUPS[ROLE];
  const card=x=>{const paid=x.regs.filter(r=>r.paid).length;const pct=x.cap?Math.min(100,Math.round(x.regs.length/x.cap*100)):0;const mine=ROLE==='member'&&x.regs.some(r=>r._by===ME.id);
    return`<div class="card ev" style="--gc:${SLOT[x.g]?.color||'#34332F'}" onclick="TAB.ev='${x.id}';go('event')"><div class="ev-h"><span class="gdot"></span><small>${esc(GROUPS[x.g]?.name||'')}</small><span class="sp"></span><span class="mute">${fmtD(x.date)}</span></div><div class="ev-t">${esc(x.title)}</div><div class="mute">${esc(x.time||'')} ${esc(x.place||'')}${x.fee?'・$'+money(x.fee):'・免費'}</div>${lead?`<div class="progress"><div class="prog"><i style="width:${x.cap?pct:Math.min(100,x.regs.length*5)}%"></i></div><b>${x.regs.length}${x.cap?'/'+x.cap:''} 人</b></div>${x.fee?`<div class="mute">已繳 ${paid}/${x.regs.length}</div>`:''}`:mine?'<span class="tag ok">已報名</span>':''}</div>`};
  return`<div class="bar">${ed?`<button class="btn p" onclick="editEvent(null,'${g||''}')">${I('plus',15)}開課／開活動</button>`:''}<span class="sp"></span><span class="mute">同一活動只建一次，組發、業推、教育共用</span></div><div class="grid g2">${up.map(card).join('')||'<div class="card empty">目前沒有即將舉辦的課程或活動</div>'}</div>${past.length?`<div class="sec-h">已結束</div><div class="grid g2">${past.slice(0,6).map(card).join('')}</div>`:''}`}
function eventDetail(e){const ed=canEvent();const lead=ROLE==='boss'||GROUPS[ROLE];const paid=e.regs.filter(r=>r.paid);const units={};e.regs.forEach(r=>{const u=r.unit||'未填';units[u]=(units[u]||0)+1});
  const mineR=ROLE==='member'?e.regs.find(r=>r._by===ME.id):null;
  let h=`<div class="bar"><button class="btn" onclick="TAB.ev='';render()">${I('left',15)}返回</button><span class="sp"></span>${ed?`<button class="btn" onclick="editEvent('${e.id}')">編輯活動</button>`:''}</div>
  <div class="ghead" style="--gc:${SLOT[e.g]?.color||'#244B43'};--gl:${SLOT[e.g]?.light||'#DCE7DE'}"><span class="nic g lg">${I('clipboard',22)}</span><div class="grow"><div class="mute">${esc(GROUPS[e.g]?.name||'')}・${esc(e.st||'')}</div><h2>${esc(e.title)}</h2><div class="mute">${fmtD(e.date)} ${esc(e.time||'')}・${esc(e.place||'地點未定')}${e.fee?'・費用 $'+money(e.fee):'・免費'}${e.deadline?'・報名截止 '+fmtD(e.deadline):''}</div></div></div>`;
  if(ROLE==='member'){h+=`<div class="card">${mineR?`<p>你已報名${e.fee?`（${mineR.paid?'已繳費':'未繳費'}）`:''}。</p><button class="btn danger-t" onclick="cancelMyReg('${e.id}')">取消報名</button>`:`<button class="btn gold" onclick="selfReg('${e.id}')">我要報名</button>`}</div>`;if(e.note)h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">活動說明</span></h3><div class="pre">${esc(e.note)}</div></div>`;return h}
  h+=`<div class="kgrid" style="margin-bottom:14px"><div class="kpi"><div class="l">報名人數</div><div class="v">${e.regs.length}${e.cap?' / '+e.cap:''}</div></div>${e.fee?`<div class="kpi g"><div class="l">已繳費</div><div class="v">${paid.length} 人</div><div class="s">已收 $${money(paid.length*e.fee)}／應收 $${money(e.regs.length*e.fee)}</div></div>`:''}<div class="kpi a"><div class="l">各單位</div><div class="s">${Object.entries(units).map(([k,v])=>esc(k)+' '+v).join('・')||'—'}</div></div></div>
  <div class="bar">${ed?`<button class="btn p" onclick="editReg('${e.id}')">${I('plus',15)}報名</button><button class="btn" onclick="batchReg('${e.id}')">批次貼上名單</button>`:''}<span class="sp"></span><button class="btn teal" onclick="lineText('${e.id}')">LINE 通知文字</button>${lead?`<button class="btn" onclick="exportReg('${e.id}')">匯出 Excel</button><button class="btn" onclick="printReg('${e.id}')">簽到表</button><button class="btn" onclick="evDocDl('${e.id}','plan')">企劃書 Word</button><button class="btn" onclick="printPlan('${e.id}')">列印企劃書</button>${(can('org')||can('biz'))&&['org','biz'].includes(e.g)?`<button class="btn" onclick="clmNew('${e.id}')">建立請款單</button>`:''}`:''}</div>
  ${table(['#','姓名','單位',...(e.fee?['繳費']:[]),'備註',''],e.regs.map((r,i)=>[i+1,`<b>${esc(r.name)}</b>`,esc(r.unit||''),...(e.fee?[ed?`<input type="checkbox" class="cb" ${r.paid?'checked':''} onchange="regPaid('${e.id}','${r.id}',this.checked)">`:(r.paid?'✓':'')]:[]),esc(r.note||''),ed?`<button class="btn sm danger-t" onclick="delItem(S.event.events.find(x=>x.id==='${e.id}').regs,'${r.id}')">刪除</button>`:'']),'還沒有人報名')}
  ${e.purpose||e.note||e.content?`<div class="card" style="margin-top:14px"><h3><span class="ttl">企劃內容</span></h3>${e.purpose?`<p><b>目的：</b>${esc(e.purpose)}</p>`:''}${e.target?`<p><b>對象：</b>${esc(e.target)}</p>`:''}${e.budget?`<p><b>預算：</b>$${money(e.budget)}</p>`:''}${e.owner?`<p><b>負責人：</b>${esc(e.owner)}</p>`:''}<div class="pre">${esc(e.content||e.note||'')}</div></div>`:''}`+evDocsPanel(e);
  return h}
function editEvent(id,g){const e=id?S.event.events.find(x=>x.id===id):{g:g||(['edu','biz','org'].includes(ROLE)?ROLE:'org'),date:today(),fee:0,st:'規劃中'};form(id?'編輯':'開課／開活動',[{k:'title',label:'名稱',req:1},{k:'g',label:'主辦組別',type:'select',opts:['org','biz','edu'].map(k=>[k,GROUPS[k].name]),half:1},{k:'st',label:'狀態',type:'select',opts:['規劃中','待主管核准','已核准','執行中','已結案'],half:1},{k:'date',label:'日期',type:'date',req:1,half:1},{k:'time',label:'時間',half:1},{k:'place',label:'地點',half:1},{k:'owner',label:'負責人',half:1},{k:'fee',label:'費用（0＝免費）',type:'number',half:1},{k:'cap',label:'名額（空白＝不限）',type:'number',half:1},{k:'deadline',label:'報名截止日',type:'date',half:1},{k:'budget',label:'預算',type:'number',half:1},{k:'purpose',label:'目的'},{k:'target',label:'對象'},{k:'content',label:'內容／流程',type:'textarea',rows:4},{k:'note',label:'給成員看的活動說明',type:'textarea',rows:3}],e,o=>{o.fee=+o.fee||0;o.cap=+o.cap||0;if(id)Object.assign(e,o);else{const n={id:uid(),...o,regs:[],claims:[]};S.event.events.push(n);TAB.ev=n.id;setTimeout(()=>go('event'),0)}log((id?'修改':'新增')+'活動：'+o.title)},id?`<button class="btn danger-t" onclick="closeModal();confirmBox('刪除整個活動與報名資料？',()=>{S.event.events=S.event.events.filter(x=>x.id!=='${id}');TAB.ev=''})">刪除活動</button>`:'')}
function editReg(eid){const e=S.event.events.find(x=>x.id===eid);form('報名：'+e.title,[{k:'name',label:'姓名',req:1,half:1,list:S.roster.map(p=>p.name)},{k:'unit',label:'單位',half:1},...(e.fee?[{k:'paid',label:'繳費',type:'select',opts:[['','未繳'],['1','已繳']]}]:[]),{k:'note',label:'備註'}],{},o=>{if(e.regs.some(r=>r.name===o.name)){toast(o.name+' 已經報名過');return false}if(e.cap&&e.regs.length>=e.cap)toast('注意：已超過名額');const p=S.roster.find(x=>x.name===o.name);e.regs.push({id:uid(),...o,unit:o.unit||(p?p.dept:''),paid:!!o.paid})})}
function selfReg(eid){const e=S.event.events.find(x=>x.id===eid);form('報名：'+e.title,[{k:'name',label:'姓名',req:1,half:1},{k:'unit',label:'單位',half:1},{k:'note',label:'備註'}],{name:ME.display_name||''},o=>{e.regs.push({id:uid(),...o,paid:false,_by:ME.id});toast('已送出報名')})}
function cancelMyReg(eid){const e=S.event.events.find(x=>x.id===eid);confirmBox('取消這個活動的報名？',()=>{e.regs=e.regs.filter(r=>r._by!==ME.id)})}
function batchReg(eid){const e=S.event.events.find(x=>x.id===eid);modal(`<h2>批次貼上報名名單</h2><p class="mute">一行一人：「姓名 單位」，可以有編號、全形空白。重複的會略過。</p><textarea id="bt" rows="10"></textarea><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="btok">匯入</button></div>`,m=>{m.querySelector('#btok').onclick=()=>{let n=0,sk=0;for(const l of splitLines(m.querySelector('#bt').value)){const[name,...u]=l.split(/[\s,，、\t]+/).filter(Boolean);if(!name||e.regs.some(r=>r.name===name)){sk++;continue}e.regs.push({id:uid(),name,unit:u.join(' '),paid:false});n++}log(e.title+' 批次報名 '+n+' 人');save();closeModal();render();toast(`新增 ${n} 人${sk?'，略過 '+sk:''}`)}})}
function regPaid(eid,rid,v){S.event.events.find(x=>x.id===eid).regs.find(r=>r.id===rid).paid=v;save();render()}
function lineText(eid){const e=S.event.events.find(x=>x.id===eid);const lead=ROLE==='boss'||GROUPS[ROLE];const t=`📣【${e.title}】\n\n📅 日期：${fmtD(e.date)} ${e.time||''}\n📍 地點：${e.place||'另行通知'}\n💰 費用：${e.fee?'$'+money(e.fee):'免費'}${e.cap?'\n👥 名額：'+e.cap+' 人':''}${e.deadline?'\n⏰ 報名截止：'+fmtD(e.deadline):''}${e.note?'\n\n'+e.note:''}${lead?`\n\n✅ 已報名（${e.regs.length}）：\n${e.regs.map((r,i)=>`${i+1}. ${r.name}${r.unit?'（'+r.unit+'）':''}${e.fee?(r.paid?' ✔已繳':' ⏳未繳'):''}`).join('\n')||'（尚無）'}`:''}\n\n主辦：${GROUPS[e.g]?.name||''}`;
  modal(`<h2>LINE 通知文字</h2><textarea id="lnt" rows="14">${esc(t)}</textarea><p class="mute">系統不會自動傳送，請複製後自行貼到 LINE。</p><div class="acts"><button class="btn" onclick="closeModal()">關閉</button><button class="btn teal" onclick="copy($('#lnt').value)">複製</button></div>`)}
function exportReg(eid){const e=S.event.events.find(x=>x.id===eid);csv(e.title+'_報名.csv',['序號','姓名','單位','繳費','備註'],e.regs.map((r,i)=>[i+1,r.name,r.unit,e.fee?(r.paid?'已繳':'未繳'):'',r.note]))}
function printReg(eid){const e=S.event.events.find(x=>x.id===eid);printHTML('簽到表',`<h1>${esc(e.title)}　簽到表</h1><div class="m">${e.date} ${esc(e.time||'')}　${esc(e.place||'')}　主辦：${GROUPS[e.g]?.name||''}</div><table><tr><th style="width:8%">#</th><th style="width:22%">姓名</th><th style="width:25%">單位</th>${e.fee?'<th style="width:10%">繳費</th>':''}<th>簽名</th></tr>${e.regs.map((r,i)=>`<tr style="height:11mm"><td>${i+1}</td><td>${esc(r.name)}</td><td>${esc(r.unit||'')}</td>${e.fee?`<td>${r.paid?'✓':''}</td>`:''}<td></td></tr>`).join('')}${Array.from({length:5},(_,i)=>`<tr style="height:11mm"><td>${e.regs.length+i+1}</td><td></td><td></td>${e.fee?'<td></td>':''}<td></td></tr>`).join('')}</table>`)}
function printPlan(eid){const p=S.event.events.find(x=>x.id===eid);printHTML('活動企劃書',`<h1>活動企劃書</h1><div class="m">花蓮業務中心・${GROUPS[p.g]?.name||''}　（通用格式，非公司公版）</div><table><tr><th style="width:25%">活動名稱</th><td>${esc(p.title)}</td></tr><tr><th>日期／時間</th><td>${esc(p.date||'')} ${esc(p.time||'')}</td></tr><tr><th>地點</th><td>${esc(p.place||'')}</td></tr><tr><th>目的</th><td>${esc(p.purpose||'')}</td></tr><tr><th>對象</th><td>${esc(p.target||'')}</td></tr><tr><th>預算</th><td>${p.budget?'NT$ '+money(p.budget)+'（'+twUpper(p.budget)+'）':''}</td></tr><tr><th>負責人</th><td>${esc(p.owner||'')}</td></tr><tr><th>內容／流程</th><td style="white-space:pre-wrap;height:80mm">${esc(p.content||'')}</td></tr></table><div style="display:flex;justify-content:space-between;margin-top:18mm"><span>承辦：</span><span>組長：</span><span>單位主管：</span></div>`)}

/* ========== 我的幕僚（個人化，只影響自己） ========== */
function vAI(){
  let h=`<div class="ghead" style="--gc:#244B43;--gl:#DCE7DE"><span class="nic g lg">${I('person',22)}</span><div class="grow"><h2>我的幕僚</h2><div class="mute">自訂每一組幕僚的名字、肖像與個性。只影響你自己的畫面，不會改變任何組別的功能、資料或權限。</div></div></div>`;
  h+=`<div class="bar"><button class="btn" onclick="importPersonaFile()">匯入人物包</button><button class="btn" onclick="exportPersonaPack()">匯出我的人物包</button><button class="btn" onclick="go('crew')">看團體照</button><span class="sp"></span><span class="mute">肖像生成服務：尚未串接</span></div>`;
  const mine=!!Portraits.urls[SELF]||!!((Prefs.get('_poses')||{}).slots||{})[SELF];
  h+=`<div class="pgrid"><div class="card pedit" style="--gc:#C6AF89"><div class="pe-top">${voHead(VO_ROOM['my-office'],56)}<div class="grow"><small class="gname"><span class="gdot"></span>我自己</small><b>${esc(voWho()||'我')}</b><div class="mute">${mine?'已放上形象照':'尚未放上形象照'}</div></div></div>
    <dl class="pe-body"><div><dt>用途</dt><dd>顯示在你的頭像和虛擬辦公室裡「我的辦公室」，只有你自己看得到</dd></div></dl>
    <div class="bar" style="margin:12px 0 0"><button class="btn sm" onclick="pickPortrait('${SELF}')">換形象照</button>${mine?`<button class="btn sm ghost danger-t" onclick="resetPersona('${SELF}')">移除</button>`:''}</div></div>${SLOTS.map(s=>{const p=persona(s.slot);const custom=!!Prefs.get(s.slot);return`<div class="card pedit" style="--gc:${s.color}"><div class="pe-top">${avatar(s.slot,56)}<div class="grow"><small class="gname"><span class="gdot"></span>${s.slot==='athena'?'秘書長（任務與管理）':s.dept}</small><b>${esc(p.name)}</b><div class="mute">${esc([p.title,p.gender,p.nationality,p.age?p.age+' 歲':''].filter(Boolean).join('・'))}${custom?'':'・系統預設'}</div></div></div>
    <dl class="pe-body">${p.personality?`<div><dt>個性</dt><dd>${esc(p.personality)}</dd></div>`:''}${p.skills?`<div><dt>專長</dt><dd>${esc(p.skills)}</dd></div>`:''}${p.tone?`<div><dt>語氣</dt><dd>${esc(p.tone)}</dd></div>`:''}${p.address?`<div><dt>稱呼你</dt><dd>${esc(p.address)}</dd></div>`:''}${p.belief?`<div><dt>信念</dt><dd>${esc(p.belief)}</dd></div>`:''}</dl>
    <div class="bar" style="margin:12px 0 0"><button class="btn sm" onclick="editPersona('${s.slot}')">${I('pen',14)}編輯</button><button class="btn sm" onclick="pickPortrait('${s.slot}')">換肖像</button>${custom?`<button class="btn sm ghost danger-t" onclick="resetPersona('${s.slot}')">恢復預設</button>`:''}</div></div>`}).join('')}</div>`;
  return h}
function editPersona(slot){const p=persona(slot);form('編輯 '+SLOT[slot].dept+' 幕僚',[{k:'name',label:'名字',req:1,half:1},{k:'title',label:'職稱',half:1},{k:'gender',label:'性別',type:'select',opts:['','女','男','不指定'],half:1},{k:'nationality',label:'國籍風格',half:1},{k:'age',label:'年齡',half:1},{k:'address',label:'怎麼稱呼你',half:1,ph:'例如：老闆、總監'},{k:'look',label:'外型描述'},{k:'personality',label:'個性'},{k:'skills',label:'專長'},{k:'tone',label:'溝通語氣'},{k:'belief',label:'核心信念'}],p,o=>{const cur=Prefs.get(slot)||{};Prefs.put(slot,{...cur,...o}).then(()=>{toast('已儲存');render()}).catch(e=>toast('儲存失敗：'+e.message))})}
function resetPersona(slot){confirmBox(slot===SELF?'移除你的形象照與動作圖？（只影響你自己的畫面）':'把這位幕僚恢復成系統預設？（名字、設定、肖像與動作圖都會清除）',async()=>{await Portraits.clear(slot);await Poses.clear(slot);await Full.clear(slot);delete Prefs.data[slot];if(CLOUD&&ME){await SB.from('user_settings').delete().eq('user_id',ME.id).eq('slot',slot)}else localStorage.setItem('hl_user_settings',JSON.stringify(Prefs.data));render()})}
function pickPortrait(slot){modal(`<h2>換肖像</h2><p class="mute">請上傳你有權使用的圖片（建議使用自行生成或有授權的圖片），不要上傳他人照片。</p><input type="file" id="pp" accept="image/*"><div id="lib" style="margin-top:12px"></div><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="ppok">上傳</button></div>`,async m=>{
  m.querySelector('#ppok').onclick=async()=>{const f=m.querySelector('#pp').files[0];if(!f){toast('請選擇圖片');return}try{const b=await normalizePortrait(f);await Portraits.put(slot,b);await Prefs.put(slot,{...(Prefs.get(slot)||{}),portrait:'own'});closeModal();render();toast('已更新肖像')}catch(e){toast('上傳失敗：'+e.message)}};
  const box=m.querySelector('#lib');if(!CLOUD){box.innerHTML='<p class="mute">形象庫：雲端版才提供。</p>';return}
  try{const files=await Cloud.list('library');if(!files.length){box.innerHTML='<p class="mute">形象庫尚未建立（由最高管理員上傳）。</p>';return}
    box.innerHTML='<div class="sec-h">形象庫</div><div class="libgrid">'+files.map(f=>`<button class="libi" data-n="${esc(f.name)}">${esc(f.name.replace(/\.[^.]+$/,''))}</button>`).join('')+'</div>';
    box.querySelectorAll('.libi').forEach(async b=>{try{const blob=await Cloud.download('library',b.dataset.n);b.style.backgroundImage=`url(${URL.createObjectURL(blob)})`;b.onclick=async()=>{await IDB.set(Portraits.key(slot),blob);Portraits.setUrl(slot,blob);await Prefs.put(slot,{...(Prefs.get(slot)||{}),portrait:'library:'+b.dataset.n});closeModal();render()}}catch(e){}})}catch(e){box.innerHTML=`<p class="mute">形象庫讀取失敗：${esc(e.message)}</p>`}})}
function importPersonaFile(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{try{const n=await importPersonaPack(JSON.parse(await i.files[0].text()));toast('已匯入 '+n+' 位人物');render()}catch(e){toast(e.message||'檔案格式不正確')}};i.click()}

/* ========== 設定 ========== */
function vSettings(){
  const th=(Prefs.get('_prefs')||{}).theme||'light',acc=(Prefs.get('_prefs')||{}).accent||'';
  let h=`<div class="grid g2"><div class="card"><h3><span class="ttl">外觀</span></h3><div class="bar" style="margin:0">${[['light','淺色'],['dark','深色']].map(([k,t])=>`<button class="btn${th===k?' p':''}" onclick="setPref({theme:'${k}'})">${t}</button>`).join('')}</div><p class="mute">個人主題色</p><div class="bar" style="margin:0">${[['','森林綠'],['#A67D5D','杏茶'],['#697F5A','鼠尾草'],['#793E49','勃根地'],['#344A65','海軍藍']].map(([c,t])=>`<button class="btn sm${acc===c?' on':''}" onclick="setPref({accent:'${c}'})"><span class="sw" style="background:${c||'#244B43'}"></span>${t}</button>`).join('')}</div><p class="mute">只影響你自己的畫面。</p></div>`;
  if(CLOUD){
    h+=`<div class="card"><h3><span class="ttl">帳號</span></h3><p class="mute" style="margin-top:0">${esc(ME.email)}・${esc(GROUPS[ROLE]?GROUPS[ROLE].name+'負責人':ROLE_LABEL[ROLE])}</p><button class="btn" onclick="accountMenu()">修改名稱／密碼</button> <button class="btn danger-t" onclick="Cloud.signOut()">登出</button></div>`;
    if(ROLE==='boss')h+=`<div class="card gold-b"><h3><span class="ttl">資料備份與搬移</span></h3><p class="mute" style="margin-top:0">匯出雲端全部資料（JSON）。也可以把舊版（本機版）的完整備份匯入雲端。</p><div class="bar" style="margin:0"><button class="btn gold" onclick="exportPack('full')">匯出完整備份</button><button class="btn" onclick="importFile()">匯入舊版／備份資料</button></div></div>`;
  }else{
    const g=GROUPS[ROLE];
    h+=`<div class="card"><h3><span class="ttl">完整備份</span></h3><p class="mute" style="margin-top:0">本機試用模式：資料只存在這台裝置。${S.settings.lastBackup?'上次備份：'+new Date(S.settings.lastBackup).toLocaleString('zh-TW',{hour12:false}):''}</p><div class="bar" style="margin:0"><button class="btn p" onclick="exportPack('full')">匯出完整備份</button>${ROLE==='boss'||!S.team.bossHash?`<button class="btn" onclick="importFile()">從備份還原</button>`:''}</div></div>
    <div class="card gold-b"><h3><span class="ttl">資料交換（主管 ⇄ 各組）</span></h3><div class="bar" style="margin:0">${ROLE==='boss'?'<button class="btn gold" onclick="exportPack(\'team\')">匯出團隊設定包</button>':''}${g?`<button class="btn gold" onclick="exportPack('group')">匯出本組資料包</button>`:''}<button class="btn" onclick="importFile()">匯入資料包</button></div></div>`;
  }
  h+=gcalSettingsCard();
  h+=`<div class="card"><h3><span class="ttl">關於</span></h3><p class="mute" style="margin:0">花蓮業務中心 營運管理平台 v${VER}<br>${CLOUD?'雲端多人版：帳號、權限與資料存取由資料庫端控管。':'本機試用模式：密碼只在本機檢查，不是正式的帳號保護。'}<br>對話助理與肖像生成服務：尚未串接。</p></div></div>`;
  return h}
async function setPref(p){const cur=Prefs.get('_prefs')||{};await Prefs.put('_prefs',{...cur,...p});applyTheme();render()}
function stamp(){const d=new Date();return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'-'+pad(d.getHours())+pad(d.getMinutes())}
function exportPack(type){let data,name;const clean=o=>JSON.parse(JSON.stringify(o,(k,v)=>k==='_by'||k==='_pii'?undefined:v));
  if(type==='full'){data={app:'hl-mgmt',type:'full',ver:VER,at:new Date().toISOString(),data:clean(S)};if(CLOUD)delete data.data.team;name=`花蓮經管_完整備份_${stamp()}.json`;S.settings.lastBackup=new Date().toISOString();if(!CLOUD)save()}
  else if(type==='team'){if(ROLE!=='boss')return;data={app:'hl-mgmt',type:'team',ver:VER,at:new Date().toISOString(),data:{team:S.team,announcements:S.announcements,tasks:S.tasks,roster:S.roster}};name=`花蓮經管_團隊設定包_${stamp()}.json`}
  else{const g=ROLE;if(!GROUPS[g])return;data={app:'hl-mgmt',type:'group',group:g,ver:VER,at:new Date().toISOString(),data:{[g]:S[g],tasks:S.tasks.filter(x=>x.group===g)}};name=`花蓮經管_${GROUPS[g].name}_${stamp()}.json`}
  dl(name,JSON.stringify(data),'application/json');log('匯出 '+name);toast('已匯出')}
function importFile(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{const f=i.files[0];if(!f)return;try{const p=JSON.parse(await f.text());if(p.app!=='hl-mgmt')throw 0;if(p.type==='personas'){await importPersonaPack(p);toast('已匯入幕僚設定');render();return}applyPack(p)}catch(e){toast('檔案格式不正確')}};i.click()}
function mergeTasks(inc){for(const t of inc||[]){const cur=S.tasks.find(x=>x.id===t.id);if(!cur)S.tasks.push(t);else if((t.updated||0)>(cur.updated||0))Object.assign(cur,t)}}
function mergeById(dst,src){for(const x of src||[]){if(!x.id)x.id=uid();const i=dst.findIndex(y=>y.id===x.id);if(i>=0)dst[i]=x;else dst.push(x)}}
function applyPack(p){
  if(CLOUD){
    if(ROLE!=='boss'){toast('只有最高管理員可以匯入資料');return}
    if(p.type!=='full'){toast('雲端版請匯入「完整備份」檔');return}
    const src=migrate(JSON.parse(JSON.stringify(p.data)));
    confirmBox(`把這份資料（${new Date(p.at).toLocaleString('zh-TW',{hour12:false})}）匯入雲端？相同的資料會以檔案內容為準，雲端其他資料保留。舊版的組別密碼不會匯入，請改用帳號管理。`,()=>{
      for(const k of['announcements','tasks','roster','calendar'])mergeById(S[k],src[k]);
      mergeById(S.edu.courses,src.edu.courses);mergeById(S.edu.draw.rows,src.edu.draw.rows);Object.assign(S.edu.draw,omit(src.edu.draw,['rows']),{rows:S.edu.draw.rows});
      mergeById(S.biz.lottery,src.biz.lottery);Object.assign(S.biz.months,src.biz.months);mergeById(S.org.recruits,src.org.recruits);
      mergeById(S.fin.entries,src.fin.entries);if(src.fin.opening)S.fin.opening=src.fin.opening;for(const t of['收入','支出'])S.fin.cats[t]=[...new Set([...S.fin.cats[t],...(src.fin.cats[t]||[])])];
      mergeById(S.info.posts,src.info.posts);S.info.banned=[...new Set([...S.info.banned,...src.info.banned])];Object.assign(S.info.alts,src.info.alts||{});
      mergeById(S.event.events,src.event.events);
      toast('已匯入，正在上傳雲端…',3000)});return}
  if(p.type==='full'){confirmBox('用這份備份（'+new Date(p.at).toLocaleString('zh-TW',{hour12:false})+'）覆蓋這台裝置的全部資料？',()=>{S=migrate(p.data);setRole('view');toast('已還原，請重新切換身分')})}
  else if(p.type==='team'){if(S.team.bossHash&&ROLE==='boss'){toast('這是你自己匯出的團隊設定包');return}confirmBox('匯入單位主管的團隊設定包？',()=>{const d=p.data;S.team=Object.assign(S.team,d.team);S.announcements=d.announcements||[];S.roster=d.roster||S.roster;mergeTasks(d.tasks);log('匯入團隊設定包');setTimeout(switchRole,300)})}
  else if(p.type==='group'){if(ROLE!=='boss'){toast('本組資料包要由單位主管匯入');return}const g=p.group;if(!GROUPS[g]){toast('這個資料包的組別在新版已改為共用模組');return}confirmBox(`匯入「${GROUPS[g].name}」的資料包？`,()=>{S[g]=Object.assign(S[g],p.data[g]);mergeTasks(p.data.tasks);log('匯入 '+GROUPS[g].name+' 資料包')})}
}

/* ========== 主題與主繪製 ========== */
function applyTheme(){const pf=Prefs.get('_prefs')||{};const r=document.documentElement;r.dataset.theme=pf.theme==='dark'?'dark':'light';if(pf.accent)r.style.setProperty('--brand',pf.accent);else r.style.removeProperty('--brand');document.querySelector('meta[name=theme-color]').content=pf.theme==='dark'?'#1C1B18':'#F6F2EB'}
const VIEWS={dash:vDash,office:vOffice,cal:vCal,boss:vBoss,roster:vRoster,edu:vEdu,biz:vBiz,org:vOrg,fin:vFin,info:vInfo,event:vEvent,ai:vAI,crew:vCrew,settings:vSettings};
let NEED_PW=/type=(invite|recovery)/.test(location.hash), BOOT_VIEW=null;
function render(){applyTheme();const root=$('#root');
  if(BOOT_VIEW){root.innerHTML=BOOT_VIEW;return}
  if(!CLOUD&&!S.team.bossHash){root.innerHTML=setupView();return}
  if(!canSee(R))R='dash';
  root.innerHTML=shell(VIEWS[R]());if(R==='office'){voMount();Vo3.mount()}if(R==='crew')crewMount();Bgm.sync();if(CLOUD)setSyncBadge(Sync.dirty?'pending':'ok')}
async function boot(){
  BOOT_VIEW=null;
  if(KEY_ERR){BOOT_VIEW=`<div class="auth"><div class="auth-card"><h2>設定錯誤</h2><p>config.js 放了 Secret／service_role 金鑰。這把金鑰能繞過所有權限，<b>絕對不能放在網頁裡</b>。</p><p>請立刻到 Supabase 後台 Settings → API Keys 把這把 Secret key 作廢重建，再把 config.js 改成 Publishable key。</p></div></div>`;render();return}
  if(!CLOUD){await Prefs.load();voStartRoute();await Portraits.loadAll(PEOPLE);render();return}
  try{
    if(JOIN){BOOT_VIEW=await joinView();render();return}
    const ses=await Cloud.session();
    if(!ses){BOOT_VIEW=loginView();render();return}
    if(NEED_PW){BOOT_VIEW=setPwView();render();return}
    const me=await Cloud.loadMe();
    if(!me){BOOT_VIEW=loginView('找不到帳號資料，請聯絡管理員。');render();return}
    if(!me.active){BOOT_VIEW=inactiveView();render();return}
    if(me.role!=='admin'&&!(await Cloud.hasAdmin())){BOOT_VIEW=claimView();render();return}
    setRole(roleFromProfile(me));
    await Prefs.load();voStartRoute();await Portraits.loadAll(PEOPLE);
    try{OPEN_READ=await Cloud.openRead();localStorage.setItem('hl_open_read',OPEN_READ?'1':'')}catch(e){OPEN_READ=!!localStorage.getItem('hl_open_read')}
    try{await Cloud.pull()}catch(e){const c=localStorage.getItem('hl_cloud_cache_'+me.id);if(c){S=migrate(JSON.parse(c));toast('目前離線，顯示上次同步的資料',3500)}else throw e}
    render();welcomeShow();
  }catch(e){console.error(e);BOOT_VIEW=loginView('連線失敗：'+esc(e.message||''));render()}
}
if(CLOUD){Cloud.init();SB.auth.onAuthStateChange((ev)=>{if(ev==='PASSWORD_RECOVERY'){NEED_PW=true;boot()}})}
boot();
if('serviceWorker' in navigator&&location.protocol!=='file:'){navigator.serviceWorker.register('sw.js').catch(()=>{})}
