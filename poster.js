/* ========== Ryan：月例會得獎海報＋頒獎簡報 ==========
   流程：業務推動組（Ryan）月初填得獎名單 → 自動排成海報（每月節日風格）和頒獎簡報（一人一頁）→ 送 Athena 審
        🟢 Athena 沒發現問題：直接確認 ／ 🟡 有疑點：送主管審（鈴鐺）／ 🔴 缺必要資料：退回
        確認後：主管和教育訓練組（Hannah）首頁都會出現海報，教育訓練組下載海報、複製例會提醒發到 LINE 群組
   資料：S.biz.months['mtg-'+例會月]（得獎業績是前一個月的）；教育訓練組「已發送」記在 S.edu.cal.posterSent[月] */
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

/* ---------- 資料 ---------- */
/* 獎項：一行一人「單位 姓名 數字」；天勤之星「單位 姓名 壽險件數 FYC」 */
const PT_AW=[
  ['strong','事業部三強','受理業績','FYC','事業部 主管 FYC',3],
  ['elite','業務員三傑','受理業績','FYC','單位 姓名 FYC',3],
  ['caseK','壽險件數王','壽險件數','件','單位 姓名 件數',0],
  ['mobL','行動投保王・壽險','壽險件數','件','單位 姓名 件數',0],
  ['mobP','行動投保王・產險','產險件數','件','單位 姓名 件數',0],
  ['star','天勤之星','','','單位 姓名 壽險件數 FYC',0],
  ['future','未來之星','受理業績','FYC','單位 姓名 FYC',0]];
const ptK=m=>'mtg-'+m;
const PT_ICON={caseK:'👑',mobL:'📱',mobP:'📱',star:'⭐',future:'🚀'};
function ptOf(m){return S.biz.months[ptK(m)]||null}
function ptMeet(m){const c=(S.edu.courses||[]).filter(c=>(c.date||'').startsWith(m)&&/例會/.test((c.topic||'')+(c.cat||''))).sort((a,b)=>a.date.localeCompare(b.date))[0];return c?{date:c.date,time:c.time||''}:null}
const ptNum=s=>String(s||'').replace(/[^\d.]/g,'');
const ptFmt=v=>{const n=ptNum(v);if(!n)return'';const[a,b]=n.split('.');return(+a).toLocaleString('en-US')+(b?'.'+b:'')};
function ptParse(txt){return String(txt||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const tk=l.split(/[\s　，、]+/).filter(Boolean);const nums=[],words=[];
  for(const t of tk)(/^(FYC)?[\d,.]+(件)?$/i.test(t)?nums:words).push(t.replace(/^FYC/i,'').replace(/件$/,''));
  return{u:words.length>1?words[0]:'',n:words.length>1?words.slice(1).join(''):(words[0]||''),c:nums.length>1?ptNum(nums[0]):'',v:ptNum(nums[nums.length-1]||'')}})}
function ptUnparse(a){return(a||[]).map(x=>[x.u,x.n,x.c,x.v].filter(Boolean).join(' ')).join('\n')}
/* ---------- 榮耀榜（業績月份）：獎項和例會海報相同 ---------- */
function honorAw(hm){const b=S.biz.months[hm]||{};if(b.aw)return b.aw;const kg=b.kings||{};const o={};PT_AW.forEach(([k])=>o[k]=[]);
  o.strong=(b.strong||[]).filter(x=>x.dept||x.leader).map(x=>({u:x.dept||'',n:x.leader||'',v:ptNum(x.score)}));
  o.elite=(b.elite||[]).filter(x=>x.name).map(x=>({u:x.unit||'',n:x.name,v:ptNum(x.score)}));
  if(kg.case&&kg.case.name)o.caseK=[{u:'',n:kg.case.name,v:ptNum(kg.case.val)}];return o}
/* 存回榮耀榜，並維持舊欄位（首頁、虛擬辦公室、週報會用到） */
function honorPut(hm,aw){const b=S.biz.months[hm]=S.biz.months[hm]||{st:'草稿'};b.aw=aw;
  b.strong=(aw.strong||[]).map(x=>({dept:x.u,leader:x.n,score:x.v?ptFmt(x.v):''}));b.elite=(aw.elite||[]).map(x=>({name:x.n,unit:x.u,score:x.v?ptFmt(x.v):''}));
  const c=(aw.caseK||[])[0];b.kings=Object.assign({},b.kings||{},{case:c?{name:c.n,val:c.v?c.v+'件':''}:{}});return b}
function editHonor(hm){const a=honorAw(hm);
  modal(`<h2>${+hm.slice(5)} 月榮耀榜</h2><p class="mute" style="margin-top:0">獎項和例會海報一樣。一行一人，用空白隔開：「單位 姓名 數字」，可以從 Excel 直接貼上。填好後，${+shiftM(hm,1).slice(5)} 月例會的海報和頒獎簡報可以一鍵帶入。</p>
  ${PT_AW.map(([k,cat,,,ph])=>`<label class="f"><span>${cat}</span><textarea id="hn_${k}" rows="${k==='strong'||k==='elite'?3:2}" placeholder="${esc(ph)}">${esc(ptUnparse(a[k]))}</textarea></label>`).join('')}
  <div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn p" id="hnok">儲存</button></div>`,mm=>{mm.querySelector('#hnok').onclick=()=>{const aw={};for(const[k]of PT_AW)aw[k]=ptParse(mm.querySelector('#hn_'+k).value);
    const b=honorPut(hm,aw);if(!b.st)b.st='草稿';log('更新 '+hm+' 榮耀榜');save();closeModal();render()}})}
function honorView(hm,ed){const a=honorAw(hm);const medal=n=>`<span class="medal m${n}">${n}</span>`;
  const top=(k,t,unitLab)=>`<div class="card gold-b"><h3><span class="ttl">${t}</span></h3>${[0,1,2].map(i=>{const x=(a[k]||[])[i]||{};return`<div class="rank"><span>${medal(i+1)}</span><b>${esc(x.n||'—')}</b><span class="mute">${esc(x.u||'')}</span><b>${x.v?'FYC '+ptFmt(x.v):''}</b></div>`}).join('')}</div>`;
  const box=([k,cat])=>{const L=(a[k]||[]).filter(x=>x.n);return`<div class="card"><h3><span class="ttl">${PT_ICON[k]||''} ${cat}</span></h3>${L.length?L.map(x=>`<div class="rank"><b>${esc(x.n)}</b><span class="mute">${esc(x.u||'')}</span><b>${k==='star'?[x.c&&x.c+' 件',x.v&&'FYC '+ptFmt(x.v)].filter(Boolean).join('・'):k==='future'?(x.v?'FYC '+ptFmt(x.v):''):(x.v?x.v+' 件':'')}</b></div>`).join(''):'<div class="empty-s">—</div>'}</div>`};
  return`<div class="grid g2">${top('strong','事業部三強')}${top('elite','業務員三傑')}</div><div class="grid g2" style="margin-top:14px">${PT_AW.slice(2).map(box).join('')}</div>`}
function honorText(hm){const a=honorAw(hm);const md=['🥇','🥈','🥉'];const L=[`🏆 公勝花蓮 ${+hm.slice(5)}月榮耀榜 🏆`];
  for(const[k,cat]of PT_AW){const xs=(a[k]||[]).filter(x=>x.n);if(!xs.length)continue;L.push('',`【${cat}】`);
    xs.forEach((x,i)=>L.push(`${(k==='strong'||k==='elite')?md[i]||'・':'👑'} ${x.n}${x.u?'（'+x.u+'）':''} ${k==='star'?[x.c&&x.c+'件',x.v&&'FYC '+ptFmt(x.v)].filter(Boolean).join(' '):(k==='strong'||k==='elite'||k==='future')?(x.v?'FYC '+ptFmt(x.v):''):(x.v?x.v+'件':'')}`.trim()))}
  L.push('','恭喜以上夥伴！');return L.join('\n')}
/* 首頁榮耀榜小卡：七個獎項 */
function honorHome(hm){const a=honorAw(hm);const short={strong:'三強',elite:'三傑',caseK:'件數王',mobL:'投保王・壽',mobP:'投保王・產',star:'天勤之星',future:'未來之星'};
  const all=PT_AW.map(([k])=>[k,(a[k]||[]).filter(x=>x.n).map(x=>x.n)]).filter(([,n])=>n.length);
  if(!all.length)return'<div class="empty-s">尚未公布</div>';const rows=all.filter(([k])=>k==='strong'||k==='elite');const more=all.length-rows.length;
  return rows.map(([k,n])=>`<div class="hr hr2"><span class="hfl">${{strong:'🏆',elite:'🏅'}[k]||PT_ICON[k]||''}${short[k]}</span><span class="grow">${esc(n.join('・'))}</span></div>`).join('')+(more?`<div class="hr2"><span class="hfl">另有 ${more} 個獎項，點這裡看全部</span></div>`:'')}
/* 從前一個月的榮耀榜帶入全部獎項 */
function ptFromHonor(m){const a=honorAw(shiftM(m,-1));const o={};for(const[k]of PT_AW)if((a[k]||[]).some(x=>x.n))o[k]=a[k];return o}
function ptDefault(m){const mt=ptMeet(m)||{};const aw={};PT_AW.forEach(([k])=>aw[k]=[]);Object.assign(aw,ptFromHonor(m));
  return{st:'草稿',date:mt.date||'',time:mt.time||'09:00-10:00',title:'',tag:'',theme:+m.slice(5),aw,extra:'',status:'草稿'}}
function ptTitle(m,p){return p.title||`${m.slice(0,4)} ${m.slice(5)}月例會`}
function ptTheme(m,p){return PT_THEME[(p&&p.theme)||+m.slice(5)]||PT_THEME[12]}
function ptDateTxt(d){return d?`${d.slice(0,4)}/${d.slice(5,7)}.${d.slice(8,10)}(${WD[new Date(d+'T00:00').getDay()]})`:'日期待定'}
/* 海報上的條列 */
function ptLines(p){const a=p.aw||{};const nm=k=>(a[k]||[]).map(x=>x.n).filter(Boolean).join(' ');const cnt=k=>(a[k]||[]).filter(x=>x.n).map(x=>`${x.n}${x.v?` (${x.v}件)`:''}`).join(' ');
  const L=[{l:'事業部三強',t:nm('strong')},{l:'業務員三傑',t:nm('elite')},{l:'壽險件數王',t:cnt('caseK')},
    {l:'行動投保王',t:[cnt('mobL')&&'壽險-'+cnt('mobL'),cnt('mobP')&&'產險-'+cnt('mobP')].filter(Boolean).join('\n')},{l:'天勤之星',t:nm('star')},{l:'未來之星',t:nm('future')}];
  for(const l of String(p.extra||'').split('\n')){const i=l.search(/[:：]/);if(i>0)L.push({l:l.slice(0,i).trim(),t:l.slice(i+1).trim()})}
  return L.filter(l=>l.t)}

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
  const lines=ptLines(p);const top=720,bot=1255,maxW=W-200;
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
  for(const l of ptLines(p))L.push(`・${l.l}：${l.t.split('\n').join('、')}`);
  L.push('','恭喜以上夥伴！例會現場頒獎，邀約夥伴準時出席 🙌');return L.join('\n')}

/* ---------- Athena 審核（規則檢查，不花 AI 費用） ---------- */
function ptCheck(m,p){const R=[],Y=[];const a=p.aw||{};
  if(!ptLines(p).length)R.push('得獎名單是空的');if(!p.date)R.push('沒有填例會日期');
  if(p.date&&!p.date.startsWith(m))Y.push(`例會日期 ${p.date} 不在 ${+m.slice(5)} 月`);
  const mt=ptMeet(m);if(p.date&&mt&&mt.date!==p.date)Y.push(`課表上的例會是 ${fmtD(mt.date)}，海報寫 ${fmtD(p.date)}`);
  if(p.date&&typeof calHolidays==='function'&&calHolidays()[p.date])Y.push(`${fmtD(p.date)} 是假日（${calHolidays()[p.date]}）`);
  for(const[k,cat,,unit,,need]of PT_AW){const L=(a[k]||[]).filter(x=>x.n);
    if(need&&L.length&&L.length<need)Y.push(`${cat}只有 ${L.length} 位`);if(need&&!L.length)Y.push(`${cat}沒有填`);
    if(L.some(x=>!x.v&&k!=='star'))Y.push(`${cat}有人沒填${unit==='FYC'?' FYC':'件數'}`);
    if(need){const v=L.map(x=>+x.v||0);if(v.some((n,i)=>i&&n>v[i-1]))Y.push(`${cat}的名次和業績高低對不起來`)}
    const seen=new Set();for(const x of L){if(seen.has(x.n))Y.push(`${cat}重複出現 ${x.n}`);seen.add(x.n)}}
  const roster=new Set((S.roster||[]).map(r=>r.name));
  if(roster.size){const miss=new Set();for(const[k]of PT_AW)for(const x of a[k]||[])if(x.n&&!roster.has(x.n))miss.add(x.n);if(miss.size)Y.push('名冊裡找不到：'+[...miss].join('、')+'（請確認是不是錯字）')}
  const lv=R.length?'r':Y.length?'y':'g';return{lv,notes:R.concat(Y),at:new Date().toISOString()}}
function ptSubmit(m){const p=ptOf(m);if(!p)return;const a=ptCheck(m,p);p.ath=a;p.by=roleName(ROLE);p.at=new Date().toISOString();
  if(a.lv==='r'){p.status='退回';toast('Athena 退回：'+a.notes[0])}
  else if(a.lv==='y'){p.status='待主管審';toast('Athena 有疑點，已送主管審')}
  else ptApprove(m,true);log(m+' 例會海報與簡報送審 → '+p.status);save();render()}
function ptApprove(m,auto){const p=ptOf(m);p.status='已確認';p.st='已公布';p.okAt=new Date().toISOString();p.okBy=auto?'Athena':roleName(ROLE);
  const sent=(S.edu.cal||{}).posterSent;if(sent)delete sent[m];if(auto)toast('Athena 審核通過，已同步給主管和教育訓練組');else{log(m+' 例會海報與簡報 主管核准');save();render()}}
function ptReject(m){const p=ptOf(m);modal(`<h2>退回</h2><label class="f"><span>退回原因（業推會看到）</span><textarea id="ptrj" rows="3"></textarea></label><div class="acts"><button class="btn" onclick="closeModal()">取消</button><button class="btn danger" id="ptrjok">退回</button></div>`,mm=>{mm.querySelector('#ptrjok').onclick=()=>{p.status='退回';p.st='草稿';p.ath=Object.assign(p.ath||{},{notes:['主管：'+(mm.querySelector('#ptrj').value.trim()||'請修改')].concat((p.ath||{}).notes||[])});log(m+' 例會海報 主管退回');save();closeModal();render()}})}

/* ---------- 編輯 ---------- */
function ptEdit(m){const p=JSON.parse(JSON.stringify(ptOf(m)||ptDefault(m)));const th=ptTheme(m,p);p.aw=p.aw||{};
  modal(`<h2>${+m.slice(5)} 月例會得獎名單</h2><p class="mute" style="margin-top:0">得獎業績是 ${+shiftM(m,-1).slice(5)} 月的。一行一人，用空白隔開：「單位 姓名 數字」。海報和頒獎簡報都會用這份名單。</p>
  <div class="row2"><label class="f"><span>例會日期</span><input id="pt_d" type="date" value="${esc(p.date)}"></label><label class="f"><span>時間</span><input id="pt_tm" value="${esc(p.time)}"></label></div>
  ${PT_AW.map(([k,cat,,,ph])=>`<label class="f"><span>${cat}</span><textarea id="pt_${k}" rows="${k==='strong'||k==='elite'?3:2}" placeholder="${esc(ph)}">${esc(ptUnparse(p.aw[k]))}</textarea></label>`).join('')}
  <label class="f"><span>其他獎項（只放海報，例如「MDRT極速達標獎金賽：游馥蓮 $3000」，一行一項）</span><textarea id="pt_ex" rows="2">${esc(p.extra||'')}</textarea></label>
  <details><summary class="mute">標題、標語、節日風格</summary><div class="row2"><label class="f"><span>標題</span><input id="pt_ti" value="${esc(p.title)}" placeholder="${esc(ptTitle(m,{}))}"></label><label class="f"><span>節日風格</span><select id="pt_th">${Object.entries(PT_THEME).map(([k,t])=>`<option value="${k}"${+k===+p.theme?' selected':''}>${t.big} ${k}月・${t.n}</option>`).join('')}</select></label></div>
  <label class="f"><span>標語（空白就用節日預設）</span><input id="pt_tg" value="${esc(p.tag)}" placeholder="${esc(th.tag)}"></label></details>
  <div class="acts"><button class="btn" id="ptHon">從 ${+shiftM(m,-1).slice(5)} 月榮耀榜帶入</button><span style="flex:1"></span><button class="btn" onclick="closeModal()">取消</button><button class="btn" id="ptSave">儲存草稿</button>${ROLE==='boss'?'<button class="btn p" id="ptOk">儲存並核准</button>':'<button class="btn p" id="ptSend">儲存並送 Athena 審</button>'}</div>`,mm=>{
    const q=s=>mm.querySelector(s);
    q('#ptHon').onclick=()=>{const h=ptFromHonor(m);if(!Object.keys(h).length){toast('上個月的榮耀榜還沒填');return}for(const k in h)if(h[k].length)q('#pt_'+k).value=ptUnparse(h[k]);toast('已從榮耀榜帶入')};
    const put=st=>{p.date=q('#pt_d').value;p.time=q('#pt_tm').value.trim();p.title=q('#pt_ti').value.trim();p.theme=+q('#pt_th').value;p.tag=q('#pt_tg').value.trim();p.extra=q('#pt_ex').value.trim();
      for(const[k]of PT_AW)p.aw[k]=ptParse(q('#pt_'+k).value);const was=(ptOf(m)||{}).status;p.status=(was==='已確認'||was==='待主管審')?'草稿':(was||'草稿');p.st='草稿';S.biz.months[ptK(m)]=p;log('編輯 '+m+' 例會得獎名單');closeModal()};
    q('#ptSave').onclick=()=>{put();save();render()};
    const s=q('#ptSend');if(s)s.onclick=()=>{put();ptSubmit(m)};
    const o=q('#ptOk');if(o)o.onclick=()=>{put();p.ath=ptCheck(m,p);ptApprove(m,false)}})}

/* ---------- 業務推動組分頁 ---------- */
function ptView(m){const ed=can('biz');const p=ptOf(m);const isB=ROLE==='boss';const th=ptTheme(m,p);
  let h=`<div class="bar"><button class="btn sm" onclick="TAB.ptM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" value="${m}" onchange="TAB.ptM=this.value;render()"><button class="btn sm" onclick="TAB.ptM=shiftM('${m}',1);render()">${I('right',16)}</button><span class="mute">月例會</span>${p?`<span class="tag ${PT_ST[p.status]||''}">${esc(p.status)}</span>`:''}<span class="sp"></span>${ed?`<button class="btn p" onclick="ptEdit('${m}')">${p?'編輯得獎名單':'開始填得獎名單'}</button>`:''}</div>`;
  if(!p)return h+`<div class="card empty">${avatar('biz',40)}<p>${+m.slice(5)} 月例會的得獎名單還沒填（頒發 ${+shiftM(m,-1).slice(5)} 月的獎項）。<br>按「開始填得獎名單」，${esc(pName('biz'))} 會從榮耀榜帶入三強、三傑和件數王，再補上行動投保王、天勤之星、未來之星就好。填完會自動做好例會海報和頒獎簡報。<br>本月風格：${th.big} ${esc(th.n)}</p></div>`;
  const a=p.ath;const lvT={g:'🟢 Athena：沒有發現問題',y:'🟡 Athena：有幾個地方要請主管確認',r:'🔴 Athena：缺必要資料，退回修改'};
  h+=`<div class="pt-wrap"><div class="pt-img"><img id="ptImg" alt="例會海報預覽"></div><div class="pt-side">`;
  if(a)h+=`<div class="card"><h3>${avatar('athena',28)}<span class="ttl">${a.lv?lvT[a.lv]:'Athena'}</span></h3>${(a.notes||[]).length?`<ul class="pt-notes">${a.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}</div>`;
  h+=`<div class="card"><h3><span class="ttl">下一步</span></h3>`;
  if(p.status==='草稿'||p.status==='退回')h+=`<p class="mute">名單確認後按「送 Athena 審」。Athena 沒發現問題就直接同步給主管和教育訓練組；有疑點會送主管審。</p>${ed?`<button class="btn p" onclick="ptSubmit('${m}')">送 Athena 審</button>`:''}`;
  if(p.status==='待主管審')h+=isB?`<p class="mute">看過上面的疑點，需要改就按「編輯得獎名單」，沒問題就核准。</p><div class="bar"><button class="btn p" onclick="ptApprove('${m}')">核准，同步給教育訓練組</button><button class="btn" onclick="ptReject('${m}')">退回業推</button></div>`:`<p class="mute">等主管審核中。</p>`;
  if(p.status==='已確認'){const sn=((S.edu.cal||{}).posterSent||{})[m];h+=`<p class="mute">${esc(p.okBy||'')} 已確認，主管和教育訓練組都收到了。${sn?`<br><span class="tag ok">${esc(sn.by)} 已發到 LINE 群組</span>`:'<br>等教育訓練組發到 LINE 群組。'}</p>`}
  h+=`<div class="bar"><button class="btn gold" onclick="ptDownload('${m}')">下載海報</button><button class="btn" onclick="copy(ptNotice('${m}'))">複製例會提醒</button></div></div>
  <div class="card"><h3><span class="ttl">頒獎簡報</span><span class="sp"></span><span class="mute">${ptSlides(m,p).length} 頁</span></h3><p class="mute" style="margin-top:0">一位得獎人一頁，例會現場直接播放。點縮圖從那一頁開始播，按方向鍵或點畫面換頁。</p><div class="bar"><button class="btn p" onclick="ptPlay('${m}')">全螢幕播放</button><button class="btn" onclick="ptPptx('${m}')">下載 PowerPoint</button></div><div id="ptThumbs" class="pt-thumbs"><span class="mute">產生縮圖中…</span></div></div></div></div>`;
  setTimeout(()=>{ptPreview(m);ptThumbs(m)},0);return h}

/* ---------- 首頁提醒、鈴鐺 ---------- */
function ptCurM(){const m=ym();const mt=(ptOf(m)||{}).date||(ptMeet(m)||{}).date;return(mt?mt<today():+today().slice(8)>15)?shiftM(m,1):m}
function ptTodo(){const m=ptCurM();const p=ptOf(m);const t=today();const mt=(p&&p.date)||(ptMeet(m)||{}).date;if(mt&&mt<t)return null;
  if(ROLE==='boss'&&p&&p.status==='待主管審')return{m,k:'boss',txt:`🟡 ${+m.slice(5)} 月例會海報和頒獎簡報等你審核（Athena 有疑點）`};
  if((ROLE==='edu'||ROLE==='boss')&&p&&p.status==='已確認'&&!((S.edu.cal||{}).posterSent||{})[m])return{m,k:'send'};
  if((ROLE==='biz'||ROLE==='boss')&&(!p||p.status==='草稿'||p.status==='退回')&&(t>=m+'-01'))return{m,k:'make',txt:`${+m.slice(5)} 月例會得獎名單${p?(p.status==='退回'?'被退回了，請修改後再送審':'還沒送 Athena 審'):'還沒填（海報和頒獎簡報會自動做好）'}`};return null}
function ptAlert(){const d=ptTodo();return d&&d.k!=='make'?1:0}
function ptGo(m){TAB.biz='poster';TAB.ptM=m;go('biz')}
function ptMarkSent(m){if(!(can('edu')||ROLE==='boss')){toast('只有教育訓練組可以標記');return}const c=S.edu.cal=S.edu.cal||{};c.posterSent=c.posterSent||{};c.posterSent[m]={at:new Date().toISOString(),by:roleName(ROLE)};log(m+' 例會海報已發到 LINE 群組');save();render()}
function ptCard(){const d=ptTodo();if(!d)return'';const m=d.m;
  if(d.k==='send'){const p=ptOf(m);return`<div class="c b12" style="border-left:4px solid ${SLOT.edu.color}"><div class="ch">${avatar('edu',34)}<span style="margin-left:10px">${esc(pName('edu'))}：${+m.slice(5)} 月例會得獎海報確認好了（${p.date?fmtD(p.date):''}），請把海報和例會提醒發到 LINE 群組</span><span class="sp"></span><button class="btn sm gold" onclick="ptDownload('${m}')">下載海報</button><button class="btn sm p" onclick="copy(ptNotice('${m}'))">複製例會提醒</button><button class="btn sm" onclick="ptMarkSent('${m}')">標記已發送</button><button class="btn sm" onclick="ptGo('${m}')">看海報和簡報</button></div><pre class="rm-pre">${esc(ptNotice(m))}</pre></div>`}
  return`<div class="note${d.k==='boss'?' warn':''} b12" style="display:flex;gap:10px;align-items:center;cursor:pointer" onclick="ptGo('${m}')">${avatar(d.k==='boss'?'athena':'biz',28)}<span class="grow">${esc(d.txt)}</span><button class="btn sm">前往</button></div>`}
function ptBell(){const d=ptTodo();if(!d||d.k==='make')return false;ptGo(d.m);return true}

/* ---------- 頒獎簡報（16:9，一人一頁，不放照片） ---------- */
function ptSlides(m,p){const a=p.aw||{};const S2=[{t:'cover'}];const rk=['第一名','第二名','第三名'];
  for(const [k,cat,lab,unit] of PT_AW)(a[k]||[]).filter(x=>x.n).forEach((x,i)=>{
    const mt=k==='star'?[x.c&&['壽險件數',x.c+' 件'],x.v&&['受理業績','FYC '+ptFmt(x.v)]].filter(Boolean):x.v?[[lab,unit==='FYC'?'FYC '+ptFmt(x.v):x.v+' 件']]:[];
    S2.push({t:'aw',k,cat,rank:(k==='strong'||k==='elite')?i+1:0,rkT:(k==='strong'||k==='elite')?rk[i]||'':'',u:x.u,n:x.n,mt})});
  S2.push({t:'end'});return S2}
function ptGold(x,y0,y1){const g=x.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'#FFF1B8');g.addColorStop(.45,'#E2B75A');g.addColorStop(1,'#A87A2A');return g}
function ptFit(x,t,w,size,weight){let s=size;x.font=`${weight} ${s}px ${PT_FONT}`;while(x.measureText(t).width>w&&s>20){s-=4;x.font=`${weight} ${s}px ${PT_FONT}`}return s}
async function ptSlideRender(m,p,sd,c){c=c||document.createElement('canvas');const W=1920,H=1080;c.width=W;c.height=H;const x=c.getContext('2d');const th=ptTheme(m,p);
  try{await document.fonts.load(`900 60px ${PT_FONT}`)}catch(e){}
  const bg=x.createRadialGradient(W/2,H*.35,80,W/2,H/2,1150);bg.addColorStop(0,'#1F2C47');bg.addColorStop(.6,'#0F1729');bg.addColorStop(1,'#070B14');x.fillStyle=bg;x.fillRect(0,0,W,H);
  // 光束
  x.save();x.globalAlpha=.06;x.fillStyle='#F6D98A';for(let i=-4;i<=4;i++){x.beginPath();x.moveTo(W/2,-100);x.lineTo(W/2+i*260-45,H+100);x.lineTo(W/2+i*260+45,H+100);x.fill()}x.restore();
  // 金色亮片（固定位置）
  let sd0=+(m.replace('-',''))+(sd.n||'').length*7;const rnd=()=>(sd0=(sd0*9301+49297)%233280)/233280;
  for(let i=0;i<70;i++){const px=rnd()*W,py=rnd()*H;if(px>180&&px<W-180&&py>170&&py<H-150&&rnd()<.75)continue;x.save();x.translate(px,py);x.rotate(rnd()*3);x.globalAlpha=.35+rnd()*.5;x.fillStyle=rnd()<.7?ptGold(x,-8,8):'#fff';x.fillRect(-6,-3,12+rnd()*10,6);x.restore()}
  // 邊框與角落金帶
  x.strokeStyle=ptGold(x,0,H);x.lineWidth=6;x.strokeRect(48,48,W-96,H-96);x.lineWidth=2;x.strokeRect(64,64,W-128,H-128);
  const band=(pts)=>{x.fillStyle=ptGold(x,0,H);x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.fill()};
  band([[0,0],[260,0],[0,260]]);x.fillStyle='#070B14';x.beginPath();x.moveTo(0,0);x.lineTo(200,0);x.lineTo(0,200);x.fill();band([[0,0],[150,0],[0,150]]);
  band([[W,H],[W-260,H],[W,H-260]]);x.fillStyle='#070B14';x.beginPath();x.moveTo(W,H);x.lineTo(W-200,H);x.lineTo(W,H-200);x.fill();band([[W,H],[W-150,H],[W,H-150]]);
  // 當月節日小圖示
  x.textAlign='center';x.textBaseline='middle';x.fillStyle='#000';x.font=`80px ${PT_EMOJI}`;x.fillText(th.big,W-150,150);
  const pm=shiftM(m,-1);const tag=`公勝花蓮　${m.slice(2,4)}${m.slice(5)}月例會`;
  const brush=(cx,y,w)=>{x.fillStyle=ptGold(x,y-10,y+10);for(let i=0;i<4;i++){x.globalAlpha=.9-i*.18;x.beginPath();x.roundRect(cx-w/2+i*26,y+i*9-5,w-i*52,7,4);x.fill()}x.globalAlpha=1};
  if(sd.t==='cover'||sd.t==='end'){
    if(sd.t==='cover'){x.fillStyle='#E9D9A6';x.font=`700 72px ${PT_FONT}`;x.fillText(`${pm.slice(0,4)} 年 ${+pm.slice(5)} 月`,W/2,330);
      x.fillStyle=ptGold(x,420,600);x.font=`900 190px ${PT_FONT}`;x.fillText('績優人員頒獎',W/2,520);brush(W/2,650,900);
      x.fillStyle='#fff';x.font=`600 56px ${PT_FONT}`;x.fillText(`公勝花蓮　${m.slice(0,4)} 年 ${+m.slice(5)} 月例會`,W/2,770);x.font=`110px ${PT_EMOJI}`;x.fillStyle='#000';x.fillText('🏆',W/2,170)}
    else{x.fillStyle=ptGold(x,380,560);x.font=`900 200px ${PT_FONT}`;x.fillText('Thank You',W/2,470);brush(W/2,610,800);x.fillStyle='#fff';x.font=`600 64px ${PT_FONT}`;x.fillText('恭喜所有得獎夥伴！',W/2,730);x.fillStyle='#E9D9A6';x.font=`500 44px ${PT_FONT}`;x.fillText(p.tag||th.tag,W/2,830)}
    return c}
  // 標題
  x.fillStyle='#E9D9A6';x.font=`600 36px ${PT_FONT}`;x.fillText(tag,W/2,H-110);
  const cs=ptFit(x,sd.cat,1100,120,900);x.fillStyle=ptGold(x,150-cs/2,150+cs/2);x.fillText(sd.cat,W/2-60,170);brush(W/2-60,260,820);
  // 獎章
  const cx=560,cy=620,r=210;
  x.fillStyle='#8E1F2A';x.beginPath();x.moveTo(cx-120,cy+120);x.lineTo(cx-180,cy+360);x.lineTo(cx-110,cy+320);x.lineTo(cx-60,cy+380);x.lineTo(cx-10,cy+170);x.fill();
  x.fillStyle='#1E3A6B';x.beginPath();x.moveTo(cx+120,cy+120);x.lineTo(cx+180,cy+360);x.lineTo(cx+110,cy+320);x.lineTo(cx+60,cy+380);x.lineTo(cx+10,cy+170);x.fill();
  for(let sgn of[-1,1])for(let i=0;i<9;i++){const a=Math.PI/2+sgn*(0.5+i*.27);const lx=cx+Math.cos(a)*(r+55),ly=cy+Math.sin(a)*(r+55);x.save();x.translate(lx,ly);x.rotate(a+sgn*Math.PI/2.6);x.fillStyle=ptGold(x,-22,22);x.beginPath();x.ellipse(0,0,15,34,0,0,7);x.fill();x.restore()}
  x.fillStyle=ptGold(x,cy-r,cy+r);x.beginPath();x.arc(cx,cy,r,0,7);x.fill();x.fillStyle='#121C31';x.beginPath();x.arc(cx,cy,r-26,0,7);x.fill();
  x.strokeStyle=ptGold(x,cy-r,cy+r);x.lineWidth=4;x.beginPath();x.arc(cx,cy,r-44,0,7);x.stroke();
  if(sd.rank){x.fillStyle=ptGold(x,cy-120,cy+120);x.font=`900 230px ${PT_FONT}`;x.fillText(String(sd.rank),cx,cy+14)}else{x.fillStyle='#000';x.font=`170px ${PT_EMOJI}`;x.fillText(PT_ICON[sd.k]||'🏅',cx,cy+10)}
  // 得獎人
  x.textAlign='left';x.textBaseline='alphabetic';const X=960;let y=420;
  if(sd.rkT){x.fillStyle=ptGold(x,y-50,y+30);x.beginPath();x.roundRect(X,y-58,250,84,42);x.fill();x.fillStyle='#121C31';x.font=`800 50px ${PT_FONT}`;x.fillText(sd.rkT,X+38,y-14);y+=90}
  if(sd.u){x.fillStyle='#E9D9A6';x.font=`600 56px ${PT_FONT}`;x.fillText(sd.u,X,y);y+=40}
  const ns=ptFit(x,sd.n,820,170,900);x.fillStyle='#fff';x.fillText(sd.n,X,y+ns*.85);y+=ns+50;
  x.fillStyle=ptGold(x,y,y+4);x.fillRect(X,y-20,520,4);y+=40;
  sd.mt.forEach(([lab,val],i)=>{const xx=X+(sd.mt.length>1?i*430:0);x.fillStyle='#C9B47A';x.font=`600 42px ${PT_FONT}`;x.fillText(lab,xx,y);x.fillStyle=ptGold(x,y+20,y+110);x.font=`900 ${sd.mt.length>1?78:96}px ${PT_FONT}`;x.fillText(val,xx,y+100)});
  return c}
let ptPPTX=null;
function ptLoadPptx(){return ptPPTX||(ptPPTX=new Promise((ok,no)=>{const s=document.createElement('script');s.src='lib/pptxgen.bundle.js';s.onload=ok;s.onerror=()=>{ptPPTX=null;no(new Error('簡報元件載入失敗'))};document.head.appendChild(s)}))}
async function ptPptx(m){const p=ptOf(m);if(!p)return;toast('正在產生簡報…');await ptLoadPptx();const ps=new window.PptxGenJS();ps.layout='LAYOUT_16x9';ps.title=`${m} 例會頒獎`;
  const c=document.createElement('canvas');for(const sd of ptSlides(m,p)){await ptSlideRender(m,p,sd,c);ps.addSlide().addImage({data:c.toDataURL('image/jpeg',.9),x:0,y:0,w:10,h:5.625})}
  await ps.writeFile({fileName:`${m}_例會頒獎簡報.pptx`})}
async function ptPlay(m,start){const p=ptOf(m);if(!p)return;const L=ptSlides(m,p);const c=document.createElement('canvas');const imgs=[];
  for(const sd of L){await ptSlideRender(m,p,sd,c);imgs.push(c.toDataURL('image/jpeg',.9))}
  let i=start||0;const d=document.createElement('div');d.className='pt-play';d.innerHTML=`<img><div class="pt-pn"><button class="btn sm" data-a="-1">‹</button><span></span><button class="btn sm" data-a="1">›</button><button class="btn sm" data-a="x">關閉</button></div>`;document.body.appendChild(d);
  const show=()=>{d.querySelector('img').src=imgs[i];d.querySelector('span').textContent=`${i+1} / ${imgs.length}`};
  const close=()=>{document.removeEventListener('keydown',kd);d.remove();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})};
  const mv=n=>{i=Math.max(0,Math.min(imgs.length-1,i+n));show()};
  const kd=e=>{if(e.key==='Escape')close();else if(['ArrowRight','ArrowDown','PageDown',' ','Enter'].includes(e.key)){e.preventDefault();mv(1)}else if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)){e.preventDefault();mv(-1)}};
  document.addEventListener('keydown',kd);d.onclick=e=>{const a=e.target.dataset.a;if(a==='x')close();else if(a)mv(+a);else if(e.target.tagName==='IMG')mv(1)};
  show();try{await d.requestFullscreen()}catch(e){}}
async function ptThumbs(m){const el=document.getElementById('ptThumbs');const p=ptOf(m);if(!el||!p)return;const L=ptSlides(m,p);const c=document.createElement('canvas');let h='';
  for(let i=0;i<L.length;i++){await ptSlideRender(m,p,L[i],c);const t=document.createElement('canvas');t.width=384;t.height=216;t.getContext('2d').drawImage(c,0,0,384,216);h+=`<img src="${t.toDataURL('image/jpeg',.8)}" onclick="ptPlay('${m}',${i})" alt="第 ${i+1} 頁">`}el.innerHTML=h}
