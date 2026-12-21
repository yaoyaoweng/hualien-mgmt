/* ========== 資訊推動組：行動投保率統計佈達、社群媒體查核表 ========== */
"use strict";
function mobCfg(){S.info.mobile=S.info.mobile||{target:'',months:{}};S.info.mobile.months=S.info.mobile.months||{};return S.info.mobile}
function mobRows(m){return(mobCfg().months[m]||{}).rows||[]}
const mobRate=(a,b)=>b?Math.round(a/b*1000)/10:null;
function mobSum(m){const R=mobRows(m);const a=R.reduce((s,r)=>s+(+r.m||0),0),b=R.reduce((s,r)=>s+(+r.t||0),0);return{a,b,p:mobRate(a,b)}}
function mobView(ed){const m=TAB.mobM||ym();const c=mobCfg();const tg=+c.target||0;const R=mobRows(m).map((r,i)=>({...r,i,p:mobRate(+r.m||0,+r.t||0)})).sort((a,b)=>(b.p??-1)-(a.p??-1));const sm=mobSum(m);
  let h=`<div class="bar"><button class="btn sm" aria-label="上個月" onclick="TAB.mobM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" value="${m}" onchange="TAB.mobM=this.value;render()"><button class="btn sm" aria-label="下個月" onclick="TAB.mobM=shiftM('${m}',1);render()">${I('right',16)}</button>${ed?`<button class="btn p" onclick="mobPaste('${m}')">貼上本月數字</button><button class="btn" onclick="mobEdit('${m}')">${I('plus',15)}單位</button><button class="btn" onclick="mobTarget()">目標 ${tg?tg+'%':'未設定'}</button>`:''}<span class="sp"></span>${R.length?`<button class="btn teal" onclick="copy(mobText('${m}'))">複製 LINE 佈達文字</button>`:''}</div>`;
  h+=`<div class="kgrid" style="margin-bottom:14px"><div class="kpi g"><div class="l">${+m.slice(5)} 月中心行動投保率</div><div class="v">${sm.p==null?'—':sm.p+'%'}</div><div class="s">${sm.a} ／ ${sm.b} 件${tg&&sm.p!=null?(sm.p>=tg?' ・<b>達標</b>':` ・差 ${Math.round((tg-sm.p)*10)/10}%`):''}</div></div>`+
    [1,2,3].map(k=>{const pm=shiftM(m,-k);const s=mobSum(pm);return`<div class="kpi"><div class="l">${+pm.slice(5)} 月</div><div class="v sm">${s.p==null?'—':s.p+'%'}</div><div class="s">${s.b?s.a+'／'+s.b+' 件':'沒有資料'}</div></div>`}).join('')+`</div>`;
  h+=table(['名次','單位','#行動投保','#總件數','#投保率',''],R.map((r,k)=>[r.p==null?'':k+1,`<b>${esc(r.unit)}</b>`,r.m||0,r.t||0,r.p==null?'—':`<b${tg&&r.p<tg?' class="warn-t"':''}>${r.p}%</b>${tg?(r.p>=tg?' <span class="tag ok">達標</span>':''):''}`,ed?`<button class="btn sm" onclick="mobEdit('${m}',${r.i})">編輯</button>`:'']),'這個月還沒有數字，按「貼上本月數字」一次輸入');
  h+=`<p class="mute">投保率＝行動投保件數 ÷ 總受理件數。數字可以從公司報表複製後貼上。</p>`;
  return h}
function mobPaste(m){const cur=mobRows(m);modal(`<h2>${+m.slice(5)} 月行動投保數字</h2><p class="mute">一行一個單位：「單位 行動投保件數 總件數」，用空白或 Tab 分隔。同一個單位會更新。</p><textarea id="mp" rows="9" placeholder="和平通訊處 18 20\n光復通訊處 9 12">${esc(cur.map(r=>`${r.unit} ${r.m} ${r.t}`).join('\n'))}</textarea><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="mpok">儲存</button></div>`,mm=>{mm.querySelector('#mpok').onclick=()=>{
  const rows=[];let bad=0;for(const l of splitLines(mm.querySelector('#mp').value)){const nums=l.match(/\d+/g)||[];const unit=l.replace(/[\d,%.]+/g,' ').trim().split(/[\s\t]+/).filter(Boolean).join(' ');if(!unit||nums.length<2){bad++;continue}const a=+nums[nums.length-2],b=+nums[nums.length-1];if(a>b){bad++;continue}rows.push({unit,m:a,t:b})}
  if(!rows.length){toast('沒有讀到資料');return}mobCfg().months[m]={rows,at:today()};log(`${m} 行動投保率 ${rows.length} 個單位`);save();closeModal();render();toast(`已儲存 ${rows.length} 個單位${bad?`，${bad} 行看不懂`:''}`)}})}
function mobEdit(m,i){const R=mobRows(m);const r=i!=null?R[i]:{};form(i!=null?'編輯單位':'新增單位',[{k:'unit',label:'單位',req:1},{k:'m',label:'行動投保件數',type:'number',half:1},{k:'t',label:'總件數',type:'number',half:1}],r,o=>{o.m=+o.m||0;o.t=+o.t||0;if(o.m>o.t){toast('行動投保件數不能大於總件數');return false}const c=mobCfg();c.months[m]=c.months[m]||{rows:[]};if(i!=null)Object.assign(c.months[m].rows[i],o);else c.months[m].rows.push(o);log(`${m} 行動投保：${o.unit}`)},i!=null?`<button class="btn danger-t" onclick="closeModal();mobCfg().months['${m}'].rows.splice(${i},1);save();render()">刪除</button>`:'')}
function mobTarget(){form('行動投保率目標',[{k:'target',label:'目標（%）',type:'number'}],{target:mobCfg().target},o=>{mobCfg().target=o.target;log('行動投保率目標 '+o.target+'%')})}
function mobText(m){const c=mobCfg();const tg=+c.target||0;const sm=mobSum(m);const R=mobRows(m).map(r=>({...r,p:mobRate(+r.m||0,+r.t||0)})).filter(r=>r.p!=null).sort((a,b)=>b.p-a.p);const md=['🥇','🥈','🥉'];
  return`📱 ${+m.slice(5)} 月行動投保率佈達\n\n花蓮業務中心：${sm.p}%（${sm.a}／${sm.b} 件）${tg?(sm.p>=tg?' ✅ 達標':`，目標 ${tg}%`):''}\n\n${R.map((r,i)=>`${md[i]||'・'} ${r.unit} ${r.p}%（${r.m}/${r.t}）`).join('\n')}\n\n${tg&&R.some(r=>r.p<tg)?'還沒達標的單位，請多使用行動投保，有操作問題隨時找資訊推動組！':'謝謝大家多多使用行動投保！'}`}

/* ---- 運用社群媒體管理查核表：每季一次，Athena 在每季最後一個月自動產出草稿，確認後下載公司 Excel 格式 ---- */
const MA_CHECKS=['不得有涉及色情、暴力、違法或有違公序良俗之內容','不得對其他同業有惡意或不實之評論','不侵害智慧財產權','不進行任何個人隱私之蒐集及刺探','應保持客觀中立，對消費者間之爭議，處置不可偏頗、失據','不得討論公司機密或公開公司內部通告、公文與辦法','是否確實審查發佈之內容及人員之正確及正當性'];
function maAll(){return S.info.maudit=S.info.maudit||{}}
function maQ(ds){const y=+ds.slice(0,4),m=+ds.slice(5,7);return`${y}-Q${Math.ceil(m/3)}`}
function maRange(q){const y=+q.slice(0,4),n=+q.slice(6);const m1=(n-1)*3+1,m3=m1+2;const last=new Date(y,m3,0).getDate();return{y,n,m1,m3,last,s:`${y}-${pad(m1)}-01`,e:`${y}-${pad(m3)}-${pad(last)}`,months:[m1,m1+1,m3].map(m=>`${y}-${pad(m)}`)}}
function maPosts(q){const r=maRange(q);return(S.info.posts||[]).filter(p=>p.date>=r.s&&p.date<=r.e&&p.status==='已發文').sort((a,b)=>a.date.localeCompare(b.date))}
function maRowOf(p){return{date:p.date,media:'FB粉專',topic:p.topic||String(p.text||'').slice(0,30),link:p.link||'',res:'符合',postId:p.id}}
function maSample(q){const P=maPosts(q);const r=maRange(q);const rows=[];
  r.months.forEach(m=>{const L=P.filter(p=>p.date.startsWith(m));const p=L.find(x=>x.link)||L[0];if(p)rows.push(maRowOf(p))});
  if(rows.length<3)P.filter(p=>!rows.some(x=>x.postId===p.id)).slice(0,3-rows.length).forEach(p=>rows.push(maRowOf(p)));
  return rows.sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3)}
function maMake(q,by){const a={rows:maSample(q),newMedia:'無',fill:today(),at:today(),by:by||'Athena',confirmed:false,auto:true};maAll()[q]=a;return a}
/* 每季最後一個月（3、6、9、12 月）自動產出；新的一季前 10 天補產上一季 */
function maAuto(){if(!(ROLE==='boss'||can('info')))return;const t=today();const q=maQ(t);const r=maRange(q);let ch=false;
  if(t.slice(0,7)===r.months[2]&&!maAll()[q]){maMake(q);ch=true}
  const pq=maQ(addDays(r.s,-1));if(+t.slice(8)<=10&&t.slice(0,7)===r.months[0]&&!maAll()[pq]){maMake(pq);ch=true}
  if(ch){log('Athena 自動產出社群媒體查核表');save()}}
function maPending(){if(!(ROLE==='boss'||ROLE==='info'))return[];return Object.keys(maAll()).filter(q=>!maAll()[q].confirmed).sort()}
const maLabel=q=>`${+q.slice(0,4)-1911} 年第 ${q.slice(6)} 季`;
function maNote(){try{maAuto()}catch(e){}const p=maPending();if(!p.length)return'';
  return`<div class="note b12" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${avatar('athena',28)}<span class="grow">Athena 已經產出 <b>${p.map(maLabel).join('、')}社群媒體查核表</b>，請確認抽樣的貼文後下載 Excel。</span><button class="btn sm gold" onclick="TAB.info='maudit';TAB.maQ='${p[0]}';go('info')">前往確認</button></div>`}
function maView(ed){maAuto();const q=TAB.maQ||maQ(today());const r=maRange(q);const a=maAll()[q];const P=maPosts(q);
  if(a&&a.auto&&!a.confirmed){const ns=maSample(q);if(JSON.stringify(ns)!==JSON.stringify(a.rows)){a.rows=ns;save()}}
  let h=`<div class="bar"><button class="btn sm" aria-label="上一季" onclick="TAB.maQ=maQ(addDays('${r.s}',-1));render()">${I('left',16)}</button><b style="font-size:16px">${maLabel(q)}</b><span class="mute">${r.m1}/1–${r.m3}/${r.last}</span><button class="btn sm" aria-label="下一季" onclick="TAB.maQ=maQ(addDays('${r.e}',1));render()">${I('right',16)}</button>${a?`<span class="tag ${a.confirmed?'ok':'w'}">${a.confirmed?'已確認':'草稿待確認'}</span>`:''}<span class="sp"></span>${a?`<button class="btn p" onclick="maDl('${q}')">下載 Excel 查核表</button>`:''}</div>`;
  h+=`<div class="note">每季要抽查 3 筆社群媒體貼文（每月 1 筆）。Athena 會在每季最後一個月（3、6、9、12 月）自動從「FB 粉專發文」裡已發文的貼文抽樣產出草稿，並提醒你確認。確認後下載的 Excel 就是公司的「運用社群媒體管理查核表」格式，印出後簽名即可。</div>`;
  if(!a)return h+`<div class="card"><p>這一季還沒有查核表。</p>${ed?`<button class="btn p" onclick="maMake('${q}',(typeof ME!=='undefined'&&ME&&ME.display_name)||roleName(ROLE));log('產出 ${q} 社群媒體查核表');save();render()">現在產出</button>`:''}</div>`;
  if(a.confirmed)h+=`<div class="msg ok" style="margin-bottom:12px">已在 ${fmtD(a.confirmedAt||a.fill)} 確認${a.confirmedBy?'（'+esc(a.confirmedBy)+'）':''}。</div>`;
  h+=`<div class="card"><h3><span class="ttl">一、社群媒體發布內容抽樣（${a.rows.length} 筆）</span><span class="sp"></span>${ed?`<button class="btn sm" onclick="maRow('${q}')">${I('plus',14)}加一筆</button><button class="btn sm" onclick="confirmBox('用目前已發文的貼文重新抽樣？',()=>{const o=maAll()['${q}'];o.rows=maSample('${q}');o.confirmed=false})">重新抽樣</button>`:''}</h3>`+
    table(['NO','發布日期','社群媒體','主題（內容概述）','檢查事項 1–7','發布內容連結',''],a.rows.map((x,i)=>[i+1,fmtD(x.date),esc(x.media),esc(x.topic),`<span class="tag ${x.res==='符合'?'ok':'w'}">${esc(x.res)}</span>`,x.link&&/^https:\/\//.test(x.link)?`<a href="${esc(x.link)}" target="_blank" rel="noopener">開啟</a>`:'<span class="mute">—</span>',ed?`<button class="btn sm" onclick="maRow('${q}',${i})">編輯</button>`:'']),P.length?'沒有抽樣':'這一季粉專沒有已發文的貼文，Excel 會填「無」並註明此區間無更新')+
    `<details style="margin-top:8px"><summary class="mute" style="cursor:pointer">檢查事項 1–7 是什麼？</summary><ol class="steps">${MA_CHECKS.map(c=>`<li>${esc(c)}</li>`).join('')}</ol></details></div>`;
  h+=`<div class="card" style="margin-top:14px"><h3><span class="ttl">二、社群媒體申請規範查核</span></h3><label class="f"><span>${r.m1}/1–${r.m3}/${r.last} 是否新增社群媒體設立？是否有依規定提出申請？</span><input data-ma="${q}|newMedia" value="${esc(a.newMedia||'')}"${ed?'':' disabled'}></label><label class="f" style="max-width:220px"><span>填寫報表日期</span><input type="date" data-ma="${q}|fill" value="${esc(a.fill||'')}"${ed?'':' disabled'}></label></div>`;
  if(ed&&!a.confirmed)h+=`<div class="bar" style="margin-top:14px"><button class="btn gold" onclick="maConfirm('${q}')">確認這份查核表</button><span class="mute">確認後提醒就會消失</span></div>`;
  if(!P.length&&a.rows.length===0)h+=`<p class="mute">提醒：要在「FB 粉專發文」把貼文標記「已發文」並貼上連結，下一季才抽得到。</p>`;
  return h}
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset||!el.dataset.ma)return;const[q,k]=el.dataset.ma.split('|');const a=maAll()[q];if(!a||!can('info'))return;a[k]=el.value;save()});
function maRow(q,i){const a=maAll()[q];const P=maPosts(q);const x=i!=null?a.rows[i]:{date:'',media:'FB粉專',topic:'',link:'',res:'符合'};
  form(i!=null?'編輯抽樣':'加一筆抽樣',[...(P.length?[{k:'postId',label:'從已發文貼文選（選了會自動帶入）',type:'select',opts:[['','不使用'],...P.map(p=>[p.id,fmtD(p.date)+' '+(p.topic||'（無主題）')])]}]:[]),{k:'date',label:'發布日期',type:'date',half:1},{k:'media',label:'社群媒體',list:['FB粉專','IG','LINE 官方帳號','YouTube'],half:1},{k:'topic',label:'主題（內容概述）'},{k:'link',label:'發布內容連結'},{k:'res',label:'檢查事項 1–7',type:'select',opts:['符合','不符合','無']}],x,o=>{
    if(o.postId){const p=P.find(z=>z.id===o.postId);if(p){const d=maRowOf(p);o.date=o.date&&i!=null&&x.postId===o.postId?o.date:d.date;o.topic=o.topic&&x.postId===o.postId?o.topic:d.topic;o.link=o.link||d.link}}
    if(o.link&&!/^https:\/\//.test(o.link)){toast('連結要是 https:// 開頭');return false}if(!o.date){toast('請填發布日期');return false}
    if(i!=null)Object.assign(a.rows[i],o);else{if(a.rows.length>=3){toast('查核表最多 3 筆');return false}a.rows.push(o)}a.rows.sort((p1,p2)=>p1.date.localeCompare(p2.date));a.confirmed=false;a.auto=false},
    i!=null?`<button class="btn danger-t" onclick="closeModal();maAll()['${q}'].rows.splice(${i},1);maAll()['${q}'].auto=false;save();render()">刪除</button>`:'')}
function maConfirm(q){const a=maAll()[q];a.confirmed=true;a.confirmedAt=today();a.confirmedBy=(typeof ME!=='undefined'&&ME&&ME.display_name)||roleName(ROLE);log(q+' 社群媒體查核表已確認');save();render();toast('已確認')}
async function maDl(q){const a=maAll()[q];const r=maRange(q);
  if(!window.MEDIA_TPL)await new Promise(ok=>{const s=document.createElement('script');s.src='lib/media-tpl.js';s.onload=ok;s.onerror=ok;document.head.appendChild(s)});
  if(!window.JSZip&&typeof coLib==='function')await coLib();if(!window.MEDIA_TPL||!window.JSZip){toast('載入失敗，請連上網路後再試');return}
  const X=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');const roc=r.y-1911;const none=!a.rows.length;
  const f=a.fill||today();const v={HEAD:`業務中心：花蓮業務中心\n查核範圍：${roc}年${r.m1}月1日-${roc}年${r.m3}月${r.last}日${none?'(此區間無更新)':''}`,DATE:`填寫報表日期：${+f.slice(0,4)} 年 ${+f.slice(5,7)}月 ${+f.slice(8)}日`,Q8:`${r.m1}/1-${r.m3}/${r.last} 是否新增社群媒體設立?是否有依規定提出申請?`,N8:a.newMedia||'無'};
  [5,6,7].forEach((row,i)=>{const x=a.rows[i];const fill=(t)=>{'BCDEFGHIJKLM'.split('').forEach(c=>v[c+row]=t[c]??'')};
    if(x)fill({B:String(i+1),C:x.date?`${+x.date.slice(5,7)}月${+x.date.slice(8)}日`:'',D:x.media,E:x.topic,F:x.res,G:x.res,H:x.res,I:x.res,J:x.res,K:x.res,L:x.res,M:x.link});
    else if(none&&i===0)fill({B:'1',C:'無',D:'無',E:'無',F:'無',G:'無',H:'無',I:'無',J:'無',K:'無',L:'無',M:''});else fill({B:String(i+1)})});
  try{const zip=await JSZip.loadAsync(Uint8Array.from(atob(window.MEDIA_TPL),c=>c.charCodeAt(0)));let s=await zip.file('xl/worksheets/sheet1.xml').async('string');
    for(const[k,val]of Object.entries(v))s=s.replace(`{{${k}}}`,X(val));zip.file('xl/worksheets/sheet1.xml',s);
    const out=await zip.generateAsync({type:'uint8array',compression:'DEFLATE'});dl(`運用社群媒體查核表_${roc}年Q${r.n}.xlsx`,new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));toast('已下載')}
  catch(e){console.warn(e);toast('產生失敗，請再試一次')}}
