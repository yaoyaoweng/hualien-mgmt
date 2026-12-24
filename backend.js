/* 後端連線層：雲端（Supabase，多使用者）／本機（單機試用，v1 相容）
   畫面程式只操作 S 物件並呼叫 save()；這一層負責把 S 拆成資料紀錄、比對差異、上傳雲端。 */
"use strict";
const CFG=window.HL_CONFIG||{};
const SB_KEY=CFG.supabaseKey||CFG.supabaseAnonKey||'';
const KEY_ERR=/^sb_secret_|service_role/.test(SB_KEY+(()=>{try{return atob((SB_KEY.split('.')[1]||'').replace(/-/g,'+').replace(/_/g,'/'))}catch(e){return''}})());
const CLOUD=!!(CFG.supabaseUrl&&SB_KEY)&&!KEY_ERR;
let SB=null, ME=null;          // supabase client、目前使用者 profile
let LOCKS={};                  // 雲端模式的組別鎖定

/* ---------- S ⇄ 資料紀錄 對應表 ---------- */
const get=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
const setp=(o,p,v)=>{const ks=p.split('.');let a=o;ks.slice(0,-1).forEach(k=>{a[k]=a[k]||{};a=a[k]});a[ks[ks.length-1]]=v};
const omit=(o,ks)=>{const r={...o};ks.forEach(k=>delete r[k]);return r};
const MAP=[
  {kind:'ann',path:'announcements'},
  {kind:'task',path:'tasks',grp:x=>x.group||null},
  {kind:'cal',path:'calendar',grp:x=>x.g||null},
  {kind:'edu.course',path:'edu.courses',grp:()=>'edu'},
  {kind:'edu.drawrow',path:'edu.draw.rows',grp:()=>'edu'},
  {kind:'edu.duty',path:'edu.duty.rows',grp:()=>'edu'},
  {kind:'edu.minutes',path:'edu.minutes',grp:()=>'fin'},
  {kind:'biz.lottery',path:'biz.lottery',grp:()=>'biz'},
  {kind:'biz.eip',path:'biz.eipLog',grp:()=>'biz'},
  {kind:'org.recruit',path:'org.recruits',grp:()=>'org'},
  {kind:'fin.entry',path:'fin.entries',grp:()=>'fin'},
  {kind:'info.post',path:'info.posts',grp:()=>'info'},
];
/* 粉專小幫手的連線金鑰放在 center.cfg（組負責人以上可讀），不放 info.cfg（一般成員也可讀）。
   舊資料還在 info.cfg 時先照舊保留（fbLegacy），等最高管理員登入時搬過去。 */
const SINGLE=[
  {kind:'edu.cfg',id:'draw',pick:S=>omit(S.edu.draw,['rows']),put:(S,d)=>Object.assign(S.edu.draw,d),grp:'edu'},
  {kind:'edu.cfg',id:'duty',pick:S=>omit(S.edu.duty,['rows']),put:(S,d)=>Object.assign(S.edu.duty,d),grp:'edu'},
  {kind:'edu.cfg',id:'cal',pick:S=>S.edu.cal||{},put:(S,d)=>{S.edu.cal=Object.assign(S.edu.cal||{},d)},grp:'edu'},
  {kind:'edu.cfg',id:'cert',pick:S=>S.edu.cert||{},put:(S,d)=>{S.edu.cert=Object.assign(S.edu.cert||{},d)},grp:'edu'},
  {kind:'edu.cfg',id:'daily',pick:S=>S.edu.daily||{},put:(S,d)=>{S.edu.daily=Object.assign(S.edu.daily||{},d)},grp:'edu'},
  {kind:'edu.cfg',id:'plan',pick:S=>S.edu.plan,put:(S,d)=>Object.assign(S.edu.plan,d),grp:'edu'},
  {kind:'fin.cfg',id:'main',pick:S=>({opening:S.fin.opening,cats:S.fin.cats,checks:S.fin.checks||{},bdays:S.fin.bdays||[],bdayDates:S.fin.bdayDates||{},bdayDone:S.fin.bdayDone||{}}),put:(S,d)=>Object.assign(S.fin,d),grp:'fin'},
  {kind:'info.cfg',id:'main',pick:S=>({banned:S.info.banned,alts:S.info.alts,cats:S.info.cats,fbUrl:S.info.fbUrl||'',mobile:S.info.mobile||{target:'',months:{}},maudit:S.info.maudit||{},...(S.info.fbLegacy?{fbAuto:S.info.fbAuto}:{}),voice:S.info.voice||'',canva:S.info.canva||[],autoAlex:S.info.autoAlex!==false,shareSrc:S.info.shareSrc||'',shareSeen:S.info.shareSeen||{},videos:(S.info.videos||[]).slice(-60)}),put:(S,d)=>{Object.assign(S.info,d);S.info.fbLegacy=!!(d.fbAuto&&d.fbAuto.key)},grp:'info'},
  {kind:'center.cfg',id:'main',pick:S=>({gsheet:S.settings.gsheet,gcal:S.settings.gcal,...(S.info.fbLegacy?{}:{fbAuto:S.info.fbAuto})}),put:(S,d)=>{if(d.gsheet)S.settings.gsheet=d.gsheet;if(d.gcal)S.settings.gcal=d.gcal;if(d.fbAuto&&(d.fbAuto.key||!S.info.fbLegacy))S.info.fbAuto=d.fbAuto},grp:null},
];
const PII=['phone','note'];
/* 銀行帳號只留在填寫的那台裝置，不上傳雲端：上傳前拿掉，讀回來時再從這台裝置補上 */
const Acct={legacy:new Set(),key:()=>'hl_acct_'+(ME?ME.id:'local'),
  all(){try{return JSON.parse(localStorage.getItem(this.key())||'{}')}catch(e){return{}}},
  put(m){try{localStorage.setItem(this.key(),JSON.stringify(m))}catch(e){toast('銀行帳號沒有存成功：裝置空間不足',4000)}},
  keep(S){const old=this.all(),m={...old};for(const c of(S.org&&S.org.claims)||[]){if(!('acct'in c))continue;if(c.acct)m[c.id]=c.acct;else delete m[c.id]}if(JSON.stringify(m)!==JSON.stringify(old))this.put(m)},
  /* 以前存在雲端的帳號：先留一份在這台裝置，再由主管的裝置把雲端那份清掉（Cloud.pull） */
  fill(claims){const m=this.all();let n=0;this.legacy.clear();for(const c of claims){if(c.acct){this.legacy.add('claim|'+c.id);if(!m[c.id]){m[c.id]=c.acct;n++}}if(m[c.id])c.acct=m[c.id]}if(n)this.put(m)},
  strip:d=>JSON.parse(JSON.stringify(d),(k,v)=>k==='acct'?undefined:v)};
function toRecords(S){
  const m=new Map();const add=(kind,id,g,data)=>m.set(kind+'|'+id,{kind,id:String(id),owner_group:g??null,data});
  for(const d of MAP){const arr=get(S,d.path)||[];for(const x of arr){if(!x.id)x.id=uid();add(d.kind,x.id,d.grp?d.grp(x):null,x)}}
  for(const d of SINGLE)add(d.kind,d.id,d.grp,d.pick(S));
  for(const [mo,v] of Object.entries(S.biz.months||{}))add('biz.honor',mo,'biz',v);
  for(const p of S.roster||[]){if(!p.id)p.id=uid();add('person',p.id,null,omit(p,PII));if(PII.some(k=>p[k])||p._pii)add('person_pii',p.id,null,{phone:p.phone||'',note:p.note||''})}
  for(const e of S.event.events||[]){if(!e.id)e.id=uid();add('event',e.id,e.g||null,omit(e,['regs','claims']));
    for(const r of e.regs||[]){if(!r.id)r.id=uid();add('reg',r.id,e.g||null,{...r,event_id:e.id})}
    for(const c of e.claims||[]){if(!c.id)c.id=uid();add('claim',c.id,e.g||null,{...omit(c,['acct']),event_id:e.id})}}
  for(const c of (S.org&&S.org.claims)||[]){if(!c.id)c.id=uid();add('claim',c.id,'org',{...omit(c,['acct']),event_id:''})}
  return m}
function fromRecords(rows){
  const S=blank();S.ver=2;const by={};for(const r of rows)(by[r.kind]=by[r.kind]||[]).push(r);
  const sortT=a=>a.sort((x,y)=>(x.created_at||'').localeCompare(y.created_at||''));
  for(const d of MAP)setp(S,d.path,sortT(by[d.kind]||[]).map(r=>({...r.data,id:r.id})));
  for(const d of SINGLE){const r=(by[d.kind]||[]).find(r=>r.id===d.id);if(r)d.put(S,r.data)}
  for(const r of by['biz.honor']||[])S.biz.months[r.id]=r.data;
  const pii=Object.fromEntries((by['person_pii']||[]).map(r=>[r.id,r.data]));
  S.roster=sortT(by['person']||[]).map(r=>({...r.data,id:r.id,...(pii[r.id]?{...pii[r.id],_pii:1}:{})}));
  const regs={},claims={};
  for(const r of sortT(by['reg']||[])){const x={...r.data,id:r.id,_by:r.created_by};(regs[x.event_id]=regs[x.event_id]||[]).push(x);delete x.event_id}
  S.org.claims=[];
  for(const r of sortT(by['claim']||[])){const x={...r.data,id:r.id};if(!x.event_id){delete x.event_id;S.org.claims.push(x);continue}(claims[x.event_id]=claims[x.event_id]||[]).push(x);delete x.event_id}
  Acct.fill(S.org.claims);
  S.event.events=sortT(by['event']||[]).map(r=>({...r.data,id:r.id,regs:regs[r.id]||[],claims:claims[r.id]||[]}));
  return migrate(S)}

/* 我能不能修改這筆資料（和資料庫的 can_write 同一套規則；真正的限制在資料庫）。
   看別組頁面時，程式可能替缺少的設定補上預設值；這種改動不能送出，否則會連同自己組的修改整批被資料庫拒絕。 */
let ACL=null;
function mayWrite(kind,g){if(!ACL||!ME||ME.role==='admin')return true;const a=ACL[kind];if(!a)return false;if(a.member_own)return true;
  if(ME.role!=='leader')return false;const mg=ME.group_key;return a.write_mode==='groups'?a.write_groups.includes(mg):a.write_mode==='own_group'?mg===g&&a.write_groups.includes(mg):false}

/* ---------- 雲端同步 ---------- */
const Sync={snap:new Map(),timer:null,busy:false,dirty:false,
  sig:r=>{const d={...r.data};delete d._by;delete d._pii;return JSON.stringify([r.owner_group,d])},
  reset(S){this.snap=new Map([...toRecords(S)].map(([k,r])=>[k,this.sig(r)]))},
  schedule(){this.dirty=true;clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),500);setSyncBadge('pending')},
  async flush(){
    if(!CLOUD||!SB||this.busy)return;if(!navigator.onLine){setSyncBadge('offline');return}
    this.busy=true;this.dirty=false;
    const cur=toRecords(S);const ups=[],dels={};
    for(const[k,r]of cur){const sg=this.sig(r);if(this.snap.get(k)!==sg&&mayWrite(r.kind,r.owner_group)){const d={...r.data};delete d._by;delete d._pii;ups.push({kind:r.kind,id:r.id,owner_group:r.owner_group,data:d})}}
    for(const k of this.snap.keys()){if(!cur.has(k)){const[kind,id]=[k.slice(0,k.indexOf('|')),k.slice(k.indexOf('|')+1)];(dels[kind]=dels[kind]||[]).push(id)}}
    try{
      for(let i=0;i<ups.length;i+=200){const{error}=await SB.from('records').upsert(ups.slice(i,i+200),{onConflict:'kind,id'});if(error)throw error}
      for(const[kind,ids]of Object.entries(dels)){for(let i=0;i<ids.length;i+=200){const{error}=await SB.from('records').delete().eq('kind',kind).in('id',ids.slice(i,i+200));if(error)throw error}}
      this.reset(S);cacheLocal();setSyncBadge('ok');
    }catch(e){
      console.error(e);toast(/row-level security|permission/i.test(e.message||'')?'沒有權限修改這筆資料，已還原為雲端資料':'同步失敗：'+(e.message||'連線問題')+'，已還原為雲端資料',3800);
      await Cloud.pull();render();
    }finally{this.busy=false;if(this.dirty)this.schedule()}
  }};
function cacheLocal(){if(!ME)return;try{localStorage.setItem('hl_cloud_cache_'+ME.id,JSON.stringify(S))}catch(e){}}
function setSyncBadge(st){const b=document.getElementById('syncBadge');if(!b)return;b.dataset.st=st;b.textContent={ok:'已同步',pending:'同步中…',offline:'離線・稍後同步',err:'同步失敗'}[st]||''}

/* ---------- 雲端 API ---------- */
const Cloud={
  init(){SB=supabase.createClient(CFG.supabaseUrl,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    window.addEventListener('online',()=>Sync.flush());
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&ME&&!Sync.dirty)Cloud.pull().then(render)});},
  async session(){const{data}=await SB.auth.getSession();return data.session},
  async signIn(email,pw){const{error}=await SB.auth.signInWithPassword({email,password:pw});if(error)throw error},
  async signOut(){try{await Sync.flush()}catch(e){}await SB.auth.signOut();ME=null;sessionStorage.clear();location.hash='';location.reload()},
  async resetPw(email){const{error}=await SB.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(error)throw error},
  async setPw(pw){const{error}=await SB.auth.updateUser({password:pw});if(error)throw error},
  async loadMe(){const s=await this.session();if(!s)return null;const{data,error}=await SB.from('profiles').select('*').eq('id',s.user.id).maybeSingle();if(error)throw error;ME=data;return data},
  async hasAdmin(){const{data,error}=await SB.rpc('has_admin');if(error)throw error;return data},
  async claimAdmin(){const{data,error}=await SB.rpc('claim_first_admin');if(error)throw error;return data},
  async pull(){
    const rows=[];for(let from=0;;from+=1000){const{data,error}=await SB.from('records').select('kind,id,owner_group,data,created_by,created_at').order('kind').order('id').range(from,from+999);if(error)throw error;rows.push(...data);if(data.length<1000)break}
    S=fromRecords(rows);Sync.reset(S);if(ME&&ME.role==='admin'&&Acct.legacy.size){for(const k of Acct.legacy)Sync.snap.set(k,'');Sync.schedule()}
    if(S.info.fbLegacy&&ME&&ME.role==='admin'&&!this.moved){this.moved=true;S.info.fbLegacy=false;Sync.schedule()}
    const{data:gs}=await SB.from('group_state').select('*');LOCKS=Object.fromEntries((gs||[]).map(g=>[g.group_key,g.locked]));S.team.locked=LOCKS;
    cacheLocal();setSyncBadge('ok');return S},
  /* 資料庫的權限規則是否已更新成「各組負責人互相看得到」 */
  async openRead(){const{data,error}=await SB.from('kind_acl').select('*');if(error)throw error;if(data.length)ACL=Object.fromEntries(data.map(r=>[r.kind,r]));return['fin.entry','org.recruit','task'].every(k=>ACL&&ACL[k]&&ACL[k].read_mode==='leaders')},
  async profiles(){const{data,error}=await SB.from('profiles').select('*').order('created_at');if(error)throw error;return data},
  async updateProfile(id,patch){const{error}=await SB.from('profiles').update(patch).eq('id',id);if(error)throw error},
  async setLock(g,v){const{error}=await SB.from('group_state').update({locked:v}).eq('group_key',g);if(error)throw error;LOCKS[g]=v;S.team.locked=LOCKS},
  async audit(limit=300){const{data,error}=await SB.from('audit_log').select('*').order('at',{ascending:false}).limit(limit);if(error)throw error;return data},
  async getSettings(){const{data,error}=await SB.from('user_settings').select('slot,data');if(error)throw error;return Object.fromEntries((data||[]).map(r=>[r.slot,r.data]))},
  async putSetting(slot,data){const{error}=await SB.from('user_settings').upsert({user_id:ME.id,slot,data},{onConflict:'user_id,slot'});if(error)throw error},
  async upload(bucket,path,blob){const{error}=await SB.storage.from(bucket).upload(path,blob,{upsert:true,contentType:blob.type||'application/octet-stream'});if(error)throw error;return path},
  async download(bucket,path){const{data,error}=await SB.storage.from(bucket).download(path);if(error)throw error;return data},
  async list(bucket,prefix=''){const{data,error}=await SB.storage.from(bucket).list(prefix,{limit:500,sortBy:{column:'name',order:'asc'}});if(error)throw error;return(data||[]).filter(f=>f.id)},
  async remove(bucket,paths){const{error}=await SB.storage.from(bucket).remove(paths);if(error)throw error},
};

/* ---------- 對外：save() 與身分 ---------- */
function save(){
  if(CLOUD){Acct.keep(S);Sync.schedule();cacheLocal();return}
  try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('儲存失敗：裝置空間不足，請匯出備份')}
}
function roleFromProfile(p){if(!p||!p.active)return'none';if(p.role==='admin')return'boss';if(p.role==='leader'&&p.group_key)return p.group_key;return'member'}

/* ---------- 個人設定（AI 助理、主題）：雲端存 user_settings；本機存 localStorage／IndexedDB ---------- */
const Prefs={data:{},
  async load(){if(CLOUD&&ME){try{this.data=await Cloud.getSettings()}catch(e){this.data={}}}else{try{this.data=JSON.parse(localStorage.getItem('hl_user_settings')||'{}')}catch(e){this.data={}}}return this.data},
  get(slot){return this.data[slot]||null},
  async put(slot,val){this.data[slot]=val;if(CLOUD&&ME)await Cloud.putSetting(slot,val);else localStorage.setItem('hl_user_settings',JSON.stringify(this.data))}};
/* 肖像檔：雲端存 portraits/使用者ID/槽位.jpg（只有本人能讀），本機存 IndexedDB；畫面用 objectURL 快取 */
const Portraits={urls:{},
  key:slot=>'portrait_'+(ME?ME.id:'local')+'_'+slot,
  async put(slot,blob){await IDB.set(this.key(slot),blob);if(CLOUD&&ME)await Cloud.upload('portraits',`${ME.id}/${slot}.jpg`,blob);this.setUrl(slot,blob)},
  async clear(slot){await IDB.del(this.key(slot));if(CLOUD&&ME){try{await Cloud.remove('portraits',[`${ME.id}/${slot}.jpg`])}catch(e){}}if(this.urls[slot])URL.revokeObjectURL(this.urls[slot]);delete this.urls[slot]},
  setUrl(slot,blob){if(this.urls[slot])URL.revokeObjectURL(this.urls[slot]);this.urls[slot]=URL.createObjectURL(blob)},
  async loadAll(slots){for(const s of slots){const p=Prefs.get(s);if(!p||!p.portrait){continue}
    let b=null;try{b=await IDB.get(this.key(s))}catch(e){}
    if(!b&&CLOUD&&ME&&p.portrait==='own'){try{b=await Cloud.download('portraits',`${ME.id}/${s}.jpg`);await IDB.set(this.key(s),b)}catch(e){}}
    if(!b&&CLOUD&&ME&&p.portrait&&p.portrait.startsWith('library:')){try{b=await Cloud.download('library',p.portrait.slice(8));await IDB.set(this.key(s),b)}catch(e){}}
    if(b)this.setUrl(s,b)}}};
