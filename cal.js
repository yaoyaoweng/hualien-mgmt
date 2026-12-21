/* ========== 課程行事曆（整合自「課程行事曆產生器」） ========== */
const CAL_HOL_SEED={'2026-12-25':'放假｜行憲紀念日｜12/25–12/27 連假','2027-01-01':'放假｜元旦｜1/1–1/3 連假','2027-02-04':'放假｜春節假期｜2/4–2/10 連假','2027-02-05':'放假｜除夕','2027-02-06':'放假｜春節・初一','2027-02-07':'放假｜春節・初二','2027-02-08':'放假｜春節・初三','2027-02-09':'放假｜春節補假','2027-02-10':'放假｜春節補假','2027-02-28':'放假｜和平紀念日｜2/27–3/1 連假','2027-03-01':'放假｜和平紀念日補假｜2/27–3/1 連假','2027-04-04':'放假｜兒童節｜4/3–4/6 連假','2027-04-05':'放假｜清明節','2027-04-06':'放假｜兒童節補假','2027-04-30':'放假｜勞動節補假｜4/30–5/2 連假','2027-05-01':'放假｜勞動節｜4/30–5/2 連假','2027-06-09':'放假｜端午節','2027-09-15':'放假｜中秋節','2027-09-28':'放假｜孔子誕辰紀念日（教師節）','2027-10-10':'放假｜國慶日｜10/9–10/11 連假','2027-10-11':'放假｜國慶日補假','2027-10-25':'放假｜臺灣光復暨金門古寧頭大捷紀念日｜10/23–10/25 連假','2027-12-24':'放假｜行憲紀念日補假｜12/24–12/26 連假','2027-12-25':'放假｜行憲紀念日','2027-12-31':'放假｜2028 元旦補假｜12/31–2028/1/2 連假'};
const CAL_CATS=[['','—'],['產','產'],['壽','壽'],['產壽','產、壽'],['內','內']];
const CAL_TIMES=['09:00–10:00','09:00–10:30','10:00–10:30','10:30–12:00','13:30–15:00','13:30–16:30','14:00–17:00'];
const CAL_THEME={1:[37,62,87,233,244,245],2:[118,44,62,249,237,240],3:[57,95,97,237,246,240],4:[50,95,81,239,246,235],5:[116,71,89,250,238,240],6:[36,87,73,234,245,236],7:[35,83,107,237,245,249],8:[77,71,117,242,239,250],9:[102,69,43,251,243,230],10:[46,68,112,238,242,249],11:[66,88,81,238,244,238],12:[37,77,74,237,245,241]};
const WKN=['一','二','三','四','五','六'];
function calCfg(){S.edu.cal=Object.assign({hosts:[],venues:[],extra:{},holidays:{},seeded:false},S.edu.cal||{});const c=S.edu.cal;
  if(!c.seeded){if(typeof can==='function'&&can('edu')){if(!Object.keys(c.holidays).length)c.holidays={...CAL_HOL_SEED};c.seeded=true}
    else if(!Object.keys(c.holidays).length)return{...c,holidays:{...CAL_HOL_SEED}}}  /* 沒有教育組權限：只顯示預設放假日，不寫回資料 */
  return c}
function calHolidays(){return calCfg().holidays||{}}
function dayCourses(ds){return S.edu.courses.filter(c=>c.date===ds).sort((a,b)=>(a.ord??0)-(b.ord??0)||(a.time||'').localeCompare(b.time||''))}
function calRows(m){const[Y,M]=m.split('-').map(Number);const days=new Date(Y,M,0).getDate();const off=(new Date(Y,M-1,1).getDay()+6)%7;const ex=(calCfg().extra[m]||[]);const H=calHolidays();const rows=[];
  for(let d=1;d<=days;d++){const ds=m+'-'+pad(d),key=pad(M)+'-'+pad(d),w=new Date(Y,M-1,d).getDay(),wk=Math.floor((d-1+off)/7)+1;
    if(H[ds])rows.push({ds,key,d,w,wk,hol:H[ds]});else if(w===1||w===3||w===5||ex.includes(key)||dayCourses(ds).length)rows.push({ds,key,d,w,wk,extraDay:!(w===1||w===3||w===5)})}
  const map={};let n=0;for(const r of rows){if(!(r.wk in map))map[r.wk]=++n;r.wk=map[r.wk]}return rows}
function drawHostOn(ds){const r=S.edu.draw.rows.find(x=>x.date===ds&&x.type==='主持');return r?r.name:''}
function hostOf(c){return c.host||drawHostOn(c.date)||''}
function catTopic(c){return(c.cat?'（'+c.cat.split('').join('）（')+'）':'')+(c.topic||'')}
function hoursFromTime(t){const m=String(t||'').match(/(\d{1,2}):(\d{2})\s*[–\-~～]\s*(\d{1,2}):(\d{2})/);if(!m)return'';const h=((+m[3])*60+(+m[4])-(+m[1])*60-(+m[2]))/60;return h>0?Math.round(h*10)/10:''}
function filledC(c){return c&&(c.topic||c.teacher||c.host||c.venue||c.cat)}

/* --- 月課表（行事曆編輯表） --- */
function calEditor(m,ed){const rows=calRows(m);const[Y,M]=m.split('-').map(Number);const cfg=calCfg();
  const lects=[...new Set(S.edu.courses.map(c=>c.teacher).filter(Boolean))];
  let h=`<datalist id="calTimes">${CAL_TIMES.map(t=>`<option value="${t}">`).join('')}</datalist><datalist id="calLects">${lects.map(t=>`<option value="${esc(t)}">`).join('')}</datalist>`;
  h+=`<div class="tw"><table class="calt"><colgroup><col style="width:84px"><col style="width:48px"><col style="width:78px"><col><col style="width:134px"><col style="width:130px"><col style="width:120px"><col style="width:120px"><col style="width:${ed?120:44}px"></colgroup><thead><tr><th>日期</th><th>星期</th><th>類別</th><th>課程主題</th><th>時間</th><th>講師</th><th>主持</th><th>主場</th><th></th></tr></thead><tbody>`;
  let wk=0;
  const sel=(f,list,v,ph,id)=>`<select data-f="${f}" data-id="${id}" class="${v?'':'empty'}"><option value="">${esc(ph||'選擇')}</option>${[...new Set([...list,...(v?[v]:[])])].map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('')}</select>`;
  for(const r of rows){
    if(r.wk!==wk){wk=r.wk;h+=`<tr class="band"><td colspan="9">第${WKN[wk-1]}週</td></tr>`}
    const dl=`${pad(M)}/${pad(r.d)}`;
    if(r.hol){h+=`<tr class="hol"><td>${dl}</td><td class="c">${WD[r.w]}</td><td colspan="7">${esc(r.hol)}</td></tr>`;continue}
    let cs=dayCourses(r.ds);const list=cs.length?cs:[{id:'new:'+r.ds,date:r.ds}];
    list.forEach((c,i)=>{const id=c.id;const dh=drawHostOn(r.ds);
      const cells=ed?`<td><select data-f="cat" data-id="${id}" class="${c.cat?'':'empty'}">${CAL_CATS.map(([v,t])=>`<option value="${v}"${v===(c.cat||'')?' selected':''}>${t}</option>`).join('')}</select></td>
        <td><input data-f="topic" data-id="${id}" value="${esc(c.topic||'')}" placeholder="${i===0&&r.w===3&&!r.extraDay?'待總公司提供':'輸入課程主題'}" maxlength="60"></td>
        <td><input data-f="time" data-id="${id}" list="calTimes" value="${esc(c.time||'')}" placeholder="時間" maxlength="20"></td>
        <td><input data-f="teacher" data-id="${id}" list="calLects" value="${esc(c.teacher||'')}" placeholder="講師" maxlength="30"></td>
        <td>${sel('host',cfg.hosts,c.host||'',dh?'抽籤：'+dh:'選擇',id)}</td><td>${sel('venue',cfg.venues,c.venue||'','選擇',id)}</td>`
        :`<td>${esc(c.cat||'')}</td><td><b>${esc(c.topic||'')}</b>${c.status==='已取消'?' <span class="tag bad">已取消</span>':''}</td><td>${esc(c.time||'')}</td><td>${esc(c.teacher||'')}</td><td>${esc(hostOf(c))}</td><td>${esc(c.venue||'')}</td>`;
      const acts=i===0?`<button class="ic-b" title="複製這天的 LINE 通知" onclick="copyDayNotice('${r.ds}')">LINE</button>${ed?`<button class="ic-b" title="新增當天其他課程" aria-label="新增當天其他課程" onclick="calAdd('${r.ds}')">＋</button>${c.id&&!String(c.id).startsWith('new:')?`<button class="ic-b" title="更多欄位" aria-label="更多欄位" onclick="editCourse('${c.id}')">⋯</button>`:''}${r.extraDay&&!cs.length?`<button class="ic-b" title="移除這一天" aria-label="移除這一天" onclick="calRmDay('${m}','${r.key}')">✕</button>`:''}`:''}`
        :ed?`<button class="ic-b" title="更多欄位" aria-label="更多欄位" onclick="editCourse('${c.id}')">⋯</button><button class="ic-b" title="刪除這堂課" aria-label="刪除這堂課" onclick="calRm('${c.id}')">✕</button>`:'';
      h+=i===0?`<tr><td class="d">${dl}</td><td class="c w">${WD[r.w]}</td>${cells}<td class="acts">${acts}</td></tr>`:`<tr class="sub"><td colspan="2" class="sublab">└ 加開</td>${cells}<td class="acts">${acts}</td></tr>`})}
  h+=`</tbody></table></div>`;
  if(ed){const used=new Set(rows.map(r=>r.key));const free=[];const days=new Date(Y,M,0).getDate();for(let d=1;d<=days;d++){const k=pad(M)+'-'+pad(d);if(!used.has(k))free.push(`<option value="${k}">${pad(M)}/${pad(d)}（${WD[new Date(Y,M-1,d).getDay()]}）</option>`)}
    h+=`<div class="bar" style="margin-top:12px"><span class="mute">一、三、五以外的日子也有課？</span><select id="calFree">${free.join('')}</select><button class="btn sm" onclick="calAddDay('${m}')">加入這一天</button></div>`}
  return h}
function calFind(id){return S.edu.courses.find(c=>c.id===id)}
function calEdit(el,soft){const id=el.dataset.id,f=el.dataset.f;let v=el.value.trim();if(el.tagName==='SELECT')el.classList.toggle('empty',!v);
  let c=calFind(id);
  if(!c){if(!String(id).startsWith('new:')||!v)return;const ds=id.slice(4);c={id:uid(),date:ds,time:'',topic:'',teacher:'',status:'正常',ord:dayCourses(ds).length};S.edu.courses.push(c);
    document.querySelectorAll(`[data-id="${id}"]`).forEach(x=>x.dataset.id=c.id)}
  c[f]=v;if(f==='time'&&!c.hoursManual){c.hours=hoursFromTime(v)||c.hours||''}
  if(!soft&&!filledC(c)&&!c.time&&!c.place){S.edu.courses=S.edu.courses.filter(x=>x!==c);save();gcalQueue(c.date);render();return}
  save();gcalQueue(c.date);if(!soft&&String(id).startsWith('new:'))render()}
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('.calt')&&e.target.dataset.f)calEdit(e.target,true)});
document.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('.calt')&&e.target.dataset.f)calEdit(e.target,false)});
function calAdd(ds){const n=dayCourses(ds);if(!n.length){S.edu.courses.push({id:uid(),date:ds,time:'09:00–10:00',hours:1,topic:'',status:'正常',ord:0})}S.edu.courses.push({id:uid(),date:ds,time:'',topic:'',status:'正常',ord:dayCourses(ds).length});save();render()}
function calRm(id){confirmBox('刪除這堂課？',()=>{const c=calFind(id);if(c&&c.planKey)S.edu.plan.deleted=[...(S.edu.plan.deleted||[]),c.planKey];S.edu.courses=S.edu.courses.filter(x=>x.id!==id);log('刪除課程');if(c)gcalQueue(c.date)})}
function calAddDay(m){const k=$('#calFree').value;if(!k)return;const c=calCfg();c.extra[m]=[...(c.extra[m]||[]),k];log('加開課程日 '+m+'-'+k.slice(3));save();render();toast('已加入 '+k.replace('-','/'))}
function calRmDay(m,k){const c=calCfg();c.extra[m]=(c.extra[m]||[]).filter(x=>x!==k);save();render()}

/* --- LINE 通知（格式沿用原課程行事曆） --- */
function noticeFor(ds,isTom){const d=new Date(ds+'T00:00');const w=d.getDay();if(calHolidays()[ds])return'';const cs=dayCourses(ds).filter(c=>filledC(c)&&c.status!=='已取消');if(!cs.length)return'';
  const mwf=(w===1||w===3||w===5);const when=(isTom?'明天 ':'')+`${d.getMonth()+1}/${d.getDate()}（${WD[w]}）`;const L=['📢 公勝花蓮 @All'];
  if(cs.length===1){const c=cs[0];L.push(`📅 ${when}${mwf?'早會':'課程'}`);if(c.time)L.push(`⏰ ${c.time}`);L.push('');if(catTopic(c))L.push(`📖 主題：${catTopic(c)}`);if(c.teacher)L.push(`🎤 講師：${c.teacher}`);if(hostOf(c))L.push(`🙋 主持：${hostOf(c)}`)}
  else{L.push(`📅 ${when}課程`);cs.forEach((c,i)=>{L.push('');L.push('⏰ '+[c.time,i===0&&mwf?'早會':'加開課程'].filter(Boolean).join(' '));if(catTopic(c))L.push(`📖 ${catTopic(c)}`);const p=[c.teacher&&`🎤 ${c.teacher}`,hostOf(c)&&`🙋 ${hostOf(c)}`].filter(Boolean).join('　');if(p)L.push(p)})}
  L.push('');L.push(mwf?'🚪 08:50 進場，邀約夥伴一起來 🙌':'🙌 邀約夥伴一起來');return L.join('\n')}
function copyDayNotice(ds){const t=noticeFor(ds,ds===addDays(today(),1));if(!t){toast('這天還沒有填課程');return}copy(t)}
function lineView(m){const tk=addDays(today(),1);let rows=calRows(m).filter(r=>!r.hol);rows.sort((a,b)=>(b.ds===tk)-(a.ds===tk));
  return`<div class="note">每天晚上把「明天」的通知複製貼到 LINE 群組。${typeof rmCfg==='function'&&rmCfg().on?`每晚 ${rmCfg().time} ${esc(pName('edu'))} 會在首頁提醒（可到「課表設定」調整）。`:''}${tk.slice(0,7)!==m?` <button class="btn sm" onclick="TAB.eduM='${tk.slice(0,7)}';render()">跳到明天的月份</button>`:''}</div><div class="ncards">${rows.map(r=>{const t=noticeFor(r.ds,r.ds===tk);const n=dayCourses(r.ds).filter(filledC).length;
    return`<div class="ncard${r.ds===tk?' tom':''}"><div class="nh"><b>${fmtD(r.ds)}</b>${r.ds===tk?'<span class="tag ok">明天</span>':!n?'<span class="tag w">尚未填課程</span>':n>1?`<span class="mute">${n} 堂課</span>`:''}</div><pre>${n?esc(t):'填好課程後，這裡會自動產生通知文字。'}</pre>${n?`<div class="bar" style="margin:6px 0 0"><button class="btn sm${r.ds===tk?' p':''}" onclick="${r.ds>=today()&&(can('edu')||ROLE==='boss')?`rmCopyMark('${r.ds}')`:`copyDayNotice('${r.ds}')`}">${r.ds>=today()&&(can('edu')||ROLE==='boss')?'複製並標記已轉發':'複製'}</button>${typeof rmSentTag==='function'?rmSentTag(r.ds):''}</div>`:''}</div>`}).join('')||'<div class="empty-s">這個月沒有課程日</div>'}</div>`}

/* --- 課表設定：主持名單、主場名單、假日、匯入舊資料 --- */
function calSettings(ed){const c=calCfg();const H=c.holidays;const y=(TAB.eduM||ym()).slice(0,4);
  const chips=(k,lab)=>`<div><h3><span class="ttl">${lab}</span></h3><div class="chips2">${c[k].map((n,i)=>`<span class="chip2">${esc(n)}${ed?`<button aria-label="刪除 ${esc(n)}" onclick="S.edu.cal['${k}'].splice(${i},1);save();render()">×</button>`:''}</span>`).join('')||'<span class="mute">還沒有名單</span>'}</div>${ed?`<div class="bar" style="margin:8px 0 0"><input id="add_${k}" placeholder="輸入姓名" maxlength="20" style="width:160px"><button class="btn sm" onclick="calAddName('${k}')">新增</button></div>`:''}</div>`;
  return(typeof rmSettings==='function'?rmSettings(ed):'')+`<div class="card" style="margin-bottom:16px"><div class="grid g2">${chips('hosts','主持名單')}${chips('venues','主場名單')}</div><p class="mute" style="margin-bottom:0">主持沒有選時，會自動帶入「主持／記錄」抽籤的結果。</p></div>
  <div class="card" style="margin-bottom:16px"><h3><span class="ttl">放假日</span><span class="sp"></span><span class="mute">${Object.keys(H).filter(d=>d.startsWith(y)).length} 天（${y} 年）</span></h3><p class="mute" style="margin-top:0">一行一天：「日期｜說明」，例如 2027-06-09｜放假｜端午節。放假日會顯示在課表上，抽籤、值星、年度預排也會自動跳過。</p><textarea id="calHol" rows="8" ${ed?'':'disabled'}>${esc(Object.keys(H).sort().map(d=>d+'｜'+H[d]).join('\n'))}</textarea>${ed?`<div style="margin-top:8px"><button class="btn" onclick="saveHol()">儲存放假日</button></div>`:''}</div>
  ${ed?`<div class="card"><h3><span class="ttl">從舊版「課程行事曆」匯入</span></h3><p class="mute" style="margin-top:0">把你之前在「課程行事曆產生器」填的課程、主持名單、主場名單搬進來。重複的課程會略過。</p><div class="bar" style="margin:0"><button class="btn p" onclick="importOldCal()">從這台裝置讀取舊資料</button><button class="btn" onclick="importOldCalFile()">選擇舊版備份檔</button></div></div>`:''}`}
function calAddName(k){const v=$('#add_'+k).value.trim();if(!v)return;const c=calCfg();if(!c[k].includes(v))c[k].push(v);save();render()}
function saveHol(){const c=calCfg();const out={};for(const l of splitLines($('#calHol').value)){const i=l.search(/[｜|]/);const d=(i<0?l:l.slice(0,i)).trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){toast('日期格式要像 2027-06-09：'+l.slice(0,20));return}out[d]=i<0?'放假':l.slice(i+1).trim()}c.holidays=out;log('更新放假日 '+Object.keys(out).length+' 天');save();render();toast('已儲存')}
function oldCalToCourses(o){if(!o||!o.months)throw new Error('不是課程行事曆的資料');const c=calCfg();let n=0,sk=0;
  for(const k of ['hosts','venues'])for(const v of (o.settings&&o.settings[k])||[])if(!c[k].includes(v))c[k].push(v);
  for(const[mk,md]of Object.entries(o.months)){const id=String(mk).includes('-')?String(mk):(o.year||2027)+'-'+String(mk).padStart(2,'0');const Y=id.slice(0,4);
    if((md.extra||[]).length)c.extra[id]=[...new Set([...(c.extra[id]||[]),...md.extra])];
    for(const[key,ents]of Object.entries(md.entries||{})){const ds=Y+'-'+key;(ents||[]).forEach((e,i)=>{if(!(e.topic||e.lecturer||e.host||e.venue||e.cat))return;
      if(S.edu.courses.some(x=>x.date===ds&&(x.topic||'')===(e.topic||'')&&(x.time||'')===(e.time||''))){sk++;return}
      S.edu.courses.push({id:uid(),date:ds,ord:i,cat:e.cat||'',topic:e.topic||'',time:e.time||'',teacher:e.lecturer||'',host:e.host||'',venue:e.venue||'',hours:hoursFromTime(e.time)||'',status:'正常',src:'舊版匯入'});n++})}}
  log('從舊版課程行事曆匯入 '+n+' 堂');return[n,sk]}
function importOldCal(){let o=null;try{o=JSON.parse(localStorage.getItem('hl-training-cal-2027')||'null')}catch(e){}
  if(!o||!o.months||!Object.keys(o.months).length){toast('這台裝置沒有舊版課程行事曆的資料，請改用「選擇舊版備份檔」',4000);return}
  confirmBox('在這台裝置找到舊版課程行事曆的資料，要匯入嗎？',()=>{const[n,sk]=oldCalToCourses(o);toast(`已匯入 ${n} 堂課${sk?'，略過重複 '+sk+' 堂':''}`,4000)})}
function importOldCalFile(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{try{const o=JSON.parse(await i.files[0].text());const[n,sk]=oldCalToCourses(o);save();render();toast(`已匯入 ${n} 堂課${sk?'，略過重複 '+sk+' 堂':''}`,4000)}catch(e){toast(e.message||'檔案格式不正確')}};i.click()}

/* --- 公版課表圖檔（2000×2828，表頭頁尾圖沿用原課程行事曆） --- */
let artP=null;function loadArt(){if(window.CAL_ART)return Promise.resolve(window.CAL_ART);if(!artP)artP=new Promise(ok=>{const s=document.createElement('script');s.src='lib/calendar-art.js';s.onload=()=>ok(window.CAL_ART||null);s.onerror=()=>ok(null);document.head.appendChild(s)});return artP}
function artKey(p,m){const[y,mm]=m.split('-').map(Number);return y===2027?p+mm:p+m}
const imgCache={};function getArt(k){return new Promise(async ok=>{const A=await loadArt();if(!A||!A[k])return ok(null);if(imgCache[k]&&imgCache[k].complete)return ok(imgCache[k]);const im=new Image();imgCache[k]=im;im.onload=()=>ok(im);im.onerror=()=>ok(null);im.src=A[k]})}
async function hasArt(m){const A=await loadArt();return!!(A&&A[artKey('h',m)])}
function wrapLines(ctx,text,maxW){const out=[];let line='';for(const ch of text){if(ctx.measureText(line+ch).width>maxW&&line){let carry='';if(/[（(「]$/.test(line)){carry=line.slice(-1);line=line.slice(0,-1)}else if(/^[）)」，。、]$/.test(ch)){carry=line.slice(-1);line=line.slice(0,-1)}out.push(line);line=carry+ch}else line+=ch}if(line)out.push(line);return out}
async function renderCalMonth(m,ctx){const FONT='"Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei","PingFang TC",sans-serif';const mm=+m.slice(5);const th=CAL_THEME[mm];const rgb=(a,o=0)=>`rgb(${a[o]},${a[o+1]},${a[o+2]})`;const dark=rgb(th),band=rgb(th,3);
  const LINEc='rgb(209,220,225)',DATEBG='rgb(241,246,248)',HOLBG='rgb(255,240,228)',HOLTX='rgb(139,64,37)',HOLBAR='rgb(169,110,86)',BODY='rgb(38,52,60)',TOP=588,BOT=2386;
  if(document.fonts&&document.fonts.load){try{await Promise.all(['700','500'].map(w=>document.fonts.load(`${w} 40px "Noto Sans TC"`,'0123456789第週放假課程'+calRows(m).map(r=>(r.hol||'')+dayCourses(r.ds).map(c=>catTopic(c)+c.teacher+hostOf(c)+(c.venue||'')).join('')).join(''))))}catch(e){}}
  const[h,f]=await Promise.all([getArt(artKey('h',m)),getArt(artKey('f',m))]);ctx.fillStyle='rgb(248,250,251)';ctx.fillRect(0,0,2000,2828);if(h)ctx.drawImage(h,0,0);if(f)ctx.drawImage(f,0,2388);
  const rows=calRows(m);const items=[];let lw=0;for(const r of rows){if(r.wk!==lw){items.push({t:'band',wk:r.wk});lw=r.wk}items.push(r.hol?{t:'hol',r}:{t:'day',r,n:Math.max(1,dayCourses(r.ds).filter(c=>c.status!=='已取消').length)})}
  const BAND=52,HOLH=60;const fixed=items.reduce((s,i)=>s+(i.t==='band'?BAND:i.t==='hol'?HOLH:0),0);const lines=items.reduce((s,i)=>s+(i.t==='day'?i.n:0),0);const lineH=lines?(BOT-TOP-fixed)/lines:0;
  let y=TOP;ctx.textBaseline='middle';const vline=(x,y0,y1)=>{ctx.fillStyle=LINEc;ctx.fillRect(x,y0,2,y1-y0)};
  const fitFont=(t,w,size,maxW,min)=>{let s=size;ctx.font=`${w} ${s}px ${FONT}`;while(s>min&&ctx.measureText(t).width>maxW){s--;ctx.font=`${w} ${s}px ${FONT}`}};
  for(const it of items){const hgt=it.t==='band'?BAND:it.t==='hol'?HOLH:lineH*it.n;const y0=Math.round(y),y1=Math.round(y+hgt);ctx.fillStyle=LINEc;ctx.fillRect(104,y0,1794,2);const cy=(y0+2+y1)/2;
    if(it.t==='band'){ctx.fillStyle=band;ctx.fillRect(106,y0+2,1790,y1-y0-2);ctx.fillStyle=dark;ctx.font=`700 30px ${FONT}`;ctx.textAlign='left';ctx.fillText('第'+WKN[it.wk-1]+'週',135,cy+1)}
    else if(it.t==='hol'){const r=it.r;ctx.fillStyle=HOLBG;ctx.fillRect(106,y0+2,1790,y1-y0-2);vline(282,y0,y1);vline(408,y0,y1);ctx.fillStyle=HOLTX;ctx.textAlign='center';ctx.font=`700 34px ${FONT}`;ctx.fillText(pad(mm)+'/'+pad(r.d),192,cy+1);ctx.font=`700 31px ${FONT}`;ctx.fillText(WD[r.w],346,cy+1);
      ctx.textAlign='left';let x=436;const segs=r.hol.split('｜');let fs=32;ctx.font=`700 ${fs}px ${FONT}`;const tw=()=>segs.reduce((s,t)=>s+ctx.measureText(t).width,0)+(segs.length-1)*30;while(fs>24&&tw()>1430){fs--;ctx.font=`700 ${fs}px ${FONT}`}
      segs.forEach((t,i)=>{if(i){ctx.fillStyle=HOLBAR;ctx.fillRect(x+14,cy-16,2,32);x+=30;ctx.fillStyle=HOLTX}ctx.fillText(t,x,cy+1);x+=ctx.measureText(t).width})}
    else{const r=it.r,cs=dayCourses(r.ds).filter(c=>c.status!=='已取消');ctx.fillStyle=DATEBG;ctx.fillRect(106,y0+2,302,y1-y0-2);ctx.fillStyle='#fff';ctx.fillRect(410,y0+2,1486,y1-y0-2);for(const x of[282,408,910,1144,1556,1716])vline(x,y0,y1);
      ctx.fillStyle=dark;ctx.textAlign='center';ctx.font=`700 34px ${FONT}`;ctx.fillText(pad(mm)+'/'+pad(r.d),192,cy+1);ctx.font=`700 31px ${FONT}`;ctx.fillText(WD[r.w],346,cy+1);
      for(let k=0;k<it.n;k++){const sy0=y0+2+(y1-y0-2)*k/it.n,sy1=y0+2+(y1-y0-2)*(k+1)/it.n,scy=(sy0+sy1)/2,sh=sy1-sy0;if(k>0){ctx.fillStyle=LINEc;ctx.fillRect(410,Math.round(sy0)-1,1486,2)}const c=cs[k];if(!filledC(c))continue;ctx.fillStyle=BODY;const base=Math.min(34,Math.max(20,sh*.32));
        const topic=catTopic(c);if(topic){ctx.textAlign='left';let fs=base;ctx.font=`500 ${fs}px ${FONT}`;let ls=wrapLines(ctx,topic,452);while(fs>18&&(ls.length>2||ls.length*fs*1.25>sh-8)){fs--;ctx.font=`500 ${fs}px ${FONT}`;ls=wrapLines(ctx,topic,452)}ls=ls.slice(0,Math.max(1,Math.floor((sh-6)/(fs*1.25))));ls.forEach((l,i)=>ctx.fillText(l,436,scy+(i-(ls.length-1)/2)*fs*1.25+1))}
        ctx.textAlign='center';const cell=(t,x0,x1)=>{if(!t)return;fitFont(t,500,base,x1-x0-24,16);ctx.fillText(t,(x0+x1)/2,scy+1)};cell(c.time,912,1144);cell(c.teacher,1146,1556);cell(hostOf(c),1558,1716);cell(c.venue,1718,1896)}}
    y+=hgt}
  vline(104,TOP,BOT);vline(1896,TOP,BOT);ctx.fillStyle=LINEc;ctx.fillRect(104,BOT,1794,2)}
async function calMonthBlob(m){const c=document.createElement('canvas');c.width=2000;c.height=2828;await renderCalMonth(m,c.getContext('2d'));return new Promise(ok=>c.toBlob(ok,'image/png'))}
async function calImage(m){if(!(await hasArt(m))){return courseImage(m)}toast('正在產生課表圖…');const blob=await calMonthBlob(m);const name=`${m}_課程活動行事曆.png`;
  try{const file=new File([blob],name,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[file]})&&/Mobi|Android|iPhone/i.test(navigator.userAgent)){await navigator.share({files:[file],title:name});return}}catch(e){}
  dl(name,blob);toast('已下載 '+name)}
async function calPreview(m){const ok=await hasArt(m);if(!ok){toast('這個月沒有公版表頭圖，改用簡易課表圖');return courseImage(m)}
  modal(`<h2>${m.slice(0,4)} 年 ${+m.slice(5)} 月 預覽</h2><canvas id="calPv" width="2000" height="2828" style="width:100%;height:auto;border:1px solid var(--line);border-radius:8px"></canvas><div class="acts"><button class="btn" onclick="closeModal()">關閉</button><button class="btn p" onclick="calImage('${m}')">下載 PNG</button></div>`,async mm=>{await renderCalMonth(m,mm.querySelector('#calPv').getContext('2d'))})}
async function calZipYear(y){const A=await loadArt();const ms=[];for(let i=1;i<=12;i++){const m=y+'-'+pad(i);if(A&&A[artKey('h',m)])ms.push(m)}if(!ms.length){toast(y+' 年沒有公版表頭圖');return}
  toast(`正在產生 ${ms.length} 張圖…`,4000);const files=[];for(const m of ms){const b=await calMonthBlob(m);files.push({name:`${m}_課程活動行事曆.png`,data:new Uint8Array(await b.arrayBuffer())})}dl(`${y}_課程活動行事曆_全年.zip`,await zipBuild(files));toast('已下載全年 ZIP')}
