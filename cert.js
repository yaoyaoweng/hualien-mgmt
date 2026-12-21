/* ========== 授課時數認證申請表（附件四）：從月課表帶入、編輯、下載 Word ========== */
"use strict";
const CERT_CLS=['A類/3倍','B類/2倍','C類/1倍'];
function certCfg(){S.edu.cert=Object.assign({center:'花蓮',depts:{},months:{}},S.edu.cert||{});return S.edu.cert}
function certMonth(m){const c=certCfg();return c.months[m]}
function certFromCourses(m,rows){const c=certCfg();const have=new Set(rows.map(r=>r.cid).filter(Boolean));let n=0;
  S.edu.courses.filter(x=>x.date.startsWith(m)&&x.teacher&&x.status!=='已取消'&&!calHolidays()[x.date]).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''))).forEach(x=>{if(have.has(x.id))return;
    rows.push({id:uid(),cid:x.id,dept:c.depts[x.teacher]||'',name:x.teacher,date:(+x.date.slice(5,7))+'/'+(+x.date.slice(8,10)),topic:x.topic||'',hours:x.hours||hoursFromTime(x.time)||'',cls:'C類/1倍'});n++});return n}
function certView(ed){const m=TAB.certM||TAB.eduM||ym();const c=certCfg();let mo=certMonth(m);
  if(!mo&&ed){mo=c.months[m]={rows:[]};certFromCourses(m,mo.rows);save()}
  const rows=mo?mo.rows:[];const tot=rows.reduce((s,r)=>s+(+r.hours||0),0);
  const inp=(r,f,w,ph)=>`<input data-cf="${f}" data-cr="${r.id}" value="${esc(r[f]??'')}" placeholder="${ph||''}" style="width:${w}"${ed?'':' disabled'}>`;
  let h=`<div class="calhero"><div><div class="en-k">${m.slice(0,4)} · TEACHING HOURS</div><h2>授課時數認證申請表</h2><div class="bar" style="margin:10px 0 0"><button class="btn sm" aria-label="上個月" onclick="TAB.certM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" value="${m}" onchange="TAB.certM=this.value;render()"><button class="btn sm" aria-label="下個月" onclick="TAB.certM=shiftM('${m}',1);render()">${I('right',16)}</button><button class="btn p" onclick="certDocx('${m}')">下載 Word</button>${ed?`<button class="btn" onclick="certPull('${m}')">從月課表帶入</button>`:''}</div></div></div>`;
  h+=`<div class="bar">業務中心 <input value="${esc(c.center)}" style="width:90px" onchange="certCfg().center=this.value.trim();save()"${ed?'':' disabled'}> 業務中心<span class="sp"></span><span class="mute">授課年月：${+m.slice(0,4)-1911} 年 ${+m.slice(5)} 月・共 ${rows.length} 筆・${Math.round(tot*10)/10} 小時</span></div>`;
  h+=`<div class="tw"><table class="calt certt"><thead><tr><th style="width:110px">事業部</th><th style="width:110px">姓名</th><th style="width:76px">日期</th><th>課程名稱</th><th style="width:76px">授課時數</th><th style="width:118px">類別／倍數</th>${ed?'<th style="width:44px"></th>':''}</tr></thead><tbody>`;
  for(const r of rows)h+=`<tr><td>${inp(r,'dept','100%','事業部')}</td><td>${inp(r,'name','100%')}</td><td>${inp(r,'date','100%','12/3')}</td><td>${inp(r,'topic','100%')}</td><td>${inp(r,'hours','100%')}</td><td><select data-cf="cls" data-cr="${r.id}"${ed?'':' disabled'}>${CERT_CLS.map(x=>`<option${x===r.cls?' selected':''}>${x}</option>`).join('')}</select></td>${ed?`<td><button class="btn sm danger-t" aria-label="刪除" onclick="certRm('${m}','${r.id}')">✕</button></td>`:''}</tr>`;
  if(!rows.length)h+=`<tr><td colspan="7" class="empty-s">這個月還沒有有講師的課程。可以先到「月課表」填講師，再按「從月課表帶入」。</td></tr>`;
  h+=`</tbody></table></div>`;
  if(ed)h+=`<div class="bar"><button class="btn sm" onclick="certAdd('${m}')">${I('plus',14)}新增一列</button><span class="sp"></span><span class="mute">事業部填過一次，同一位講師下次會自動帶入。簽章欄留白，印出後簽。</span></div>`;
  h+=`<div class="note">註：未曾繳交「課程合規聲明書」者不予認證。流程：課程承辦填妥 → 單位主管簽核 → 當月月底前送組訓審核 → 區副總簽核 → 組訓於次月 5 號前送總公司訓練行政科。</div>`;
  return h+certYearCard()}
function certYearCard(){const y=TAB.eduY||String(new Date().getFullYear());const map={};S.edu.courses.filter(c=>c.date.startsWith(y)&&c.teacher&&c.status!=='已取消').forEach(c=>{const k=c.teacher;map[k]=map[k]||{n:0,h:0};map[k].n++;map[k].h+=+c.hours||0});
  const rows=Object.entries(map).sort((a,b)=>b[1].h-a[1].h);window._hrs=rows;
  return`<details class="card" style="margin-top:16px"><summary><b>全年講師時數統計</b></summary><div class="bar">年度 <input type="number" style="width:90px" value="${y}" onchange="TAB.eduY=this.value;render()"><span class="sp"></span><button class="btn sm" onclick="csv('講師時數_${y}.csv',['講師','堂數','時數'],window._hrs.map(([k,v])=>[k,v.n,v.h]))">匯出 Excel</button></div>${table(['講師','#堂數','#時數','證明'],rows.map(([k,v],i)=>[`<b>${esc(k)}</b>`,v.n,v.h,`<button class="btn sm" onclick="printCert(window._hrs[${i}][0],'${y}')">列印時數證明</button>`]),'這一年還沒有課程紀錄')}</details>`}
function certPull(m){const c=certCfg();const mo=c.months[m]=c.months[m]||{rows:[]};const n=certFromCourses(m,mo.rows);save();render();toast(n?`帶入 ${n} 筆`:'月課表沒有新的課程')}
function certAdd(m){const c=certCfg();const mo=c.months[m]=c.months[m]||{rows:[]};mo.rows.push({id:uid(),dept:'',name:'',date:'',topic:'',hours:'',cls:'C類/1倍'});save();render()}
function certRm(m,id){const mo=certMonth(m);if(!mo)return;mo.rows=mo.rows.filter(r=>r.id!==id);save();render()}
function certEdit(el){const m=TAB.certM||TAB.eduM||ym();const mo=certMonth(m);if(!mo)return;const r=mo.rows.find(x=>x.id===el.dataset.cr);if(!r)return;const f=el.dataset.cf;r[f]=el.value.trim();
  if((f==='dept'||f==='name')&&r.name&&r.dept){certCfg().depts[r.name]=r.dept;for(const o of mo.rows)if(o!==r&&o.name===r.name&&!o.dept){o.dept=r.dept;const d=document.querySelector(`[data-cf="dept"][data-cr="${o.id}"]`);if(d)d.value=r.dept}}
  if(f==='name'&&!r.dept&&certCfg().depts[r.name]){r.dept=certCfg().depts[r.name];const d=document.querySelector(`[data-cf="dept"][data-cr="${r.id}"]`);if(d)d.value=r.dept}
  save()}
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.cf)certEdit(e.target)});
function xmlEsc(s){return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
let certLibP=null;function certLib(){if(window.JSZip&&window.CERT_TPL)return Promise.resolve(true);
  if(!certLibP)certLibP=Promise.all(['lib/jszip.min.js','lib/cert-tpl.js'].map(src=>window.JSZip&&src.includes('jszip')?true:new Promise(ok=>{const s=document.createElement('script');s.src=src;s.onload=()=>ok(true);s.onerror=()=>ok(false);document.head.appendChild(s)}))).then(r=>r.every(Boolean));
  return certLibP}
async function certDocx(m){const mo=certMonth(m);const rows=(mo?mo.rows:[]).filter(r=>r.name||r.topic);
  if(!await certLib()){toast('公版檔載入失敗，請連上網路後再試');return}
  try{const T=window.CERT_TPL;const zip=await JSZip.loadAsync(Uint8Array.from(atob(T.docx),ch=>ch.charCodeAt(0)));
    let x=await zip.file('word/document.xml').async('string');
    const blank={dept:'',name:'',date:'',topic:'',hours:'',cls:''};const list=[...rows];while(list.length<9)list.push(blank);
    const rx=list.map(r=>[r.dept,r.name,r.date,r.topic,r.hours,r.name||r.topic?r.cls:''].reduce((t,v,i)=>t.replace('{{c'+i+'}}',xmlEsc(v)),T.row)).join('');
    x=x.replace('{{ROWS}}',rx).replace('{{C}}',xmlEsc(certCfg().center)).replace('{{Y}}',String(+m.slice(0,4)-1911)).replace('{{M}}',String(+m.slice(5)));
    zip.file('word/document.xml',x);const out=await zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
    dl(`授課時數認證申請表-${+m.slice(0,4)-1911}_${+m.slice(5)}.docx`,new Blob([out],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));toast('已產生 Word')}
  catch(e){console.warn(e);toast('產生失敗，請再試一次')}}
