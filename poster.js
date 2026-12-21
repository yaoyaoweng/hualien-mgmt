/* ========== Ryan：月例會得獎海報 ==========
   流程：業務推動組（Ryan）月初填得獎名單 → 自動排成海報（每月節日風格）→ 送 Athena 審
        🟢 Athena 沒發現問題：直接確認 ／ 🟡 有疑點：送主管審（鈴鐺）／ 🔴 缺必要資料：退回
        確認後：主管和教育訓練組（Hannah）首頁都會出現海報，教育訓練組下載海報、複製例會提醒發到 LINE 群組
   資料：S.biz.months[月].poster；教育訓練組「已發送」記在 S.edu.cal.posterSent[月] */
"use strict";
const PT_FONT='"Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei","PingFang TC",sans-serif';
const PT_EMOJI='"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
/* 每月風格：底色兩色、強調色、主圖示、點綴圖示、預設標語 */
const PT_THEME={
  1:{n:'新年元旦',bg:['#8E1B1B','#4A0D0D'],ac:'#F4C95D',big:'🎉',dots:['✨','🎊'],tag:'新年新氣象 業績開紅盤'},
  2:{n:'新春開工',bg:['#A3172B','#5C0A16'],ac:'#FFD36E',big:'🧧',dots:['🏮','✨'],tag:'新春開工 大吉大利'},
  3:{n:'春暖花開',bg:['#2F6B5E','#183D35'],ac:'#F7B7C8',big:'🌸',dots:['🌷','🌱'],tag:'春暖花開 業績綻放'},
  4:{n:'四月春風',bg:['#2E6A3F','#163A22'],ac:'#C8E59A',big:'🌿',dots:['🍃','🌼'],tag:'春風送暖 一起向前'},
  5:{n:'感恩母親節',bg:['#8A3B64','#4B1C37'],ac:'#FFC6DA',big:'💐',dots:['🌹','💗'],tag:'感恩母親節 謝謝每一位媽媽'},
  6:{n:'端午安康',bg:['#1F6A63','#0E3935'],ac:'#F5D06B',big:'🐉',dots:['🛶','🎋'],tag:'端午安康 齊心划向目標'},
  7:{n:'盛夏衝刺',bg:['#155E8C','#0A3350'],ac:'#FFD54F',big:'☀️',dots:['🌊','🏖️'],tag:'盛夏衝刺 熱力全開'},
  8:{n:'感謝爸爸',bg:['#25407A','#121F42'],ac:'#9EC9FF',big:'👔',dots:['⭐','💙'],tag:'父親節快樂 感謝扛起家的你'},
  9:{n:'中秋團圓',bg:['#1D2B5A','#0B1230'],ac:'#F7C873',big:'🌕',dots:['🐇','🏮'],tag:'月圓人團圓 業績也圓滿'},
  10:{n:'金秋豐收',bg:['#9A4A16','#53250A'],ac:'#FFD08A',big:'🍁',dots:['🍂','✨'],tag:'金秋豐收 成果滿滿'},
  11:{n:'感恩十一月',bg:['#6B4226','#3A2213'],ac:'#F2C38B',big:'🍂',dots:['🙏','🌾'],tag:'感恩有你 一路同行'},
  12:{n:'聖誕年終',bg:['#1E5C3A','#0D3320'],ac:'#F2C14E',big:'🎄',dots:['🎁','❄️'],tag:'Merry Christmas 年終衝刺'}};
const PT_ST={'草稿':'','待主管審':'warn','已確認':'ok','退回':'danger-t'};

function ptOf(m){return(S.biz.months[m]||{}).poster||null}
function ptMeet(m){const c=(S.edu.courses||[]).filter(c=>(c.date||'').startsWith(m)&&/例會/.test((c.topic||'')+(c.cat||''))).sort((a,b)=>a.date.localeCompare(b.date))[0];return c?{date:c.date,time:c.time||''}:null}
function ptDefault(m){const b=S.biz.months[m]||{};const kg=b.kings||{};const mt=ptMeet(m)||{};const prev=ptOf(shiftM(m,-1));
  const join=a=>(a||[]).map(x=>x).filter(Boolean).join(' ');
  const L=[{l:'事業部三強',t:join((b.strong||[]).map(x=>x.leader||x.dept))},{l:'業務員三傑',t:join((b.elite||[]).map(x=>x.name))},
    {l:'壽險件數王',t:kg.case?.name?kg.case.name+(kg.case.val?` (${kg.case.val})`:''):''},{l:'行動投保王',t:'壽險-\n產險-'},{l:'天勤之星',t:''}];
  if(prev)for(const x of prev.lines||[])if(!L.some(y=>y.l===x.l))L.push({l:x.l,t:''});
  return{date:mt.date||'',time:mt.time||'09:00-10:00',title:'',tag:'',theme:+m.slice(5),lines:L,status:'草稿'}}
function ptTitle(m,p){return p.title||`${m.slice(0,4)} ${m.slice(5)}月例會`}
function ptTheme(m,p){return PT_THEME[(p&&p.theme)||+m.slice(5)]||PT_THEME[12]}
function ptDateTxt(d){return d?`${d.slice(0,4)}/${d.slice(5,7)}.${d.slice(8,10)}(${WD[new Date(d+'T00:00').getDay()]})`:'日期待定'}

/* ---------- 畫海報（1080×1528，和 Canva 原稿同比例） ---------- */
function ptWrap(ctx,txt,maxW){const out=[];for(const para of String(txt).split('\n')){let cur='';for(const ch of para){if(ctx.measureText(cur+ch).width>maxW&&cur){out.push(cur);cur=ch}else cur+=ch}out.push(cur)}return out}
async function ptRender(m,p,c){c=c||document.createElement('canvas');const W=1080,H=1528;c.width=W;c.height=H;const x=c.getContext('2d');const th=ptTheme(m,p);
  try{await document.fonts.load(`700 60px ${PT_FONT}`)}catch(e){}
  const g=x.createLinearGradient(0,0,W*.4,H);g.addColorStop(0,th.bg[0]);g.addColorStop(1,th.bg[1]);x.fillStyle=g;x.fillRect(0,0,W,H);
  // 裝飾：左上白色圓、右上大圓圖示、右下彩帶
  x.fillStyle='rgba(255,255,255,.95)';x.beginPath();x.arc(30,20,150,0,7);x.fill();
  x.fillStyle=th.ac;x.globalAlpha=.18;x.beginPath();x.arc(W-120,250,330,0,7);x.fill();x.globalAlpha=1;
  x.fillStyle='rgba(255,255,255,.12)';x.beginPath();x.arc(W-150,250,250,0,7);x.fill();
  x.fillStyle='#000';x.textAlign='center';x.textBaseline='middle';x.font=`300px ${PT_EMOJI}`;x.fillText(th.big,W-160,260);
  x.font=`70px ${PT_EMOJI}`;[[W-470,90],[W-70,600],[W-90,1130]].forEach(([a,b],i)=>x.fillText(th.dots[i%2],a,b));
  x.fillStyle='rgba(255,255,255,.5)';for(let i=0;i<5;i++)for(let j=0;j<4;j++){x.beginPath();x.arc(360+i*22,200+j*22,3.5,0,7);x.fill()}
  for(let i=0;i<3;i++){x.strokeStyle=i===1?th.ac:'rgba(255,255,255,.85)';x.lineWidth=i===1?34:18;x.beginPath();x.moveTo(W*.62,H+40-i*40);x.quadraticCurveTo(W*.9,H-60-i*40,W+60,H-170-i*40);x.stroke()}
  // 標題
  x.textAlign='left';x.textBaseline='alphabetic';x.fillStyle='#fff';x.font=`900 118px ${PT_FONT}`;x.fillText('公勝花蓮',80,330);
  let tt=ptTitle(m,p);let fs=96;x.font=`900 ${fs}px ${PT_FONT}`;while(x.measureText(tt).width>W-160&&fs>50){fs-=4;x.font=`900 ${fs}px ${PT_FONT}`}x.fillText(tt,80,450);
  const tag=p.tag||th.tag;x.fillStyle=th.ac;x.font=`700 44px ${PT_FONT}`;x.fillText(ptWrap(x,tag,W-160)[0],80,525);
  // 得獎人員標籤
  x.fillStyle='#fff';x.beginPath();x.roundRect(80,575,520,96,48);x.fill();x.fillStyle=th.bg[0];x.beginPath();x.arc(128,623,34,0,7);x.fill();
  x.strokeStyle='#fff';x.lineWidth=8;x.lineCap='round';x.lineJoin='round';x.beginPath();x.moveTo(118,605);x.lineTo(136,623);x.lineTo(118,641);x.stroke();
  x.fillStyle=th.bg[0];x.font=`800 54px ${PT_FONT}`;x.fillText('得獎人員',185,642);x.font=`54px ${PT_EMOJI}`;x.fillText('🏅',420,642);
  // 名單：自動縮字放進 700～1250
  const lines=(p.lines||[]).filter(l=>(l.t||'').replace(/[壽產]險-\s*/g,'').trim());const top=720,bot=1255,maxW=W-200;
  let s=48,rows;for(;s>=26;s-=2){x.font=`700 ${s}px ${PT_FONT}`;rows=[];let h=0;for(const l of lines){const lab=l.l+'：';const lw=x.measureText(lab).width;const tx=ptWrap(x,l.t.trim(),maxW-lw);rows.push({lab,lw,tx});h+=tx.length*s*1.45+s*.5}if(h<=bot-top)break}
  let y=top+s;x.fillStyle='#fff';for(const r of rows||[]){x.beginPath();x.arc(100,y-s*.35,s*.14,0,7);x.fill();x.font=`800 ${s}px ${PT_FONT}`;x.fillText(r.lab,130,y);x.font=`500 ${s}px ${PT_FONT}`;r.tx.forEach((t,i)=>{x.fillText(t,130+r.lw,y);y+=s*1.45});y+=s*.5}
  // 日期時間
  const blk=(cx,icon,lab,val)=>{x.fillStyle='rgba(255,255,255,.95)';x.beginPath();x.arc(cx,1370,62,0,7);x.fill();x.fillStyle=th.bg[0];x.strokeStyle=th.bg[0];x.lineWidth=7;x.lineCap='round';
    if(icon==='cal'){x.beginPath();x.roundRect(cx-30,1340,60,58,8);x.stroke();x.fillRect(cx-30,1340,60,16);x.fillRect(cx-18,1328,7,20);x.fillRect(cx+11,1328,7,20);for(let i=0;i<3;i++)for(let j=0;j<2;j++)x.fillRect(cx-19+i*15,1366+j*14,8,8)}
    else{x.beginPath();x.arc(cx,1370,32,0,7);x.stroke();x.beginPath();x.moveTo(cx,1370);x.lineTo(cx,1350);x.moveTo(cx,1370);x.lineTo(cx+16,1380);x.stroke()}
    x.fillStyle=th.ac;x.font=`800 40px ${PT_FONT}`;x.fillText(lab,cx+85,1350);x.fillStyle='#fff';x.font=`600 42px ${PT_FONT}`;x.fillText(val,cx+85,1408)};
  blk(130,'cal','DATE',ptDateTxt(p.date));blk(580,'clock','TIME',p.time||'');
  return c}
async function ptBlob(m){const p=ptOf(m);const c=await ptRender(m,p);return new Promise(ok=>c.toBlob(ok,'image/png'))}
async function ptDownload(m){dl(`${m}_月例會得獎海報.png`,await ptBlob(m))}
async function ptPreview(m){const el=document.getElementById('ptImg');if(!el)return;const p=ptOf(m);if(!p)return;const c=await ptRender(m,p);el.src=c.toDataURL('image/png')}

/* ---------- 例會提醒（給教育訓練組發 LINE） ---------- */
function ptNotice(m){const p=ptOf(m);if(!p)return'';const L=['📢 公勝花蓮 @All',`🏆 ${ptTitle(m,p)}`];
  L.push(`📅 ${p.date?fmtD(p.date):'日期待定'}${p.time?'　⏰ '+p.time:''}`);const tg=p.tag||ptTheme(m,p).tag;if(tg)L.push('✨ '+tg);L.push('','🎖 得獎人員');
  for(const l of p.lines||[]){const t=(l.t||'').split('\n').map(s=>s.trim()).filter(s=>s.replace(/^[壽產]險-\s*/,''));if(t.length)L.push(`・${l.l}：${t.join('、')}`)}
  L.push('','恭喜以上夥伴！例會現場頒獎，邀約夥伴準時出席 🙌');return L.join('\n')}

/* ---------- Athena 審核（規則檢查，不花 AI 費用） ---------- */
function ptCheck(m,p){const R=[],Y=[];const lines=(p.lines||[]).map(l=>({l:l.l,t:(l.t||'').replace(/[壽產]險-\s*(?=\n|$)/g,'').trim()}));
  if(!lines.some(l=>l.t))R.push('得獎名單是空的');if(!p.date)R.push('沒有填例會日期');
  if(p.date&&!p.date.startsWith(m))Y.push(`例會日期 ${p.date} 不在 ${+m.slice(5)} 月`);
  const mt=ptMeet(m);if(p.date&&mt&&mt.date!==p.date)Y.push(`課表上的例會是 ${fmtD(mt.date)}，海報寫 ${fmtD(p.date)}`);
  if(p.date&&calHolidays&&calHolidays()[p.date])Y.push(`${fmtD(p.date)} 是假日（${calHolidays()[p.date]}）`);
  for(const l of lines)if(!l.t)Y.push(`「${l.l}」沒有填（不填的話海報上不會出現）`);
  const roster=new Set((S.roster||[]).map(r=>r.name));
  if(roster.size){const miss=new Set();for(const l of lines){const ws=l.t.replace(/[壽產]險/g,' ').replace(/[\(（][^\)）]*[\)）]/g,' ').split(/[^\u4e00-\u9fff]+/).filter(w=>w.length>=2&&w.length<=4);
    const seen=new Set();for(const w of ws){if(!roster.has(w)&&!/事業部|通訊處|件|元|萬|名/.test(w))miss.add(w);if(seen.has(w)&&!/[壽產]險/.test(l.t))Y.push(`「${l.l}」重複出現 ${w}`);seen.add(w)}}
    if(miss.size)Y.push('名冊裡找不到：'+[...miss].join('、')+'（請確認是不是錯字）')}
  const lv=R.length?'r':Y.length?'y':'g';return{lv,notes:R.concat(Y),at:new Date().toISOString()}}
function ptSubmit(m){const p=ptOf(m);if(!p)return;const a=ptCheck(m,p);p.ath=a;p.by=roleName(ROLE);p.at=new Date().toISOString();
  if(a.lv==='r'){p.status='退回';toast('Athena 退回：'+a.notes[0])}
  else if(a.lv==='y'){p.status='待主管審';toast('Athena 有疑點，已送主管審')}
  else ptApprove(m,true);log(m+' 例會海報送審 → '+p.status);save();render()}
function ptApprove(m,auto){const b=S.biz.months[m];const p=b.poster;p.status='已確認';p.okAt=new Date().toISOString();p.okBy=auto?'Athena':roleName(ROLE);b.st='已公布';
  const sent=(S.edu.cal||{}).posterSent;if(sent)delete sent[m];if(auto)toast('Athena 審核通過，已同步給主管和教育訓練組');else{log(m+' 例會海報 主管核准');save();render()}}
function ptReject(m){const p=ptOf(m);modal(`<h2>退回例會海報</h2><label class="f"><span>退回原因（業推會看到）</span><textarea id="ptrj" rows="3"></textarea></label><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn danger" id="ptrjok">退回</button></div>`,mm=>{mm.querySelector('#ptrjok').onclick=()=>{p.status='退回';p.ath=Object.assign(p.ath||{},{notes:['主管：'+(mm.querySelector('#ptrj').value.trim()||'請修改')].concat((p.ath||{}).notes||[])});log(m+' 例會海報 主管退回');save();closeModal();render()}})}

/* ---------- 編輯 ---------- */
function ptEdit(m){const p=JSON.parse(JSON.stringify(ptOf(m)||ptDefault(m)));const th=ptTheme(m,p);
  const rowH=(l,i)=>`<div class="pt-row" data-i="${i}"><input class="pt-l" value="${esc(l.l)}" placeholder="獎項"><textarea class="pt-t" rows="${Math.max(1,(l.t||'').split('\n').length)}" placeholder="得獎人（要換行就按 Enter）">${esc(l.t)}</textarea><button class="btn sm danger-t" data-del="${i}">✕</button></div>`;
  modal(`<h2>${+m.slice(5)} 月例會海報</h2><div class="row2"><label class="f"><span>例會日期</span><input id="pt_d" type="date" value="${esc(p.date)}"></label><label class="f"><span>時間</span><input id="pt_tm" value="${esc(p.time)}"></label></div>
  <div class="row2"><label class="f"><span>標題</span><input id="pt_ti" value="${esc(p.title)}" placeholder="${esc(ptTitle(m,{}))}"></label><label class="f"><span>節日風格</span><select id="pt_th">${Object.entries(PT_THEME).map(([k,t])=>`<option value="${k}"${+k===+p.theme?' selected':''}>${t.big} ${k}月・${t.n}</option>`).join('')}</select></label></div>
  <label class="f"><span>標語（空白就用節日預設）</span><input id="pt_tg" value="${esc(p.tag)}" placeholder="${esc(th.tag)}"></label>
  <div class="sec-h" style="margin-top:6px">得獎名單</div><div id="ptRows">${p.lines.map(rowH).join('')}</div>
  <div class="bar"><button class="btn sm" id="ptAdd">${I('plus',14)}加一個獎項</button><button class="btn sm" id="ptHon">從榮耀榜重新帶入</button></div>
  <div class="acts"><button class="btn" onclick="closeModal()">取消</button><span style="flex:1"></span><button class="btn" id="ptSave">儲存草稿</button>${ROLE==='boss'?'<button class="btn p" id="ptOk">儲存並核准</button>':'<button class="btn p" id="ptSend">儲存並送 Athena 審</button>'}</div>`,mm=>{
    const read=()=>{p.date=mm.querySelector('#pt_d').value;p.time=mm.querySelector('#pt_tm').value.trim();p.title=mm.querySelector('#pt_ti').value.trim();p.theme=+mm.querySelector('#pt_th').value;p.tag=mm.querySelector('#pt_tg').value.trim();
      p.lines=[...mm.querySelectorAll('.pt-row')].map(r=>({l:r.querySelector('.pt-l').value.trim(),t:r.querySelector('.pt-t').value.replace(/\s+$/,'')})).filter(l=>l.l)};
    const redraw=()=>{mm.querySelector('#ptRows').innerHTML=p.lines.map(rowH).join('')};
    mm.querySelector('#ptRows').onclick=e=>{const d=e.target.dataset.del;if(d!=null){read();p.lines.splice(+d,1);redraw()}};
    mm.querySelector('#ptAdd').onclick=()=>{read();p.lines.push({l:'',t:''});redraw()};
    mm.querySelector('#ptHon').onclick=()=>{read();const d=ptDefault(m);for(const x of d.lines){const o=p.lines.find(y=>y.l===x.l);if(o&&x.t&&!/^壽險-/.test(x.t))o.t=x.t;else if(!o)p.lines.push(x)}redraw()};
    const put=st=>{read();const b=S.biz.months[m]=S.biz.months[m]||{strong:[],elite:[],kings:{},st:'草稿'};const was=b.poster&&b.poster.status;p.status=st||((was==='已確認'||was==='待主管審')?'草稿':(was||'草稿'));b.poster=p;log('編輯 '+m+' 例會海報');closeModal()};
    mm.querySelector('#ptSave').onclick=()=>{put();save();render()};
    const s=mm.querySelector('#ptSend');if(s)s.onclick=()=>{put();ptSubmit(m)};
    const o=mm.querySelector('#ptOk');if(o)o.onclick=()=>{put();p.ath=ptCheck(m,p);ptApprove(m,false)}})}

/* ---------- 業務推動組分頁 ---------- */
function ptView(m){const ed=can('biz');const p=ptOf(m);const isB=ROLE==='boss';const th=ptTheme(m,p);
  let h=`<div class="bar"><button class="btn sm" onclick="TAB.bizM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" value="${m}" onchange="TAB.bizM=this.value;render()"><button class="btn sm" onclick="TAB.bizM=shiftM('${m}',1);render()">${I('right',16)}</button>${p?`<span class="tag ${PT_ST[p.status]||''}">${esc(p.status)}</span>`:''}<span class="sp"></span>${ed?`<button class="btn p" onclick="ptEdit('${m}')">${p?'編輯海報':'開始做海報'}</button>`:''}</div>`;
  if(!p)return h+`<div class="card empty">${avatar('biz',40)}<p>${+m.slice(5)} 月例會海報還沒做。按「開始做海報」，${esc(pName('biz'))} 會從榮耀榜帶入三強、三傑和件數王，再補上行動投保王、天勤之星等獎項就好。<br>本月風格：${th.big} ${esc(th.n)}</p></div>`;
  const a=p.ath;const lvT={g:'🟢 Athena：沒有發現問題',y:'🟡 Athena：有幾個地方要請主管確認',r:'🔴 Athena：缺必要資料，退回修改'};
  h+=`<div class="pt-wrap"><div class="pt-img"><img id="ptImg" alt="例會海報預覽"></div><div class="pt-side">`;
  if(a)h+=`<div class="card"><h3>${avatar('athena',28)}<span class="ttl">${a.lv?lvT[a.lv]:'Athena'}</span></h3>${(a.notes||[]).length?`<ul class="pt-notes">${a.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}</div>`;
  h+=`<div class="card"><h3><span class="ttl">下一步</span></h3>`;
  if(p.status==='草稿'||p.status==='退回')h+=`<p class="mute">名單確認後按「送 Athena 審」。Athena 沒發現問題就直接同步給主管和教育訓練組；有疑點會送主管審。</p>${ed?`<button class="btn p" onclick="ptSubmit('${m}')">送 Athena 審</button>`:''}`;
  if(p.status==='待主管審')h+=isB?`<p class="mute">看過上面的疑點，需要改就按「編輯海報」，沒問題就核准。</p><div class="bar"><button class="btn p" onclick="ptApprove('${m}')">核准，同步給教育訓練組</button><button class="btn" onclick="ptReject('${m}')">退回業推</button></div>`:`<p class="mute">等主管審核中。</p>`;
  if(p.status==='已確認'){const sn=((S.edu.cal||{}).posterSent||{})[m];h+=`<p class="mute">${esc(p.okBy||'')} 已確認，主管和教育訓練組都收到了。${sn?`<br><span class="tag ok">${esc(sn.by)} 已發到 LINE 群組</span>`:'<br>等教育訓練組發到 LINE 群組。'}</p>`}
  h+=`<div class="bar"><button class="btn gold" onclick="ptDownload('${m}')">下載海報</button><button class="btn" onclick="copy(ptNotice('${m}'))">複製例會提醒</button></div></div></div></div>`;
  setTimeout(()=>ptPreview(m),0);return h}

/* ---------- 首頁提醒、鈴鐺 ---------- */
function ptCurM(){const m=ym();const mt=(ptOf(m)||{}).date||(ptMeet(m)||{}).date;return mt&&mt<today()?shiftM(m,1):m}
function ptTodo(){const m=ptCurM();const p=ptOf(m);const t=today();const mt=(p&&p.date)||(ptMeet(m)||{}).date;if(mt&&mt<t)return null;
  if(ROLE==='boss'&&p&&p.status==='待主管審')return{m,k:'boss',txt:`🟡 ${+m.slice(5)} 月例會海報等你審核（Athena 有疑點）`};
  if((ROLE==='edu'||ROLE==='boss')&&p&&p.status==='已確認'&&!((S.edu.cal||{}).posterSent||{})[m])return{m,k:'send'};
  if((ROLE==='biz'||ROLE==='boss')&&(!p||p.status==='草稿'||p.status==='退回')&&(t>=m+'-01'))return{m,k:'make',txt:`${+m.slice(5)} 月例會得獎海報${p?(p.status==='退回'?'被退回了，請修改後再送審':'還沒送 Athena 審'):'還沒做'}`};return null}
function ptAlert(){const d=ptTodo();return d&&d.k!=='make'?1:0}
function ptGo(m){TAB.biz='poster';TAB.bizM=m;go('biz')}
function ptMarkSent(m){if(!(can('edu')||ROLE==='boss')){toast('只有教育訓練組可以標記');return}const c=S.edu.cal=S.edu.cal||{};c.posterSent=c.posterSent||{};c.posterSent[m]={at:new Date().toISOString(),by:roleName(ROLE)};log(m+' 例會海報已發到 LINE 群組');save();render()}
function ptCard(){const d=ptTodo();if(!d)return'';const m=d.m;
  if(d.k==='send'){const p=ptOf(m);return`<div class="c b12" style="border-left:4px solid ${SLOT.edu.color}"><div class="ch">${avatar('edu',34)}<span style="margin-left:10px">${esc(pName('edu'))}：${+m.slice(5)} 月例會得獎海報確認好了（${p.date?fmtD(p.date):''}），請把海報和例會提醒發到 LINE 群組</span><span class="sp"></span><button class="btn sm gold" onclick="ptDownload('${m}')">下載海報</button><button class="btn sm p" onclick="copy(ptNotice('${m}'))">複製例會提醒</button><button class="btn sm" onclick="ptMarkSent('${m}')">標記已發送</button><button class="btn sm" onclick="ptGo('${m}')">看海報</button></div><pre class="rm-pre">${esc(ptNotice(m))}</pre></div>`}
  return`<div class="note${d.k==='boss'?' warn':''} b12" style="display:flex;gap:10px;align-items:center;cursor:pointer" onclick="ptGo('${m}')">${avatar(d.k==='boss'?'athena':'biz',28)}<span class="grow">${esc(d.txt)}</span><button class="btn sm">前往</button></div>`}
function ptBell(){const d=ptTodo();if(!d||d.k==='make')return false;ptGo(d.m);return true}
