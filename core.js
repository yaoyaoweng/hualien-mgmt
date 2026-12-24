/* 花蓮業務中心 AI 營運管理系統 — 共用核心（工具、資料、檔案產生） */
"use strict";
const VER='2.42.0', KEY='hl_mgmt_v1';

/* ---------- 小工具 ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>iso(new Date());
const ym=()=>today().slice(0,7);
const money=n=>(Number(n)||0).toLocaleString('zh-TW');
const WD='日一二三四五六';
const wd=s=>s?WD[new Date(s+'T00:00').getDay()]:'';
const fmtD=s=>s?(+s.slice(5,7))+'/'+(+s.slice(8,10))+'（'+wd(s)+'）':'';
const addDays=(s,n)=>{const d=new Date(s+'T00:00');d.setDate(d.getDate()+n);return iso(d)};
const rocDate=(d=new Date())=>`中華民國 ${d.getFullYear()-1911} 年 ${d.getMonth()+1} 月 ${d.getDate()} 日`;
function splitLines(t){return String(t||'').split(/\r?\n/).map(s=>s.replace(/^\s*\d+[\.\)、]\s*/,'').replace(/\u3000/g,' ').trim()).filter(Boolean)}
function toast(t,ms){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),ms||2400)}
function dl(name,content,mime){const b=content instanceof Blob?content:new Blob([content],{type:mime||'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},800)}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('已複製')}catch(e){const x=document.createElement('textarea');x.value=t;document.body.appendChild(x);x.select();document.execCommand('copy');x.remove();toast('已複製')}}
function printHTML(title,body,css=''){const f=document.createElement('iframe');f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.appendChild(f);const d=f.contentDocument;d.open();d.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>*{box-sizing:border-box}body{font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;color:#34332F;margin:0;padding:14mm}table{border-collapse:collapse;width:100%;font-size:11.5pt}th,td{border:1px solid #999;padding:6px 8px;text-align:left;vertical-align:top}th{background:#F2EEE7}h1{font-size:18pt;margin:0 0 4px}.m{color:#666;font-size:10pt;margin-bottom:10px}.n{text-align:right}@page{size:A4 portrait;margin:0}${css}</style></head><body>${body}</body></html>`);d.close();setTimeout(()=>{f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),3000)},450)}

/* ---------- 新台幣國字大寫 ---------- */
function twUpper(n){
  if(n===''||n==null)return'';
  const v=Number(String(n).replace(/,/g,''));
  if(!Number.isFinite(v)||v<0)return'（金額格式錯誤）';
  if(!Number.isInteger(v))return'（非整數金額，請依公司規定處理）';
  if(v===0)return'零元整';
  if(v>=1e16)return'（金額過大）';
  const D='零壹貳參肆伍陸柒捌玖',U=['','拾','佰','仟'],B=['','萬','億','兆'];
  const groups=[];let x=v;while(x>0){groups.push(x%10000);x=Math.floor(x/10000)}
  let out='',zero=false;
  for(let gi=groups.length-1;gi>=0;gi--){const g=groups[gi];
    if(g===0){zero=out!=='';continue}
    if(out!==''&&(zero||g<1000))out+='零';zero=false;
    let s='',z=false;const ds=String(g).padStart(4,'0');
    for(let i=0;i<4;i++){const dg=+ds[i];if(dg===0){z=s!=='';continue}if(z){s+='零';z=false}s+=D[dg]+U[3-i]}
    out+=s+B[gi];
  }
  return out.replace(/^零/,'')+'元整';
}

/* ---------- CRC32 / ZIP 讀寫 ---------- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRC_T[(c^u8[i])&0xFF]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
const TE=new TextEncoder(),TD=new TextDecoder();
async function streamBytes(u8,stream){const s=new Blob([u8]).stream().pipeThrough(stream);return new Uint8Array(await new Response(s).arrayBuffer())}
async function deflateRaw(u8){if(typeof CompressionStream==='undefined')return null;try{return await streamBytes(u8,new CompressionStream('deflate-raw'))}catch(e){return null}}
async function inflateRaw(u8){return streamBytes(u8,new DecompressionStream('deflate-raw'))}
/* files: [{name, data:Uint8Array|string}] → Blob */
async function zipBuild(files,mime){
  const parts=[],central=[];let off=0;
  for(const f of files){const name=TE.encode(f.name);const raw=typeof f.data==='string'?TE.encode(f.data):f.data;const crc=crc32(raw);
    let comp=await deflateRaw(raw),method=8;if(!comp||comp.length>=raw.length){comp=raw;method=0}
    const lh=new DataView(new ArrayBuffer(30));lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(8,method,true);lh.setUint16(10,0,true);lh.setUint16(12,0x21,true);lh.setUint32(14,crc,true);lh.setUint32(18,comp.length,true);lh.setUint32(22,raw.length,true);lh.setUint16(26,name.length,true);lh.setUint16(28,0,true);
    parts.push(new Uint8Array(lh.buffer),name,comp);
    const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(10,method,true);ch.setUint16(12,0,true);ch.setUint16(14,0x21,true);ch.setUint32(16,crc,true);ch.setUint32(20,comp.length,true);ch.setUint32(24,raw.length,true);ch.setUint16(28,name.length,true);ch.setUint32(42,off,true);
    central.push(new Uint8Array(ch.buffer),name);off+=30+name.length+comp.length}
  const cs=central.reduce((s,a)=>s+a.length,0);const end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,cs,true);end.setUint32(16,off,true);
  return new Blob([...parts,...central,new Uint8Array(end.buffer)],{type:mime||'application/zip'});
}
/* → Map(name → Uint8Array) */
async function zipRead(buf){const u8=new Uint8Array(buf),dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);let e=u8.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('不是有效的 Office 檔案');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const out=new Map();
  for(let i=0;i<n;i++){const method=dv.getUint16(p+10,true),csz=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);const name=TD.decode(u8.subarray(p+46,p+46+nl));
    const lnl=dv.getUint16(lo+26,true),lxl=dv.getUint16(lo+28,true);const data=u8.subarray(lo+30+lnl+lxl,lo+30+lnl+lxl+csz);
    out.set(name,method===0?data.slice():await inflateRaw(data));p+=46+nl+xl+cl}
  return out}
const xesc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');

/* ---------- Excel (.xlsx) ---------- */
function colName(i){let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
/* sheets: [{name, head:[], rows:[[]], widths?}] */
async function xlsx(filename,sheets){
  if(!Array.isArray(sheets))sheets=[sheets];
  const files=[];
  files.push({name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`});
  files.push({name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`});
  files.push({name:'xl/workbook.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${xesc(String(s.name||'工作表'+(i+1)).replace(/[\\\/\?\*\[\]:]/g,'').slice(0,31))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`});
  files.push({name:'xl/_rels/workbook.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`});
  files.push({name:'xl/styles.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="11"/><name val="Microsoft JhengHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8ECF2"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`});
  sheets.forEach((s,i)=>{const all=[s.head,...s.rows];const widths=s.head.map((h,c)=>Math.min(48,Math.max(8,...all.map(r=>String(r[c]??'').length*1.9+2))));
    const rows=all.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>{const ref=colName(ci)+(ri+1);if(v===''||v==null)return'';if(typeof v==='number'&&Number.isFinite(v)&&ri>0)return`<c r="${ref}" s="2"><v>${v}</v></c>`;return`<c r="${ref}" t="inlineStr"${ri===0?' s="1"':''}><is><t xml:space="preserve">${xesc(v)}</t></is></c>`}).join('')}</row>`).join('');
    files.push({name:`xl/worksheets/sheet${i+1}.xml`,data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w,c)=>`<col min="${c+1}" max="${c+1}" width="${w.toFixed(1)}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData></worksheet>`})});
  const b=await zipBuild(files,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');dl(filename.endsWith('.xlsx')?filename:filename+'.xlsx',b);return b}

/* ---------- Word (.docx)：通用版面 ----------
   blocks: {h:'標題',lv:1|2} | {p:'文字',b?,c?,sz?} | {table:[[...]], head?:true, widths?} | {br:1} */
function docxXml(blocks){
  const run=(t,o={})=>`<w:r><w:rPr><w:rFonts w:ascii="Microsoft JhengHei" w:hAnsi="Microsoft JhengHei" w:eastAsia="Microsoft JhengHei"/>${o.b?'<w:b/>':''}<w:sz w:val="${(o.sz||12)*2}"/></w:rPr><w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`;
  const para=(t,o={})=>{const lines=String(t??'').split('\n');return`<w:p><w:pPr>${o.c?'<w:jc w:val="center"/>':o.r?'<w:jc w:val="right"/>':''}<w:spacing w:after="${o.after??80}"/></w:pPr>${lines.map((l,i)=>(i?'<w:r><w:br/></w:r>':'')+run(l,o)).join('')}</w:p>`};
  const body=blocks.map(b=>{
    if(b.h)return para(b.h,{b:1,sz:b.lv===1?18:14,c:b.lv===1,after:120});
    if(b.p!=null)return para(b.p,b);
    if(b.br)return'<w:p/>';
    if(b.table){const cols=Math.max(...b.table.map(r=>r.length));const W=b.widths||Array(cols).fill(Math.floor(9000/cols));
      return`<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(s=>`<w:${s} w:val="single" w:sz="4" w:color="888888"/>`).join('')}</w:tblBorders><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${W.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${b.table.map((r,ri)=>`<w:tr>${r.map((c,ci)=>`<w:tc><w:tcPr><w:tcW w:w="${W[ci]||1000}" w:type="dxa"/>${(b.head&&ri===0)||(b.firstCol&&ci===0)?'<w:shd w:val="clear" w:color="auto" w:fill="E8ECF2"/>':''}</w:tcPr>${para(c,{b:(b.head&&ri===0)||(b.firstCol&&ci===0),sz:11,after:0})}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>${para('',{after:60})}`}
    return''}).join('');
  return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`}
async function docx(filename,blocks){const files=[
  {name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`},
  {name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`},
  {name:'word/document.xml',data:docxXml(blocks)}];
  const b=await zipBuild(files,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');dl(filename.endsWith('.docx')?filename:filename+'.docx',b);return b}

/* ---------- 公版範本套用：把 {{欄位}} 換成資料（Word / PowerPoint 皆可） ---------- */
function fillXml(xml,map,missing){
  return xml.replace(/\{(?:<[^>]+>)*\{((?:[^{}<]|<[^>]+>)*?)\}(?:<[^>]+>)*\}/g,(m,inner)=>{const key=inner.replace(/<[^>]+>/g,'').trim();if(Object.prototype.hasOwnProperty.call(map,key))return xesc(map[key]??'');missing.add(key);return m});
}
async function fillTemplate(buf,map){const files=await zipRead(buf);const missing=new Set();const out=[];let hits=0;
  for(const[name,data]of files){if(/^(word\/(document|header\d*|footer\d*)|ppt\/slides\/slide\d+)\.xml$/.test(name)){const x=TD.decode(data);const y=fillXml(x,map,missing);if(y!==x)hits++;out.push({name,data:TE.encode(y)})}else out.push({name,data})}
  return{files:out,missing:[...missing],hits}}
async function templateKeys(buf){const files=await zipRead(buf);const keys=new Set();for(const[name,data]of files){if(/^(word\/(document|header\d*|footer\d*)|ppt\/slides\/slide\d+)\.xml$/.test(name)){TD.decode(data).replace(/\{(?:<[^>]+>)*\{((?:[^{}<]|<[^>]+>)*?)\}(?:<[^>]+>)*\}/g,(m,i)=>{keys.add(i.replace(/<[^>]+>/g,'').trim());return m})}}return[...keys]}

/* ---------- IndexedDB（範本、大型檔案） ---------- */
const IDB={db:null,
  open(){if(this.db)return Promise.resolve(this.db);return new Promise((ok,no)=>{const r=indexedDB.open('hl_mgmt_files',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>{this.db=r.result;ok(this.db)};r.onerror=()=>no(r.error)})},
  async get(k){const db=await this.open();return new Promise((ok,no)=>{const r=db.transaction('files').objectStore('files').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})},
  async set(k,v){const db=await this.open();return new Promise((ok,no)=>{const t=db.transaction('files','readwrite');t.objectStore('files').put(v,k);t.oncomplete=()=>ok();t.onerror=()=>no(t.error)})},
  async del(k){const db=await this.open();return new Promise((ok,no)=>{const t=db.transaction('files','readwrite');t.objectStore('files').delete(k);t.oncomplete=()=>ok();t.onerror=()=>no(t.error)})},
  async keys(){const db=await this.open();return new Promise((ok,no)=>{const r=db.transaction('files').objectStore('files').getAllKeys();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}};
const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=32768)s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return btoa(s)};
const unb64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};

/* ---------- 資料模型 ---------- */
const GROUPS={
  edu:{name:'教育訓練組',p:'Hannah'}, org:{name:'組織發展組',p:'Lucas'}, biz:{name:'業務推動組',p:'Ryan'},
  info:{name:'資訊推動組',p:'Alex'}, fin:{name:'總務財務組',p:'Elena'}
};
const GK=Object.keys(GROUPS);
const RANKS=['總監','協理','處經理','事業部經理','區經理','襄理','業務主任','業務員'];
function blank(){return{
  ver:2,
  team:{bossName:'',bossHash:'',groups:Object.fromEntries(GK.map(k=>[k,{chair:'',vice:'',hash:''}])),locked:{}},
  announcements:[],tasks:[],log:[],roster:[],calendar:[],
  edu:{courses:[],draw:{year:new Date().getFullYear(),hostWd:1,recWd:1,gap:6,rows:[]},duty:{members:[],rows:[],wd:1,year:new Date().getFullYear()},plan:{rules:[],exclude:[],deleted:[]},minutes:[],cal:{hosts:[],venues:[],extra:{},holidays:{},seeded:false},cert:{center:'花蓮',depts:{},months:{}},daily:{on:true,days:{}}},
  biz:{months:{},lottery:[],eipLog:[]},
  org:{recruits:[],plans:[],claims:[]},
  fin:{entries:[],opening:{'公基金':'','營運基金':'','教育訓練費用':''},cats:{'收入':[],'支出':[]},checks:{},bdays:[],bdayDates:{},bdayDone:{}},
  info:{posts:[],banned:[],alts:{},cats:[],mobile:{target:'',months:{}},maudit:{},fbAuto:{url:'',key:'',page:'',ai:false},voice:''},
  event:{events:[]},
  templates:{},
  settings:{lastBackup:'',gsheet:{url:'',sheet:''},gcal:{url:'',key:'',calName:'公勝花蓮'}}
}}
const OLD_DEFAULT_BANNED=['保證','穩賺','穩賺不賠','保本','零風險','最高','第一','免費','高報酬','無風險','定存','儲蓄險','翻倍'];
function migrate(o){
  const S=Object.assign(blank(),o||{});const B=blank();
  for(const k of ['edu','biz','org','fin','info','event','settings','team'])S[k]=Object.assign(B[k],S[k]||{});
  for(const k of GK)if(!S.team.groups[k])S.team.groups[k]={chair:'',vice:'',hash:''};
  S.edu.draw=Object.assign(B.edu.draw,S.edu.draw);S.edu.duty=Object.assign(B.edu.duty,S.edu.duty);S.edu.plan=Object.assign(B.edu.plan,S.edu.plan);S.edu.cal=Object.assign(B.edu.cal,S.edu.cal||{});S.edu.cert=Object.assign(B.edu.cert,S.edu.cert||{});S.org.claims=S.org.claims||[];
  S.settings.gsheet=Object.assign({url:'',sheet:''},S.settings.gsheet||{});S.settings.gcal=Object.assign({url:'',key:'',calName:'公勝花蓮'},S.settings.gcal||{});
  if(!S.ver||S.ver<2){
    // v1 → v2：禁用詞預設清單是 v1 自行放入的，依規格清空（使用者自己加的詞保留）
    S.info.banned=(S.info.banned||[]).filter(w=>!OLD_DEFAULT_BANNED.includes(w));
    // 組發企劃 → 共用活動（同一活動一筆資料）
    for(const p of S.org.plans||[]){S.event.events.push({id:p.id||uid(),title:p.title,g:p.g||'org',date:p.date||'',place:p.place||'',budget:p.budget||'',purpose:p.goal||'',content:p.content||'',st:p.status||'規劃中',fee:0,cap:0,regs:[],claims:[]})}
    S.org.plans=[];
    // 舊財務分類併入可自訂清單
    for(const e of S.fin.entries){const t=e.type==='收入'?'收入':'支出';if(e.cat&&!S.fin.cats[t].includes(e.cat))S.fin.cats[t].push(e.cat)}
    S.ver=2;
  }
  for(const e of S.event.events){e.regs=e.regs||[];e.claims=e.claims||[];if(!e.st)e.st='規劃中';if(!e.g||!GROUPS[e.g])e.g=e.g==='event'?'org':(e.g||'org')}
  for(const c of S.edu.courses){if(!c.status)c.status='正常'}
  for(const l of S.biz.lottery){if(!l.id)l.id=uid()}
  for(const p of S.info.posts){if(!p.id)p.id=uid()}
  
  return S}
let S;
try{S=migrate(JSON.parse(localStorage.getItem(KEY)||'null'))}catch(e){S=migrate(null)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('儲存失敗：裝置空間不足，請匯出備份')}}

/* ---------- 身分與權限 ---------- */
let ROLE=sessionStorage.getItem('hl_role')||'view';if(ROLE!=='boss'&&ROLE!=='view'&&!GROUPS[ROLE])ROLE='view';
function setRole(r){ROLE=r;sessionStorage.setItem('hl_role',r)}
const can=m=>ROLE==='boss'||(ROLE===m&&!S.team.locked[m]);
const canEvent=()=>ROLE==='boss'||(['org','biz','edu'].includes(ROLE)&&!S.team.locked[ROLE]);
const canRoster=()=>ROLE==='boss'||ROLE==='org'||ROLE==='edu';
/* 各組負責人互相看得到（唯讀）：要等主管在資料庫更新權限規則後才會打開，見 supabase/open-groups.sql */
let OPEN_READ=true;
const seeGroup=g=>ROLE==='boss'||ROLE===g||(!!GROUPS[ROLE]&&OPEN_READ);
const seeFin=()=>seeGroup('fin');
const seePII=()=>ROLE==='boss'||ROLE==='org'||ROLE==='edu';
function roleName(r){if(r==='boss')return'單位主管'+(S.team.bossName?'・'+S.team.bossName:'');if(GROUPS[r])return GROUPS[r].name+(S.team.groups[r].chair?'・'+S.team.groups[r].chair:'');return'檢視模式'}
function log(msg){S.log.unshift({t:new Date().toISOString(),who:roleName(ROLE),msg});S.log=S.log.slice(0,800)}
async function hash(pw){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('hualien-mgmt:'+pw));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
