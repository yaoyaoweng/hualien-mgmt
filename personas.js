/* AI 助理人物層：只負責「顯示」（名字、肖像、個性、語氣、稱呼）。
   組別功能、資料與權限一律以 group 代碼（edu/org/biz/info/fin）判斷，改名或換照片都不影響。 */
"use strict";
const SLOTS=[
  {slot:'athena',group:null, dept:'秘書長',     route:'boss', color:'#244B43', light:'#DCE7DE'},
  {slot:'edu',   group:'edu',dept:'教育訓練組', route:'edu',  color:'#A67D5D', light:'#E7D3BF'},
  {slot:'org',   group:'org',dept:'組織發展組', route:'org',  color:'#697F5A', light:'#D5DFCE'},
  {slot:'biz',   group:'biz',dept:'業務推動組', route:'biz',  color:'#793E49', light:'#EDDCE0'},
  {slot:'info',  group:'info',dept:'資訊推動組',route:'info', color:'#344A65', light:'#D8E3EB'},
  {slot:'fin',   group:'fin',dept:'總務財務組', route:'fin',  color:'#81728D', light:'#E5DCE9'},
];
const SLOT=Object.fromEntries(SLOTS.map(s=>[s.slot,s]));
/* 使用者自己：只有形象照與動作圖，不是幕僚，沒有組別、任務或權限。存法與幕僚相同（只有本人能讀） */
const SELF='self',PEOPLE=[...SLOTS.map(s=>s.slot),SELF];
/* 系統預設（通用）角色：沒有真人肖像，以組別色與字首呈現；每位使用者可自行改成自己的助理 */
const GENERIC={
  athena:{name:'營運秘書',title:'中央營運管理',gender:'',nationality:'',personality:'沉穩、有條理',tone:'先講結論，簡潔專業',address:'您',skills:'營運管理、跨組協調',belief:''},
  edu:{name:'教育顧問',title:'教育訓練',gender:'',nationality:'',personality:'親切、有耐心',tone:'循序漸進',address:'您',skills:'課程安排、訓練規劃',belief:''},
  org:{name:'組發顧問',title:'組織發展',gender:'',nationality:'',personality:'熱情、善於觀察',tone:'正向鼓勵',address:'您',skills:'增員追蹤、活動企劃',belief:''},
  biz:{name:'業推顧問',title:'業務推動',gender:'',nationality:'',personality:'積極、重數據',tone:'以數字說話',address:'您',skills:'榮耀榜、競賽推動',belief:''},
  info:{name:'資訊顧問',title:'資訊推動',gender:'',nationality:'',personality:'好奇、反應快',tone:'把技術講簡單',address:'您',skills:'社群排程、數位工具',belief:''},
  fin:{name:'財務顧問',title:'總務財務',gender:'',nationality:'',personality:'理性、細心',tone:'條理清楚、提醒風險',address:'您',skills:'收支管理、報表',belief:''},
};
const P_FIELDS=[['name','名字'],['title','職稱'],['gender','性別'],['nationality','國籍風格'],['age','年齡'],['look','外型'],['personality','個性'],['skills','專長'],['tone','溝通語氣'],['address','怎麼稱呼你'],['belief','核心信念']];
function persona(slot){return Object.assign({},GENERIC[slot],Prefs.get(slot)||{})}
function pName(slot){return persona(slot).name||GENERIC[slot].name}
function avatar(slot,size=40,cls=''){
  const p=persona(slot),c=SLOT[slot].color,u=Portraits.urls[slot];
  if(u)return`<img class="av ${cls}" src="${u}" alt="${esc(p.name)}" style="width:${size}px;height:${size}px">`;
  const ch=(p.name||'?').trim().slice(0,1).toUpperCase();
  return`<span class="av mono ${cls}" style="width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px;background:${c}">${esc(ch)}</span>`}
/* 自己的頭像：有形象照就用照片，沒有就維持原本的字首圓圈 */
function selfPic(cls,style=''){const u=Portraits.urls[SELF];return u?`<img class="${cls}" src="${u}" alt="" style="object-fit:cover;${style}">`:''}
function shade(hex,p){const n=parseInt(hex.slice(1),16);let r=n>>16,g=(n>>8)&255,b=n&255;const f=v=>Math.max(0,Math.min(255,Math.round(v+(p/100)*255)));return'#'+[f(r),f(g),f(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function slotOfGroup(g){return g||'athena'}

/* 匯入人物包（.json）：{app:'hl-mgmt',type:'personas',personas:{slot:{...}},portraits:{slot:'base64'},poses:{slot:{stand:{...}}},full:{slot:{group:{...},solo:{...}}}}，四個部分都可以只給一部分；slot 用 self 代表使用者自己 */
async function importPersonaPack(p){
  if(p.app!=='hl-mgmt'||p.type!=='personas')throw new Error('這不是幕僚人物包');
  let n=0;for(const s of PEOPLE){const d=p.personas&&p.personas[s];const pic=p.portraits&&p.portraits[s];if(!d&&!pic)continue;
    const val=d?{...(s===SELF?Prefs.get(s)||{}:{}),...d}: /* 自己的職稱與介紹不被人物包蓋掉 */{...(Prefs.get(s)||{})}; // 只有肖像（肖像更新包）：保留原本的名字與設定
    if(pic){await Portraits.put(s,new Blob([unb64(pic)],{type:'image/jpeg'}));val.portrait='own'}
    await Prefs.put(s,val);n++}
  if(p.poses)n=Math.max(n,await Poses.putAll(p.poses)); // 虛擬辦公室的人物動作圖（只存本人的私人空間）
  if(p.full)n=Math.max(n,await Full.putAll(p.full)); // 幕僚團隊頁的高清全身圖（同樣只存本人的私人空間）
  return n}
async function exportPersonaPack(){const out={app:'hl-mgmt',type:'personas',ver:VER,at:new Date().toISOString(),personas:{},portraits:{},poses:{},full:{}};
  for(const s of PEOPLE){const d=Prefs.get(s);if(d)out.personas[s]=d;let b=null;try{b=await IDB.get(Portraits.key(s))}catch(e){}if(b)out.portraits[s]=b64(new Uint8Array(await b.arrayBuffer()));try{const q=await Poses.raw(s);if(q)out.poses[s]=q}catch(e){}try{const q=await Full.raw(s);if(q)out.full[s]=q}catch(e){}}
  dl('我的幕僚_人物包.json',JSON.stringify(out),'application/json')}
/* 上傳肖像：裁成正方形 640px、轉 JPG，避免手機大圖 */
async function normalizePortrait(file){
  const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('圖片讀取失敗'));i.src=URL.createObjectURL(file)});
  const s=Math.min(img.naturalWidth,img.naturalHeight),c=document.createElement('canvas');c.width=c.height=640;
  const sx=(img.naturalWidth-s)/2,sy=img.naturalHeight>img.naturalWidth?0:(img.naturalHeight-s)/2;
  c.getContext('2d').drawImage(img,sx,sy,s,s,0,0,640,640);URL.revokeObjectURL(img.src);
  return await new Promise(ok=>c.toBlob(ok,'image/jpeg',.86))}
