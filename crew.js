/* ========== 幕僚團隊（團體照與介紹） ==========
   - 名字、職稱、個性等一律讀 personas.js 的 persona()，改了「我的幕僚」這頁就跟著變。
   - 「目前」只取系統真實紀錄（office.js 的 voStatus／voWork），看不到任務的人不顯示。
   - 人物全身圖是個人資料：只存在本人的私人儲存空間，不放進網站檔案；沒有匯入的人看到頭像版。 */
"use strict";

/* 團體照站位：x、y 是腳底在背景圖上的比例，m 是身高（公尺，用來算高矮）；後排先畫 */
const CREW_BG='office/v2/rooms/reception.webp',CREW_POS=[
  {slot:'org',x:.255,y:.908,m:1.82},{slot:'info',x:.455,y:.912,m:1.80},{slot:'biz',x:.661,y:.91,m:1.83},
  {slot:'edu',x:.353,y:.94,m:1.68},{slot:'athena',x:.556,y:.952,m:1.70},{slot:'fin',x:.76,y:.942,m:1.68}];
const crewH=p=>(p.y-.5)/1.24*p.m;   // 人物高度佔背景高度的比例：背景視平線在 50%、鏡頭高約 1.24 公尺

/* 高清全身圖：group 團體照用（正面站姿）、solo 個人介紹用。雲端 portraits/使用者ID/full-槽位.json，本機 IndexedDB 快取 */
const Full={data:{},_at:null,KINDS:['group','solo'],
  key:s=>'full_'+(ME?ME.id:'local')+'_'+s,path:s=>`${ME.id}/full-${s}.json`,
  check(d){for(const k of this.KINDS){const q=d&&d[k];if(!q||!(q.w>0&&q.h>0&&q.bh>0)||!isFinite(q.ax)||!isFinite(q.ay)||!/^[A-Za-z0-9+/=]+$/.test(q.src||''))throw new Error('全身圖缺少或格式不正確：'+k)}
    const t=d.toon;if(t&&(!(t.w>0&&t.h>0)||!t.at||!/^[A-Za-z0-9+/=]+$/.test(t.src||'')))throw new Error('3D 合照格式不正確')},   // toon：選填，3D 卡通合照；at 是每個人的左右位置
  set(s,d){this.drop(s);this.data[s]=Object.fromEntries(this.KINDS.map(k=>{const{src,...m}=d[k];return[k,{w:+m.w,h:+m.h,ax:+m.ax,ay:+m.ay,bh:+m.bh,url:URL.createObjectURL(new Blob([unb64(src)],{type:'image/webp'}))}]}));
    const t=d.toon;if(t)this.data[s].toon={w:+t.w,h:+t.h,at:Object.fromEntries(PEOPLE.filter(k=>isFinite(t.at[k])).map(k=>[k,+t.at[k]])),url:URL.createObjectURL(new Blob([unb64(t.src)],{type:'image/webp'}))}},
  drop(s){const o=this.data[s];if(o)for(const k in o)URL.revokeObjectURL(o[k].url);delete this.data[s]},
  at:s=>((Prefs.get('_full')||{}).slots||{})[s],
  async putAll(full){const at=Date.now(),done=[];
    for(const s of PEOPLE){const d=full[s];if(!d)continue;this.check(d);if(CLOUD&&ME)await Cloud.upload('portraits',this.path(s),new Blob([JSON.stringify(d)],{type:'application/json'}));await IDB.set(this.key(s),{at,d});this.set(s,d);done.push(s)}
    if(done.length)await Prefs.put('_full',{slots:{...((Prefs.get('_full')||{}).slots||{}),...Object.fromEntries(done.map(s=>[s,at]))}});return done.length},
  async raw(s){const at=this.at(s);if(!at)return null;let c=null;try{c=await IDB.get(this.key(s))}catch(e){}if(c&&c.at===at)return c.d;
    if(CLOUD&&ME){const d=JSON.parse(await(await Cloud.download('portraits',this.path(s))).text());this.check(d);try{await IDB.set(this.key(s),{at,d})}catch(e){}return d}return c?c.d:null},
  async clear(s){const p=Prefs.get('_full');this.drop(s);try{await IDB.del(this.key(s))}catch(e){}
    if(p&&p.slots&&p.slots[s]){const o={...p.slots};delete o[s];await Prefs.put('_full',{slots:o});if(CLOUD&&ME){try{await Cloud.remove('portraits',[this.path(s)])}catch(e){}}}},
  /* 進這一頁才載入；還沒有高清圖時，先用虛擬辦公室的站姿圖 */
  async load(){const id=ME?ME.id:'local';if(this._at===id)return false;this._at=id;const sig=()=>PEOPLE.map(s=>this.data[s]?2:Poses.data[s]?1:0).join(''),was=sig();
    await Promise.all(PEOPLE.map(async s=>{if(this.data[s])return;try{const d=await this.raw(s);if(d&&!this.data[s])this.set(s,d)}catch(e){console.warn('全身圖載入失敗',s,e);this._at=null}}));
    if(PEOPLE.some(s=>!this.data[s]))await Poses.loadAll();return was!==sig()}}; // 有新圖才重畫，載入失敗不會一直重試
const crewPic=(s,k)=>Full.data[s]?Full.data[s][k]:Poses.data[s]?Poses.data[s].stand:null;
/* 使用者自己：放在旁邊獨立一格與第一張介紹卡，不合成進幕僚的團體照（幕僚是虛擬人物，本人是真人照片） */
const crewMe=()=>{const p=Prefs.get(SELF)||{};return{name:(CLOUD?ME.display_name:ROLE==='boss'?S.team.bossName:'')||'我',title:p.title||(CLOUD&&ME.title)||(ROLE==='boss'?'單位主管':GROUPS[ROLE]?GUI[ROLE].short+'負責人':'團隊成員'),belief:p.belief||'',skills:p.skills||''}};
function crewEdit(){const m=crewMe();form('編輯我的介紹',[{k:'title',label:'職稱'},{k:'belief',label:'一句話',ph:'例如：陪每個人走穩每一步'},{k:'skills',label:'專長'}],m,o=>{Prefs.put(SELF,{...(Prefs.get(SELF)||{}),title:o.title,belief:o.belief,skills:o.skills}).then(()=>{toast('已儲存');render()}).catch(e=>toast('儲存失敗：'+e.message))})}
const crewDept=s=>s==='athena'?'秘書長':GUI[s].short;

function vCrew(){const ps=CREW_POS.filter(p=>crewPic(p.slot,'group')),pc=v=>(v*100).toFixed(3)+'%',AR=VO_W/VO_H;
  const want=SLOTS.some(({slot:s})=>Full.at(s)||((Prefs.get('_poses')||{}).slots||{})[s]),wait=want&&!ps.length&&Full._at!==(ME?ME.id:'local');
  const fig=p=>{const q=crewPic(p.slot,'group'),s=crewH(p)/q.bh;   // s：每個人物像素佔背景高度的比例
    return`<button class="cw-p" data-slot="${p.slot}" style="left:${pc(p.x-q.ax*s/AR)};top:${pc(p.y-q.ay*s)};height:${pc(q.h*s)};aspect-ratio:${q.w}/${q.h}" onclick="crewTo('${p.slot}')" aria-label="${esc(pName(p.slot))}，${esc(crewDept(p.slot))}"><img src="${q.url}" alt="" draggable="false"></button>`};
  const shade=p=>`<i class="cw-s" style="left:${pc(p.x)};top:${pc(p.y)};width:${pc(crewH(p)*.46/AR)}"></i>`;
  const card=({slot:s,color,light})=>{const p=persona(s),q=crewPic(s,'solo'),st=voStatus(s),w=st?voWork(s).list[0]:null,r=VO_ROOMS.find(x=>x.slot===s);
    const dl=[['個性',p.personality],['專長',p.skills],['語氣',p.tone]].filter(x=>x[1]);
    return`<article class="cw-c" id="cw-${s}" style="--ac:${color};--al:${light}"><div class="cw-f">${q?`<img src="${q.url}" width="${q.w}" height="${q.h}" alt="${esc(p.name)} 全身照" loading="lazy">`:avatar(s,96)}</div>
      <div class="cw-t"><small>${esc(crewDept(s))}<em>${esc(r.en)}</em></small><h3>${esc(p.name)}</h3>${p.title?`<div class="mute">${esc(p.title)}</div>`:''}${p.belief?`<blockquote>${esc(p.belief)}</blockquote>`:''}
      <dl>${dl.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}${w?`<div><dt>目前</dt><dd>${esc(w.tag+'：'+w.text)}</dd></div>`:''}</dl>
      <div class="cw-b"><button class="btn sm" onclick="voOpen('${r.id}')">${I('building',14)}${esc(r.name)}</button></div></div></article>`};
  const me=crewMe(),mq=crewPic(SELF,'group'),ms=crewPic(SELF,'solo');
  const hero=mq?`<div class="cw-me"><div class="cw-mf"><img src="${mq.url}" width="${mq.w}" height="${mq.h}" alt="${esc(me.name)} 全身照"></div><button class="cw-mc" onclick="crewTo('${SELF}')"><b>${esc(me.name)}</b><small>${esc(me.title)}</small></button></div>`:'';
  const tn=Full.data[SELF]&&Full.data[SELF].toon,toon=tn?`<div class="cw-photo cw-toon"><div class="cw-stage"><div class="cw-pic"><img class="cw-bg" src="${tn.url}" width="${tn.w}" height="${tn.h}" alt="七人 3D 卡通合照"></div>
    <div class="cw-cap">${Object.entries(tn.at).map(([s,x])=>`<button style="left:${pc(x)}" onclick="crewTo('${s}')"><b>${esc(s===SELF?me.name:pName(s))}</b><small>${esc(s===SELF?me.title:crewDept(s))}</small></button>`).join('')}</div></div><span class="cw-tag">七人合照・3D 卡通版</span><button class="btn sm cw-dl" onclick="crewSaveToon()">下載</button></div>`:'';
  const mine=ms?`<article class="cw-c cw-lead" id="cw-${SELF}" style="--ac:#A98C5B;--al:#EADFE4"><div class="cw-f"><img src="${ms.url}" width="${ms.w}" height="${ms.h}" alt="${esc(me.name)} 全身照"></div>
      <div class="cw-t"><small>${esc(me.title)}<em>${esc(VO_ROOM['my-office'].en)}</em></small><h3>${esc(me.name)}</h3>${me.belief?`<blockquote>${esc(me.belief)}</blockquote>`:''}
      <dl>${me.skills?`<div><dt>專長</dt><dd>${esc(me.skills)}</dd></div>`:''}<div><dt>目前</dt><dd>${voSummary(VO_ROOM['my-office']).map(esc).join('，')}</dd></div></dl>
      <div class="cw-b"><button class="btn sm" onclick="voOpen('my-office')">${I('building',14)}我的辦公室</button> <button class="btn sm" onclick="crewEdit()">${I('pen',14)}編輯介紹</button></div></div></article>`:'';
  return`<div class="cw"><div class="cw-top"><div><div class="en-k">Meet the Team</div><h2 class="vo-h">幕僚團隊</h2></div><span class="sp"></span>${ps.length===6?`<button class="btn" onclick="crewSave()">下載團體照</button>`:''}<button class="btn" onclick="go('ai')">${I('pen',14)}編輯幕僚</button></div>
  <div class="cw-hero${hero?' has-me':''}">${hero}${ps.length?`<div class="cw-photo"><div class="cw-stage"><div class="cw-pic" style="aspect-ratio:${VO_W}/${VO_H}"><img class="cw-bg" src="${CREW_BG}" width="${VO_W}" height="${VO_H}" alt="六位幕僚在接待大廳的團體照">${ps.map(shade).join('')}${ps.map(fig).join('')}</div>
    <div class="cw-cap">${ps.map(p=>`<button data-slot="${p.slot}" style="left:${pc(p.x)}" onclick="crewTo('${p.slot}')" tabindex="-1"><b>${esc(pName(p.slot))}</b><small>${esc(crewDept(p.slot))}</small></button>`).join('')}</div></div></div>`
  :`<div class="card cw-none">${wait?'<p class="mute">團體照載入中…</p>':`<p>還沒有幕僚的全身照。匯入人物包後，這裡會出現團體照。</p><button class="btn p" onclick="importPersonaFile()">匯入人物包</button>`}</div>`}</div>
  ${toon}<div class="cw-g">${mine}${SLOTS.map(card).join('')}</div></div>`}
function crewMount(){Full.load().then(ch=>{if(ch&&R==='crew')render()})}
function crewTo(s){const e=$('#cw-'+s);if(!e)return;e.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'center'});e.classList.remove('hit');void e.offsetWidth;e.classList.add('hit')}
async function crewSaveToon(){try{const t=Full.data[SELF].toon,i=new Image();i.src=t.url;await i.decode();const c=document.createElement('canvas');c.width=t.w;c.height=t.h;c.getContext('2d').drawImage(i,0,0);dl('七人合照_3D.jpg',await new Promise(r=>c.toBlob(r,'image/jpeg',.92)));toast('已下載合照')}catch(e){toast('下載失敗：'+e.message)}}
/* 把團體照合成一張圖下載（在瀏覽器裡完成，不上傳） */
async function crewSave(){try{const k=1.5,W=VO_W*k,H=VO_H*k,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),im=async u=>{const i=new Image();i.src=u;await i.decode();return i};g.imageSmoothingQuality='high';
    g.drawImage(await im(CREW_BG),0,0,W,H);
    for(const p of CREW_POS){const w=crewH(p)*.23*H;g.save();g.translate(p.x*W,p.y*H);g.scale(1,.13);const r=g.createRadialGradient(0,0,0,0,0,w);r.addColorStop(0,'rgba(38,24,14,.62)');r.addColorStop(.55,'rgba(38,24,14,.34)');r.addColorStop(1,'rgba(38,24,14,0)');g.fillStyle=r;g.fillRect(-w,-w,w*2,w*2);g.restore()}
    for(const p of CREW_POS){const q=crewPic(p.slot,'group'),s=crewH(p)*H/q.bh;g.drawImage(await im(q.url),p.x*W-q.ax*s,p.y*H-q.ay*s,q.w*s,q.h*s)}
    dl('幕僚團體照.jpg',await new Promise(r=>c.toBlob(r,'image/jpeg',.92)));toast('已下載團體照')}catch(e){toast('下載失敗：'+e.message)}}
