/* ========== Ryan：業績排名 ==========
   來源：每月貼上或匯入一份業績表（Excel、CSV、文字都可以），系統排出個人和單位名次，再帶入榮耀榜 → 例會海報與頒獎簡報。
   資料：S.biz.eipLog 裡 {id:'rank-2026-12', t:'rank', m:'2026-12', rows:[{n:姓名, u:單位, v:FYC, c:件數}], by, at}
        存在雲端的 biz.eip（組負責人以上可讀、業務推動組可改，一般成員看不到），不用改資料庫。
   名次定義：EIP 的正式定義還沒拿到，目前一律用「受理 FYC」由高到低；件數另外可切換。 */
"use strict";
const rkNum=v=>{const n=Number(String(v??'').replace(/[,，$\s]/g,''));return Number.isFinite(n)?n:0};
const rkM=v=>(Math.round((+v||0)*100)/100).toLocaleString('zh-TW');
const rkRec=m=>(S.biz.eipLog||[]).find(x=>x.t==='rank'&&x.m===m)||null;
const rkMonths=()=>(S.biz.eipLog||[]).filter(x=>x.t==='rank'&&(x.rows||[]).length).map(x=>x.m).sort();
/* 期間：m 單月／q 當季到該月／y 當年到該月 */
function rkSpan(m,sp){const y=m.slice(0,4),mo=+m.slice(5);const from=sp==='y'?1:sp==='q'?Math.floor((mo-1)/3)*3+1:mo;const L=[];for(let i=from;i<=mo;i++)L.push(`${y}-${pad(i)}`);return L}
/* 加總：同名同姓但同一個月分屬不同單位的，視為不同人；換單位的人算同一人，單位取最新 */
function rkSum(months){const recs=months.map(rkRec).filter(Boolean);const dup=new Set();
  for(const r of recs){const seen={};for(const x of r.rows){if(seen[x.n]!==undefined&&seen[x.n]!==x.u)dup.add(x.n);seen[x.n]=x.u}}
  const P={};for(const r of recs)for(const x of r.rows){const k=dup.has(x.n)?x.n+'|'+x.u:x.n;const p=P[k]=P[k]||{k,n:x.n,u:x.u,v:0,c:0};p.v+=+x.v||0;p.c+=+x.c||0;if(x.u)p.u=x.u}
  /* 單位的加總用每個月當時的單位 */
  const U={};for(const r of recs)for(const x of r.rows){if(!x.u)continue;const u=U[x.u]=U[x.u]||{k:x.u,n:x.u,u:'',v:0,c:0,ppl:new Set()};u.v+=+x.v||0;u.c+=+x.c||0;u.ppl.add(x.n)}
  return{who:Object.values(P),unit:Object.values(U).map(u=>({...u,u:u.ppl.size+' 人'})),have:recs.map(r=>r.m)}}
/* 名次：同分同名次（1、2、2、4） */
function rkSort(L,f){const a=L.slice().sort((x,y)=>y[f]-x[f]||x.n.localeCompare(y.n,'zh-TW'));a.forEach((x,i)=>x.r=i&&a[i-1][f]===x[f]?a[i-1].r:i+1);return a}

/* ---------- 讀取貼上的內容 ----------
   有標題列就看標題；沒有標題列就照「單位 姓名 件數 FYC」，最後一個數字是 FYC */
const RK_COL={n:/姓名|業務員|人員|同仁|名稱/,u:/單位|事業部|部門|團隊|通訊處|營業處/,v:/FYC|業績|佣金|成績/i,c:/件數|件$/};
function rkHead(cells){const at={};cells.forEach((c,i)=>{const s=String(c??'').replace(/\s/g,'');if(!s||/^[\d.,\-]+$/.test(s))return;for(const k of['c','v','u','n'])if(at[k]===undefined&&RK_COL[k].test(s)){at[k]=i;break}});return at.n!==undefined&&at.v!==undefined?at:null}
function rkParse(src){const lines=Array.isArray(src)?src:String(src||'').split(/\r?\n/).map(l=>l.includes('\t')?l.split('\t'):[l]);
  const roster=new Set((S.roster||[]).map(p=>p.name));const depts=new Set((S.roster||[]).map(p=>p.dept).filter(Boolean));const rows=[],bad=[];let head=null;
  for(const cells of lines){let cs=cells.map(c=>String(c??'').trim());if(!cs.some(Boolean))continue;const raw=cs.filter(Boolean).join(' ');
    if(!head){let h=rkHead(cs);if(!h&&cs.length===1){const sp=cs[0].split(/[\s,，、]+/);const hh=rkHead(sp);if(hh&&!sp.some(t=>/^[\d,.\-]+$/.test(t))){head='skip';continue}}if(h){head=h;continue}}
    if(/合計|小計|總計|平均/.test(raw))continue;
    if(head&&head!=='skip'){const n=cs[head.n]||'';const vt=cs[head.v]||'';if(!n)continue;if(vt!==''&&!/^[$\-\d,.\s]+$/.test(vt)){bad.push(raw);continue}
      rows.push({n:n.replace(/\s/g,''),u:head.u!==undefined?cs[head.u]:'',v:rkNum(vt),c:head.c!==undefined?rkNum(cs[head.c]):0});continue}
    const tk=raw.replace(/　/g,' ').replace(/[，、]/g,' ').replace(/,(?!\d{3}(\D|$))/g,' ').split(/\s+/).filter(Boolean);
    const nums=[],words=[];for(const t of tk){if(/^(FYC)?-?\$?[\d,]*\.?\d+(件|元)?$/i.test(t))nums.push(t.replace(/^FYC/i,'').replace(/[件元]$/,''));else words.push(t)}
    /* 最前面的數字是名次（1. 或 1）→ 不算 */
    if(/^\d{1,3}$/.test(tk[0])&&words.length&&nums.length>1)nums.shift();const wd=words.filter(w=>!/^\d+[.)]$/.test(w));
    if(!wd.length||!nums.length){bad.push(raw);continue}
    let u=wd.length>1?wd[0]:'',n=wd.length>1?wd.slice(1).join(''):wd[0];
    if(wd.length===2&&!roster.has(n)&&(roster.has(wd[0])||depts.has(wd[1]))){n=wd[0];u=wd[1]}
    rows.push({n,u,v:rkNum(nums[nums.length-1]),c:nums.length>1?rkNum(nums[nums.length-2]):0})}
  /* 名單沒寫單位的，用名冊補 */
  const by={};for(const p of S.roster||[])by[p.name]=p.dept||'';const M=new Map();
  for(const r of rows){if(!r.u)r.u=by[r.n]||'';const k=r.n+'|'+r.u;const o=M.get(k);if(o){o.v+=r.v;o.c+=r.c}else M.set(k,r)}
  return{rows:[...M.values()],bad,merged:rows.length-M.size}}
const rkUnparse=rec=>rec&&rec.rows.length?['單位\t姓名\t件數\tFYC',...rec.rows.map(r=>[r.u,r.n,r.c||0,r.v].join('\t'))].join('\n'):'';

function rkEdit(m){const old=rkRec(m);
  modal(`<h2>${+m.slice(0,4)} 年 ${+m.slice(5)} 月業績表</h2><p class="mute" style="margin-top:0">從 Excel 複製整塊貼上，或按「選擇檔案」。有標題列（單位、姓名、件數、FYC）會自動對欄位；沒有標題列就照「單位 姓名 件數 FYC」一行一人。儲存後會取代這個月原本的資料。</p>
  <div class="bar"><label class="btn sm" style="cursor:pointer">選擇檔案<input id="rkf" type="file" accept=".xlsx,.csv,.txt" style="display:none"></label><span class="mute" id="rkfn">可用 .xlsx、.csv</span></div>
  <textarea id="rkt" rows="8" placeholder="花蓮一部 王小明 3 125,000">${esc(rkUnparse(old))}</textarea><div id="rkp" aria-live="polite"></div>
  <div class="acts">${old?'<button class="btn danger-t" id="rkd">刪除這個月</button><span style="flex:1"></span>':''}<button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="rko">儲存</button></div>`,mm=>{
    const q=s=>mm.querySelector(s);let res;
    const show=()=>{res=rkParse(q('#rkt').value);const R=res.rows;const ros=new Set((S.roster||[]).map(p=>p.name));const miss=ros.size?R.filter(r=>!ros.has(r.n)).map(r=>r.n):[];const nou=R.filter(r=>!r.u).length;
      q('#rko').disabled=!R.length;if(!q('#rkt').value.trim()){q('#rkp').innerHTML='';return}
      q('#rkp').innerHTML=`<div class="rk-pv"><b>讀到 ${R.length} 人，FYC 合計 ${rkM(R.reduce((s,r)=>s+r.v,0))}，件數 ${rkM(R.reduce((s,r)=>s+r.c,0))}</b>${rkSort(R.map(r=>({...r})),'v').slice(0,3).map(r=>`<div>第 ${r.r} 名　${esc(r.n)}（${esc(r.u||'沒有單位')}）　${r.c} 件　FYC ${rkM(r.v)}</div>`).join('')}
      ${res.merged?`<div class="warn-t">同一人重複 ${res.merged} 行，已加總</div>`:''}${nou?`<div class="warn-t">${nou} 人沒有單位，不會算進單位排名</div>`:''}${miss.length?`<div class="warn-t">名冊裡找不到：${esc(miss.slice(0,8).join('、'))}${miss.length>8?` 等 ${miss.length} 人`:''}（請看是不是錯字）</div>`:''}${res.bad.length?`<div class="warn-t">${res.bad.length} 行讀不懂，不會存進去：${esc(res.bad.slice(0,3).join('／'))}</div>`:''}</div>`};
    q('#rkt').oninput=show;show();
    q('#rkf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{let rows;
      if(/\.xlsx$/i.test(f.name)){if(!window.JSZip&&typeof coLib==='function')await coLib();if(!window.JSZip)throw new Error('請連上網路後再試');
        const shs=(await finSheets(await f.arrayBuffer())).map(s=>s.rows.map(r=>{const a=[];for(const[c,v]of Object.entries(r)){if(c==='_r')continue;let i=0;for(const ch of c)i=i*26+ch.charCodeAt(0)-64;a[i-1]=v}return Array.from(a,v=>v??'')}));
        rows=shs.map(r=>[r,rkParse(r).rows.length]).sort((a,b)=>b[1]-a[1])[0]?.[0]||[]}
      else{const t=await f.text();rows=t.replace(/^\uFEFF/,'').split(/\r?\n/).map(rkCsv)}
      const p=rkParse(rows);if(!p.rows.length)throw new Error('找不到姓名和業績欄位');q('#rkt').value=rkUnparse(p)+(p.bad.length?'\n'+p.bad.join('\n'):'');q('#rkfn').textContent=f.name;show()}
      catch(err){console.warn(err);toast('讀不到這個檔案：'+err.message,4000)}};
    if(q('#rkd'))q('#rkd').onclick=()=>confirmBox(`刪除 ${+m.slice(5)} 月的業績表？已經帶入榮耀榜的名單不受影響。`,()=>{S.biz.eipLog=S.biz.eipLog.filter(x=>x!==old&&x.id!=='rank-'+m);log('刪除 '+m+' 業績表')});
    q('#rko').onclick=()=>{show();if(!res.rows.length)return;const rec={id:'rank-'+m,t:'rank',m,rows:res.rows,by:roleName(ROLE),at:new Date().toISOString()};
      const i=S.biz.eipLog.findIndex(x=>x.id===rec.id);if(i<0)S.biz.eipLog.push(rec);else S.biz.eipLog[i]=rec;log((i<0?'新增 ':'更新 ')+m+' 業績表（'+res.rows.length+' 人）');save();closeModal();render();toast('已排好名次')}})}
function rkCsv(line){const out=[];let c='',q=false;for(let i=0;i<line.length;i++){const ch=line[i];if(q){if(ch==='"'){if(line[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}else if(ch==='"')q=true;else if(ch===','){out.push(c);c=''}else c+=ch}out.push(c);return out}

/* ---------- 帶入榮耀榜 ---------- */
/* 單位主管：先看以前榮耀榜填過誰，再看名冊裡該單位職級最高的人 */
function rkLeader(u){for(const m of Object.keys(S.biz.months||{}).filter(k=>/^\d{4}-\d\d$/.test(k)).sort().reverse()){const x=(honorAw(m).strong||[]).find(x=>x.u===u&&x.n);if(x)return x.n}
  const p=(S.roster||[]).filter(p=>p.dept===u&&RANKS.indexOf(p.rank)>=0&&RANKS.indexOf(p.rank)<5).sort((a,b)=>RANKS.indexOf(a.rank)-RANKS.indexOf(b.rank))[0];return p?p.name:''}
function rkToHonor(m){const s=rkSum([m]);const W=rkSort(s.who.filter(x=>x.v>0),'v'),U=rkSort(s.unit.filter(x=>x.v>0),'v').slice(0,3);const cm=Math.max(0,...s.who.map(x=>x.c));const K=cm?s.who.filter(x=>x.c===cm):[];
  const b=S.biz.months[m]||{};const had=(honorAw(m).strong||[]).concat(honorAw(m).elite||[],honorAw(m).caseK||[]).some(x=>x.n);
  const opt=i=>`<select id="rke${i}" aria-label="三傑第 ${i+1} 名"><option value="">（不填）</option>${W.map((x,j)=>`<option value="${j}"${i===j?' selected':''}>第 ${x.r} 名 ${esc(x.n)}（${esc(x.u||'—')}）FYC ${rkM(x.v)}</option>`).join('')}</select>`;
  modal(`<h2>帶入 ${+m.slice(5)} 月榮耀榜</h2>${b.st==='已公布'?'<div class="note warn">這個月已經公布。帶入後會變回「草稿」，要重新公布一般成員才看得到。</div>':''}${had?'<div class="note">會取代這個月已填的三強、三傑和壽險件數王。其他四個獎項不動。</div>':''}
  <div class="sec-h" style="margin-top:6px">事業部三強（請確認主管姓名）</div>${U.length?U.map((x,i)=>`<div class="rk-ld"><span class="medal m${x.r}">${x.r}</span><span class="grow">${esc(x.n)}<small class="mute">FYC ${rkM(x.v)}</small></span><input id="rkl${i}" value="${esc(rkLeader(x.n))}" placeholder="主管姓名" aria-label="${esc(x.n)} 主管姓名"></div>`).join(''):'<p class="mute">業績表沒有單位，無法排三強。</p>'}
  <div class="sec-h">業務員三傑（主管如果不列入，可以改選下一位）</div><div class="rk-el">${[0,1,2].map(opt).join('')}</div>
  <div class="sec-h">壽險件數王</div><p style="margin:0">${K.length?`<label class="inl"><input type="checkbox" class="cb" id="rkk" checked>${esc(K.map(x=>x.n).join('、'))}　${cm} 件</label>`:'業績表沒有件數，不會更動。'}</p>
  <div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="rkh">帶入榮耀榜</button></div>`,mm=>{mm.querySelector('#rkh').onclick=()=>{const v=s=>mm.querySelector(s);const aw=Object.assign({},honorAw(m));
    const pick=[0,1,2].map(i=>v('#rke'+i).value).filter(x=>x!=='').map(Number);if(new Set(pick).size<pick.length){toast('三傑選到同一個人了');return}
    if(U.length)aw.strong=U.map((x,i)=>({u:x.n,n:v('#rkl'+i).value.trim(),v:String(x.v)}));const miss=aw.strong&&U.length&&aw.strong.find(x=>!x.n);if(miss){toast('請填「'+miss.u+'」的主管姓名');return}
    aw.elite=pick.sort((a,b)=>a-b).map(j=>({u:W[j].u,n:W[j].n,v:String(W[j].v)}));if(v('#rkk')&&v('#rkk').checked)aw.caseK=K.map(x=>({u:x.u,n:x.n,v:String(cm)}));
    honorPut(m,aw).st='草稿';log('業績排名帶入 '+m+' 榮耀榜');save();closeModal();TAB.biz='honor';TAB.bizM=m;render();toast('已帶入榮耀榜（草稿）。核對後到「例會海報與頒獎」就能產生簡報',4500)}})}

/* ---------- 畫面 ---------- */
function rkM0(){if(TAB.rkM)return TAB.rkM;const L=rkMonths();return L[L.length-1]||ym()}
function rkView(){const m=rkM0(),ed=can('biz'),sp=TAB.rkS||'m',by=TAB.rkB||'who',f=TAB.rkF||'v';const span=rkSpan(m,sp);const s=rkSum(span);const seg=(k,cur,L)=>`<span class="rk-seg" role="group">${L.map(([v,t])=>`<button aria-pressed="${cur===v}" onclick="TAB.${k}='${v}';render()">${t}</button>`).join('')}</span>`;
  let h=`<div class="bar"><button class="btn sm" aria-label="上個月" onclick="TAB.rkM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" aria-label="月份" value="${m}" onchange="if(this.value){TAB.rkM=this.value;render()}"><button class="btn sm" aria-label="下個月" onclick="TAB.rkM=shiftM('${m}',1);render()">${I('right',16)}</button><span class="sp"></span>${ed?`<button class="btn" onclick="rkEdit('${m}')">${rkRec(m)?'更新業績表':'貼上或匯入業績表'}</button>`:''}${ed&&rkRec(m)?`<button class="btn p" onclick="rkToHonor('${m}')">帶入 ${+m.slice(5)} 月榮耀榜</button>`:''}</div>
  <div class="bar">${seg('rkS',sp,[['m','單月'],['q','本季累計'],['y','今年累計']])}${seg('rkB',by,[['who','個人'],['unit','單位']])}${seg('rkF',f,[['v','依 FYC'],['c','依件數']])}</div>`;
  if(!s.have.length)return h+`<div class="card empty">${avatar('biz',40)}<p>${+m.slice(5)} 月還沒有業績表。${ed?'<br>從 Excel 複製單位、姓名、件數、FYC 貼上，就會排好個人和單位名次。':'等業務推動組匯入後就會顯示。'}</p>${ed?`<button class="btn p" onclick="rkEdit('${m}')">貼上或匯入業績表</button>`:''}</div>`;
  const L=rkSort(s[by].filter(x=>x[f]!==0),f);const gap=span.filter(x=>!s.have.includes(x));
  /* 名次變化：跟同一種期間、往前一個月比；一月份的累計沒有前一期 */
  const pm=shiftM(m,-1);const prevOk=sp==='m'?!!rkRec(pm):span.length>1&&!!rkRec(m);const prev=prevOk?rkSort(rkSum(sp==='m'?[pm]:span.slice(0,-1))[by].filter(x=>x[f]!==0),f):[];const P=Object.fromEntries(prev.map(x=>[x.k,x.r]));const hasPrev=prev.length>0;
  const tot=k=>s.who.reduce((a,x)=>a+x[k],0);const mx=Math.max(1,...L.map(x=>x[f]));const cap={m:`${+m.slice(5)} 月`,q:`第 ${Math.ceil(+m.slice(5)/3)} 季累計到 ${+m.slice(5)} 月`,y:`${m.slice(0,4)} 年累計到 ${+m.slice(5)} 月`}[sp];
  if(gap.length)h+=`<div class="note warn">累計缺 ${gap.map(x=>+x.slice(5)+' 月').join('、')}的業績表，名次可能不準。</div>`;
  h+=`<div class="kgrid" style="margin-bottom:14px"><div class="kpi"><div class="l">${cap} FYC</div><div class="v">${rkM(tot('v'))}</div></div><div class="kpi"><div class="l">件數</div><div class="v">${rkM(tot('c'))} <small>件</small></div></div><div class="kpi"><div class="l">有業績</div><div class="v">${s.who.filter(x=>x.v>0||x.c>0).length} <small>人</small></div></div></div>`;
  const mv=x=>{if(!hasPrev)return'';const p=P[x.k];if(!p)return'<span class="rk-mv">新進榜</span>';const d=p-x.r;return d>0?`<span class="rk-mv up">上升 ${d}</span>`:d<0?`<span class="rk-mv">下降 ${-d}</span>`:'<span class="rk-mv">持平</span>'};
  const n0=TAB.rkAll?L.length:15;
  h+=`<div class="card"><h3><span class="ttl">${by==='who'?'個人':'單位'}排名・${f==='v'?'受理 FYC':'件數'}</span><span class="sp"></span><button class="btn sm" onclick="rkXls()">匯出 Excel</button></h3><div class="rk-l">${L.slice(0,n0).map(x=>`<div class="rk-r"><span class="medal m${x.r}">${x.r}</span><div class="rk-n"><b>${esc(x.n)}</b><small>${esc(x.u||'沒有單位')}</small></div><div class="rk-b" aria-hidden="true"><i style="width:${Math.max(0,Math.round(x[f]/mx*100))}%"></i></div><div class="rk-v"><b>${rkM(x[f])}${f==='c'?' 件':''}</b><small>${f==='v'?rkM(x.c)+' 件':'FYC '+rkM(x.v)}</small></div>${mv(x)}</div>`).join('')||'<p class="mute">這個期間沒有可以排名的資料。</p>'}</div>${L.length>15?`<button class="btn sm" style="margin-top:10px" onclick="TAB.rkAll=${TAB.rkAll?0:1};render()">${TAB.rkAll?'只看前 15 名':`看全部 ${L.length} 名`}</button>`:''}</div>`;
  const r=rkRec(m);return h+`<p class="mute" style="margin-top:10px">名次依業績表上的 FYC 或件數由高到低，同分同名次。${hasPrev?`升降是和${sp==='m'?'上個月':'累計到上個月'}比。`:''}各組負責人看得到，一般成員看不到。${r&&r.at?`${+m.slice(5)} 月資料由 ${esc(r.by||'')} 在 ${fmtD(iso(new Date(r.at)))}更新。`:''}</p>`}
function rkXls(){const m=rkM0(),sp=TAB.rkS||'m';const s=rkSum(rkSpan(m,sp));const lab={m:'單月',q:'本季累計',y:'今年累計'}[sp];const f=TAB.rkF||'v';
  xlsx(`業績排名_${m}_${lab}.xlsx`,[{name:'個人',head:['名次','姓名','單位','件數','FYC'],rows:rkSort(s.who,f).map(x=>[x.r,x.n,x.u,x.c,x.v])},{name:'單位',head:['名次','單位','人數','件數','FYC'],rows:rkSort(s.unit,f).map(x=>[x.r,x.n,x.ppl.size,x.c,x.v])}])}
