/* ===== 會議記錄（總務財務組）：沿用舊版「經管及事業部會議紀錄產生器」的公司 Word 公版 ===== */
const MM = (() => {
  const FONT = '<w:rFonts w:ascii="微軟正黑體" w:hAnsi="微軟正黑體" w:cs="微軟正黑體" w:eastAsia="微軟正黑體"/>';
  const B28 = '<w:rPr><w:rFonts w:eastAsia="微軟正黑體" w:cs="微軟正黑體" w:ascii="微軟正黑體" w:hAnsi="微軟正黑體"/><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr>';
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const G = [2000, 2000], C = [2000, 330];
  const SIZES = [[24, 400], [22, 380], [22, 360], [21, 350], [20, 330]];

  // 把 content 展開成「版面行」: {text, ind}
  function layout(c) {
    const L = [];
    (c.admin || []).forEach((a, i) => L.push(i === 0 ? { t: '行政部分：\t※ ' + a, ind: G } : { t: '※ ' + a, ind: C }));
    const perf = c.perf || [];
    perf.forEach(l => L.push({ t: l }));
    L.push({ blank: true });
    L.push({ t: '二、經管會議討論事項' });
    (c.groups || []).forEach(([name, items]) => (items || []).forEach((it, i) =>
      L.push(i === 0 ? { t: `  *${name}：\t※ ${it}`, ind: G } : { t: '※ ' + it, ind: C })));
    L.push({ t: c.discussion || '三、經管各組討論事項：(待補)' });
    return L;
  }

  // 估算內容高度(pt)。W=可用寬度(twips)
  const W = 10400;
  function emWidth(s) { let w = 0; for (const ch of s) w += /[\u0000-ÿ]/.test(ch) ? 0.55 : 1; return w; }
  function estimate(c, sz, line) {
    const size = (sz || 24) / 2;
    let lines = 0;
    for (const p of layout(c)) {
      if (p.blank) { lines += 1; continue; }
      const left = p.ind ? p.ind[0] : 0;
      const hang = p.ind ? p.ind[1] : 0;
      const first = (W - (left - hang)) / 20 / size;       // 第一行可放的 em 數
      const rest = (W - left) / 20 / size;
      const t = p.t.replace(/\t/, '　');
      const w = emWidth(t);
      lines += w <= first ? 1 : 1 + Math.ceil((w - first) / rest);
    }
    return { lines, pt: lines * line / 20 };
  }
  const MAXPT = 532; // 380 行高下最多 28 行(實測 29 行已貼底、30 行換頁)

  function para(t, ind, sz, line) {
    const rpr = '<w:rPr>' + FONT + (sz ? `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>` : '<w:szCs w:val="24"/>') + '</w:rPr>';
    let runs = '';
    t.split('\t').forEach((seg, i) => {
      if (i) runs += `<w:r>${rpr}<w:tab/></w:r>`;
      if (seg) runs += `<w:r>${rpr}<w:t xml:space="preserve">${esc(seg)}</w:t></w:r>`;
    });
    const i = ind ? `<w:ind w:left="${ind[0]}" w:hanging="${ind[1]}"/>` : '';
    return '<w:p><w:pPr><w:pStyle w:val="Normal"/><w:tabs><w:tab w:val="clear" w:pos="480"/><w:tab w:val="left" w:pos="1640"/></w:tabs>' +
      `<w:spacing w:lineRule="exact" w:line="${line}"/>${i}<w:jc w:val="both"/><w:rPr>${FONT}<w:szCs w:val="24"/></w:rPr></w:pPr>` + runs + '</w:p>';
  }

  function fill(xml, c, sz, line, P, ps, body) {
    const lay = layout(c);
    const blankPara = P[19];
    const mid = [P[14]];
    lay.forEach(p => mid.push(p.blank ? blankPara : para(p.t, p.ind, sz, line)));
    let out = body.slice(0, ps[14].index) + mid.join('') + body.slice(ps[32].index + ps[32][0].length);
    const withText = (idx, text) => {
      const pp = P[idx].match(/^(<w:p><w:pPr>[\s\S]*?<\/w:pPr>)/)[1];
      const s = out.indexOf(P[idx]); if (s < 0) throw new Error('範本段落找不到 ' + idx);
      out = out.slice(0, s) + pp + `<w:r>${B28}<w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>` + out.slice(s + P[idx].length);
    };
    withText(13, c.subject || '');
    const m = P[3].match(/^(<w:p>[\s\S]*?<\/w:pPr><w:r><mc:AlternateContent>[\s\S]*?<\/mc:AlternateContent><\/w:r>)/);
    const s = out.indexOf(P[3]);
    out = out.slice(0, s) + m[1] + `<w:r>${B28}<w:t xml:space="preserve">${esc(c.date || '')}</w:t></w:r></w:p>` + out.slice(s + P[3].length);
    if (c.location) withText(4, '地 點 ' + c.location);
    if (c.chair) withText(5, '主 席 ' + c.chair);
    if (c.recorder) withText(6, '記 錄 ' + c.recorder);
    if (c.attendees) withText(9, c.attendees);
    return out;
  }

  async function build(JSZip, tplBytes, c, sz, line) {
    const zip = await JSZip.loadAsync(tplBytes);
    const xml = await zip.file('word/document.xml').async('string');
    const bi = xml.indexOf('<w:body>');
    const head = xml.slice(0, bi), body = xml.slice(bi);
    const ps = [...body.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)];
    if (ps.length !== 34) throw new Error('範本段落數不是 34');
    const P = ps.map(m => m[0]);
    zip.file('word/document.xml', head + fill(xml, c, sz, line, P, ps, body));
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  function pick(c, maxPt) {   // 回傳第一個放得下的 [sz,line]；都放不下回傳 null
    for (const [sz, line] of SIZES) if (estimate(c, sz, line).pt <= maxPt) return [sz, line];
    return null;
  }
  return { build, estimate, pick, layout, SIZES, MAXPT };
})();
const MIN_GROUPS=['訓練組','組發組','業推組','資訊組','總務組'];
const MIN_TR={};               /* 逐字稿只放在這台裝置的記憶體，不上傳雲端 */
let minLibP=null;
function minLib(){if(window.JSZip&&window.MIN_TPL)return Promise.resolve(true);
  if(!minLibP)minLibP=Promise.all(['lib/jszip.min.js','lib/minutes-tpl.js'].map(src=>new Promise(ok=>{const s=document.createElement('script');s.src=src;s.onload=()=>ok(true);s.onerror=()=>ok(false);document.head.appendChild(s)}))).then(r=>r.every(Boolean));
  return minLibP}
function minRoc(iso){if(!iso)return'';const[y,m,d]=iso.split('-').map(Number);return`${y-1911} 年 ${m} 月 ${d} 日`}
function minList(){return S.edu.minutes=S.edu.minutes||[]}
function minNorm(x){
  if(x.v===2)return x;
  if(x.title&&!x.subject)x.subject=x.title;
  if(x.place&&!x.location)x.location=x.place;
  if(x.host&&!x.chair)x.chair=x.host;
  if(x.attend&&!x.attendees)x.attendees=x.attend;
  if(!x.admin)x.admin=x.topics?splitLines(x.topics):[];
  if(!x.perf)x.perf=[];
  if(!x.groups)x.groups=MIN_GROUPS.map(g=>[g,[]]);
  if(!x.discussion)x.discussion=x.decisions?'三、經管各組討論事項：'+String(x.decisions).replace(/\n+/g,'；'):'三、經管各組討論事項：(待補)';
  x.v=2;return x}
function minContent(x){minNorm(x);return{date:minRoc(x.date),subject:x.subject||'',location:x.location||'',chair:x.chair||'',recorder:x.recorder||'',attendees:x.attendees||'',
  admin:(x.admin||[]).map(s=>String(s).replace(/^\s*※\s*/,'').trim()).filter(Boolean),
  perf:(x.perf||[]).map((s,i)=>i?'  '+String(s).trim():String(s).trim()).filter(s=>s.trim()),
  groups:(x.groups||[]).map(([n,it])=>[n||'未命名',(it||[]).map(s=>String(s).replace(/^\s*※\s*/,'').trim()).filter(Boolean)]).filter(g=>g[1].length),
  discussion:x.discussion||'三、經管各組討論事項：(待補)'}}
function minFit(x){const c=minContent(x),p=MM.pick(c,MM.MAXPT),e=MM.estimate(c,22,380);
  if(p)return{ok:true,t:`預估一頁放得下，字級約 ${p[0]/2}pt（內容約 ${e.lines} 行）`};
  return{ok:false,t:`內容偏長，縮到 10pt 也可能超過一頁，建議刪減約 ${Math.ceil((MM.estimate(c,20,330).pt-MM.MAXPT)/16.5)} 行`}}
function minFlags(x){const all=JSON.stringify(minContent(x));const a=(all.match(/待確認/g)||[]).length,b=(all.match(/待補/g)||[]).length;const f=[];
  if(a)f.push(`有 ${a} 處標了「待確認」，請對照簡報或錄音修正，並刪掉標記。`);if(b)f.push(`有 ${b} 處標了「待補」，請補上或保留。`);return f.join(' ')}

function minutesView(ed){
  const L=minList();
  if(TAB.minEdit){const x=L.find(m=>m.id===TAB.minEdit);if(x)return minEditor(minNorm(x),ed);TAB.minEdit=null}
  const rows=L.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  return`<div class="bar">${ed?`<button class="btn p" onclick="minNew()">${I('plus',15)}新增會議記錄</button>`:''}<span class="sp"></span><span class="mute">Word 使用公司「經管事業部會議記錄」公版</span></div>`+
   table(['日期','會議主旨','主席／記錄','狀態',''],rows.map(x=>{minNorm(x);const td=parseTodos(x.todos||'');return[fmtD(x.date),`<b>${esc(x.subject||'（未填主旨）')}</b>${td.length?`<br><span class="mute">待辦 ${td.length} 項</span>`:''}`,esc([x.chair,x.recorder].filter(Boolean).join('／')),`<span class="tag ${x.st==='已核對'?'ok':''}">${esc(x.st||'草稿')}</span>`,
     `<button class="btn sm" onclick="TAB.minEdit='${x.id}';render()">${ed?'編輯':'查看'}</button> <button class="btn sm" onclick="minutesDocx('${x.id}')">下載 Word</button>${ROLE==='boss'&&td.length?` <button class="btn sm" onclick="minutesToTasks('${x.id}')">待辦轉任務</button>`:''}`]}),'還沒有會議記錄')}

function minNew(){const L=minList();const last=L.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];const d=today();
  const x={id:uid(),v:2,date:d,subject:`${+d.slice(5,7)}月份事業部&經管會議`,location:last?.location||'',chair:last?.chair||'',recorder:last?.recorder||'',
    attendees:last?.attendees||'',admin:[],perf:[],groups:MIN_GROUPS.map(g=>[g,[]]),discussion:'三、經管各組討論事項：(待補)',todos:'',st:'草稿'};
  L.push(x);log('新增會議記錄：'+x.subject);save();TAB.minEdit=x.id;render()}

function minEditor(x,ed){const dis=ed?'':' disabled';const v=k=>esc(x[k]||'');const fit=minFit(x),fl=minFlags(x);
  const F=(k,label,ph,type)=>`<div class="fld"><label>${label}</label><input${type?` type="${type}"`:''} data-mf="${k}" value="${v(k)}" placeholder="${ph||''}"${dis}></div>`;
  const T=(k,label,rows,ph)=>`<div class="fld"><label>${label}</label><textarea rows="${rows}" data-mf="${k}" placeholder="${ph||''}"${dis}>${esc(Array.isArray(x[k])?x[k].join('\n'):(x[k]||''))}</textarea></div>`;
  let h=`<div class="bar"><button class="btn" onclick="TAB.minEdit=null;render()">${I('left',15)}回會議記錄列表</button><span class="sp"></span>`+
    (ed?`<select data-mf="st" style="width:auto"><option${x.st!=='已核對'?' selected':''}>草稿</option><option${x.st==='已核對'?' selected':''}>已核對</option></select>`:'')+
    `<button class="btn p" onclick="minutesDocx('${x.id}')">下載 Word</button>${ed?`<button class="btn danger-t" onclick="confirmBox('確定刪除這份會議記錄？',()=>{TAB.minEdit=null;delItem(S.edu.minutes,'${x.id}')})">刪除</button>`:''}</div>`;
  if(ed)h+=`<div class="card minc"><h3><span class="mn">1</span>會議逐字稿（交給 Claude 整理）</h3>
    <label class="drop" id="minDrop">把逐字稿檔案拖到這裡，或點這裡選擇（txt、srt、vtt、docx）<input type="file" accept=".txt,.srt,.vtt,.md,.docx" hidden onchange="minFile(this.files[0])"></label>
    <div class="fld"><label>或直接貼上逐字稿 <span class="mute" id="minTrN"></span></label><textarea id="minTr" rows="6" placeholder="手機錄音轉出的文字貼在這裡。開頭先唸日期、地點、出席名單，表頭會更準。" oninput="MIN_TR['${x.id}']=this.value;minTrCount()">${esc(MIN_TR[x.id]||'')}</textarea></div>
    <div class="fld"><label>補充資料（選填）：簡報上的績效數字、公基金餘額等</label><textarea id="minExtra" rows="2" placeholder="例：8月核發 FYA 達成53%、FYC 達成89%"></textarea></div>
    <div class="bar"><button class="btn p" onclick="minPrompt()">複製提示詞</button><span class="mute">複製後到 Claude App 貼上送出，再把回覆整段貼到下面</span></div>
    <div class="fld"><label>把 Claude 的回覆貼在這裡</label><textarea id="minBack" rows="3" placeholder="從 { 開始到 } 結束的整段回覆"></textarea></div>
    <div class="bar"><button class="btn p" onclick="minApply('${x.id}')">套用到下方記錄</button><span class="mute">逐字稿只留在這台裝置，不會上傳</span></div></div>`;
  h+=`<div class="card minc"><h3><span class="mn">${ed?2:1}</span>檢查並修改</h3>
    <div class="msg warn" id="minFlags"${fl?'':' hidden'}>${esc(fl)}</div>
    <div class="fgrid">${F('date','會議日期','', 'date')}<div class="fld"><label>Word 上顯示</label><input value="${esc(minRoc(x.date))}" disabled id="minRocV"></div>${F('subject','會議主旨')}${F('location','地點','留空＝沿用公版')}${F('chair','主席','留空＝沿用公版')}${F('recorder','記錄','留空＝沿用公版')}</div>
    ${F('attendees','參加人員','留空＝沿用公版')}
    ${T('admin','一、單位主管重要事項（行政部分，一行一項）',3)}
    ${T('perf','績效／目標（第一行是標題，其餘每行一條）',3,'例：※8月核發/9月受理花蓮績效：')}
    <div class="fld"><label>二、各組重點（一行一項，開頭的「※」會自動加）</label><div class="mgroups">${(x.groups||[]).map((g,i)=>`<div class="mgroup"><div class="bar" style="margin:0 0 6px"><input data-mg="${i}" data-k="n" value="${esc(g[0])}" style="max-width:160px"${dis}>${ed?`<span class="sp"></span><button class="btn sm" onclick="minRmG('${x.id}',${i})">刪除這組</button>`:''}</div><textarea rows="3" data-mg="${i}" data-k="i"${dis}>${esc((g[1]||[]).join('\n'))}</textarea></div>`).join('')}</div>
    ${ed?`<div class="bar" style="margin-top:8px"><button class="btn sm" onclick="minAddG('${x.id}')">＋ 新增一組</button><button class="btn sm" onclick="minSys('${x.id}')">從系統帶入課表與基金</button></div>`:''}</div>
    ${F('discussion','三、各組討論事項')}
    <div class="msg ${fit.ok?'ok':'warn'}" id="minFit">${esc(fit.t)}</div></div>`;
  h+=`<div class="card minc"><h3><span class="mn">${ed?3:2}</span>待辦事項（不會印在 Word 上）</h3>${T('todos','一行一項：事項｜負責人｜期限 2027-01-15',3)}${ROLE==='boss'&&ed?`<div class="bar"><button class="btn" onclick="minutesToTasks('${x.id}')">待辦轉成任務</button></div>`:''}</div>`;
  return h}

function minCur(){return minList().find(m=>m.id===TAB.minEdit)}
let minT=null;
function minSaveSoon(){clearTimeout(minT);minT=setTimeout(()=>save(),700)}
function minRefresh(x){const f=minFit(x),e=document.getElementById('minFit');if(e){e.className='msg '+(f.ok?'ok':'warn');e.textContent=f.t}
  const fl=minFlags(x),g=document.getElementById('minFlags');if(g){g.hidden=!fl;g.textContent=fl}const r=document.getElementById('minRocV');if(r)r.value=minRoc(x.date)}
function minInput(t){const x=minCur();if(!x||!can('fin'))return;
  if(t.dataset.mf){const k=t.dataset.mf;x[k]=(k==='admin'||k==='perf')?t.value.split('\n').map(s=>s.replace(/\s+$/,'')).filter(s=>s.trim()):t.value}
  else if(t.dataset.mg!=null){const g=x.groups[+t.dataset.mg];if(t.dataset.k==='n')g[0]=t.value;else g[1]=t.value.split('\n').map(s=>s.trim()).filter(Boolean)}
  else return;
  x.updated=Date.now();minRefresh(x);minSaveSoon()}
document.addEventListener('input',e=>{const t=e.target;if(t&&t.closest&&t.closest('.minc')&&(t.dataset.mf||t.dataset.mg!=null))minInput(t)});
document.addEventListener('change',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.mf==='st'&&TAB.minEdit){minInput(t);save();render()}});

function minAddG(id){const x=minCur();x.groups.push(['',[]]);save();render()}
function minRmG(id,i){const x=minCur();x.groups.splice(i,1);save();render()}
function minTrCount(){const n=(document.getElementById('minTr')||{}).value?.length||0;const e=document.getElementById('minTrN');if(e)e.textContent=n?`${n.toLocaleString()} 字${n>80000?'，超過 80,000 字的部分不會送出，請分段處理':''}`:''}
async function minFile(f){if(!f)return;const n=f.name.toLowerCase();let t='';
  try{if(n.endsWith('.docx')){if(!await minLib())throw 0;const z=await JSZip.loadAsync(await f.arrayBuffer());const xml=await z.file('word/document.xml').async('string');
      t=xml.replace(/<\/w:p>/g,'\n').replace(/<w:tab\/>/g,'\t').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')}
    else{t=await f.text();if(n.endsWith('.srt')||n.endsWith('.vtt'))t=t.replace(/^WEBVTT.*$/m,'').split('\n').filter(l=>!/^\s*\d+\s*$/.test(l)&&!/-->/.test(l)).join('\n').replace(/\n{3,}/g,'\n\n')}
    const e=document.getElementById('minTr');e.value=t;MIN_TR[TAB.minEdit]=t;minTrCount();toast('已讀入 '+f.name)}
  catch(e){toast('讀不到這個檔案，請改用貼上文字')}}
function minPrompt(){const tr=(document.getElementById('minTr').value||'').trim();if(tr.length<30){toast('逐字稿太短，請先貼上或上傳');return}
  const extra=(document.getElementById('minExtra').value||'').trim();const names=[...new Set(S.roster.map(p=>p.name).filter(Boolean))].join('、')||'（名冊尚未建立）';
  copy(`你是公勝保險經紀人花蓮經管團隊的會議記錄助理。請把下面的會議逐字稿整理成「一頁」會議記錄的重點，只輸出一個 JSON 物件，不要任何說明文字、不要 markdown 圍欄。

JSON 欄位：
{
 "date": "115 年 10 月 2 日",          // 民國年，格式固定，如逐字稿沒提到日期就填 "（待補）"
 "subject": "10月份事業部&經管會議",
 "location": "", "chair": "", "recorder": "", "attendees": "",   // 逐字稿有明確提到才填，否則給空字串
 "admin": ["法遵宣導：…", "…"],        // 一、單位主管重要事項（行政部分），每項一句
 "perf": ["※8月核發/9月受理花蓮績效：", "FYA 達成…　FYC 達成…", "3C實動人力 …　行投使用率…"],   // 第一行是標題，其餘為數字行
 "groups": [["訓練組", ["…"]], ["組發組", ["…"]], ["業推組", ["…"]], ["資訊組", ["…"]], ["總務組", ["…"]]],  // 沒講到的組別直接省略
 "discussion": "三、經管各組討論事項：(待補)"   // 有明確討論結論才改寫，否則維持這句
}

規則：
1. 只寫逐字稿與補充資料裡真的有的內容，不要編造。金額、百分比、人數、日期照原話。
2. 聽不清楚、前後矛盾或你不確定的數字、人名，在該句句尾加「【待確認】」。
3. 人名用這份名單校正同音字：${names}。名單以外的人名保留原樣並加「【待確認】」。
4. 每項盡量一行（約 35 個中文字內），整份要能放進一頁：所有項目合計不超過 22 項。細節只留結論、日期、金額、名單。
5. 標點用全形，不要在項目開頭加「※」或編號。
6. 沒有資料的欄位（例如公基金餘額）不要硬寫。

【補充資料】
${extra||'（無）'}

【逐字稿】
${tr.slice(0,80000)}`)}
function rocToIso(s){const m=String(s||'').match(/(\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日/);if(!m)return'';const y=+m[1]+(+m[1]<1000?1911:0);return`${y}-${String(m[2]).padStart(2,'0')}-${String(m[3]).padStart(2,'0')}`}
function minApply(id){const x=minCur();const t=document.getElementById('minBack').value;
  try{const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)throw 0;const o=JSON.parse(t.slice(a,b+1));
    const iso=rocToIso(o.date);if(iso)x.date=iso;
    for(const k of ['subject','location','chair','recorder','attendees','discussion'])if(o[k])x[k]=String(o[k]);
    x.admin=(o.admin||[]).map(String);x.perf=(o.perf||[]).map(s=>String(s).trim());
    x.groups=(o.groups||[]).map(g=>[String(g[0]),(g[1]||[]).map(String)]);
    x.updated=Date.now();save();render();toast('已套用，請核對標了「待確認」的地方')}
  catch(e){toast('讀不到內容，請貼上 Claude 回覆的完整 JSON（從 { 到 }）',3500)}}
function minSys(id){const x=minCur();const d=x.date||today();const[y,m]=d.split('-').map(Number);const nm=m===12?`${y+1}-01`:`${y}-${String(m+1).padStart(2,'0')}`;const add=(g,s)=>{let G=x.groups.find(q=>q[0]===g);if(!G){G=[g,[]];x.groups.push(G)}if(!G[1].includes(s))G[1].push(s)};let n=0;
  const cs=S.edu.courses.filter(c=>(c.date||'').startsWith(nm)&&c.status!=='已取消').sort((a,b)=>a.date.localeCompare(b.date));
  if(cs.length){add('訓練組',`${+nm.slice(5)}月課表已排 ${cs.length} 堂：`+cs.slice(0,4).map(c=>`${+c.date.slice(5,7)}/${+c.date.slice(8)}${c.topic}`).join('、')+(cs.length>4?'等':''));n++}
  const hosts=[...new Set(S.edu.draw.rows.filter(r=>(r.date||'').startsWith(nm)&&r.type==='主持').map(r=>r.name).filter(Boolean))];
  if(hosts.length){add('訓練組',`早會主持人：${hosts.join('、')}`);n++}
  if(typeof seeFin==='function'&&seeFin()){const parts=FUNDS.filter(f=>S.fin.opening[f]!==''&&S.fin.opening[f]!=null).map(f=>{const bal=(+S.fin.opening[f]||0)+S.fin.entries.filter(e=>e.fund===f&&e.date<=d).reduce((s,e)=>s+(e.type==='收入'?1:-1)*(+e.amount||0),0);return`${f} ${money(bal)} 元`});
    if(parts.length){add('總務組',parts.join('　')+`（${+d.slice(5,7)}/${+d.slice(8)}）`);n++}}
  if(!n){toast('系統裡還沒有下個月的課表或基金期初，沒有可帶入的資料');return}
  save();render();toast(`已帶入 ${n} 項，請檢查`)}
async function minutesDocx(id){const x=minNorm(minList().find(m=>m.id===id));const c=minContent(x);
  if(!x.date||!c.subject){toast('請先填會議日期與主旨');return}
  if(!await minLib()){toast('公版檔載入失敗，請連上網路後再試');return}
  try{const bin=Uint8Array.from(atob(window.MIN_TPL),ch=>ch.charCodeAt(0));const[sz,line]=MM.pick(c,MM.MAXPT)||MM.SIZES[MM.SIZES.length-1];
    const out=await MM.build(JSZip,bin,c,sz,line);const[y,m]=x.date.split('-').map(Number);
    dl(`經管事業部會議記錄-${y-1911}_${m}.docx`,new Blob([out],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));toast('已產生 Word')}
  catch(e){console.warn(e);toast('產生失敗，請檢查內容後再試')}}
function minutesToTasks(id){const x=minNorm(minList().find(m=>m.id===id));const td=parseTodos(x.todos||'');if(!td.length){toast('沒有待辦事項');return}
  form('待辦轉成任務（'+td.length+' 項）',[{k:'group',label:'交辦給哪一組',type:'select',opts:GK.map(k=>[k,GROUPS[k].name])}],{group:'fin'},o=>{for(const t of td)S.tasks.push({id:uid(),title:t.text,group:o.group,owner:t.owner,due:t.due,status:'待辦',pri:'一般',note:'來自會議記錄：'+(x.subject||''),created:today(),updated:Date.now()});log('會議記錄轉任務 '+td.length+' 項');toast('已建立 '+td.length+' 個任務')})}
function parseTodos(t){return splitLines(t).map(l=>{const[a,b,c]=l.split(/[｜|]/).map(s=>s.trim());return{text:a||'',owner:b||'',due:/^\d{4}-\d{2}-\d{2}$/.test(c||'')?c:''}}).filter(x=>x.text)}
