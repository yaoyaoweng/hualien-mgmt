/* ========== 秘書長辦公室工具（每月稽核、業務請款、出差請款、學習地圖）雲端同步 ==========
   四個工具仍各自把資料存在瀏覽器的 localStorage（和平台同一個網址，所以平台讀得到）。
   這一層把那份資料存到「你自己的帳號」雲端（user_settings，只有本人讀得到）：
   ・開啟平台時：雲端比較新 → 寫回這台裝置；這台裝置有沒上傳的修改 → 上傳
   ・工具裡一有修改（同網址的 storage 事件）→ 2 秒後上傳 */
"use strict";
/* 請款單的銀行帳號不上傳，只留在這台裝置；這裡記帳號放在哪一層 */
const TS_ACCT={'gs-sales-claim-v1':'head','gs-trip-claim-v1':'settings'};
const tsAcct=(k,d)=>TS_ACCT[k]&&d&&d[TS_ACCT[k]]&&d[TS_ACCT[k]].acct||'';
const TOOL_KEYS={'mgmtChecklist.v1':'每月稽核表','gs-sales-claim-v1':'業務請款單','gs-trip-claim-v1':'出差請款單','hualien-learning-map-2027':'學習地圖'};
const TS={inited:false,timers:{},state:{},err:''};
function tsMeta(k){try{return JSON.parse(localStorage.getItem('hl_ts_'+k)||'{}')}catch(e){return{}}}
function tsSetMeta(k,m){localStorage.setItem('hl_ts_'+k,JSON.stringify(m))}
function tsHash(s){let h=5381;for(let i=0;i<s.length;i++)h=((h*33)^s.charCodeAt(i))>>>0;return h.toString(36)+':'+s.length}
function tsOn(){return CLOUD&&ME&&ROLE==='boss'}
async function tsPush(k,backupOf){const raw=localStorage.getItem(k);if(raw==null)return;let data;try{data=JSON.parse(raw)}catch(e){return}if(TS_ACCT[k])data=Acct.strip(data);
  const t=Date.now();TS.state[k]='上傳中';
  try{if(backupOf)await Prefs.put('toolbak:'+k,Acct.strip(backupOf));await Prefs.put('tool:'+k,{t,data});tsSetMeta(k,{t,h:tsHash(raw)});TS.state[k]='ok';TS.err=''}
  catch(e){TS.state[k]='err';TS.err=e.message||'上傳失敗'}
  tsBadge()}
function tsInit(){if(TS.inited||!tsOn())return;TS.inited=true;
  for(const k of Object.keys(TOOL_KEYS)){const c=Prefs.get('tool:'+k);const raw=localStorage.getItem(k);const m=tsMeta(k);
    const localChanged=raw!=null&&tsHash(raw)!==m.h;const cloudNewer=c&&c.t>(m.t||0);const oldAcct=tsAcct(k,c&&c.data);
    if(cloudNewer&&!localChanged){const s=JSON.stringify(tsWithAcct(k,c.data,raw));localStorage.setItem(k,s);tsSetMeta(k,{t:c.t,h:tsHash(s)});TS.state[k]='ok';if(oldAcct)tsPush(k)}
    else if(localChanged||(oldAcct&&raw!=null))tsPush(k,cloudNewer?c:null);  /* 兩邊都改過：以這台為準，雲端舊版另存備份 */
    else TS.state[k]=c?'ok':'empty';
    const b=Prefs.get('toolbak:'+k);if(tsAcct(k,b&&b.data)&&!(cloudNewer&&localChanged))Prefs.put('toolbak:'+k,Acct.strip(b)).catch(e=>console.warn(e))}}
/* 雲端那份沒有帳號：寫回這台裝置時，補上這台原本填的帳號 */
function tsWithAcct(k,data,raw){const f=TS_ACCT[k];if(!f||!data||!data[f]||data[f].acct)return data;let l=null;try{l=JSON.parse(raw)}catch(e){}const a=tsAcct(k,l);return a?{...data,[f]:{...data[f],acct:a}}:data}
window.addEventListener('storage',e=>{if(!tsOn()||!e.key||!(e.key in TOOL_KEYS))return;clearTimeout(TS.timers[e.key]);TS.timers[e.key]=setTimeout(()=>tsPush(e.key),2000)});
window.addEventListener('pagehide',()=>{if(!tsOn())return;for(const k in TS.timers){clearTimeout(TS.timers[k]);tsPush(k)}});
function tsStatus(k){if(!CLOUD)return'本機試用模式：資料只存在這台裝置';const s=TS.state[k];
  return s==='上傳中'?'正在存到雲端…':s==='err'?`<span class="warn-t">雲端儲存失敗：${esc(TS.err)}</span>`:'☁ 已存到你的雲端帳號，換裝置登入也看得到'+(TS_ACCT[k]?'（銀行帳號除外，只留在這台裝置）':'')}
function tsBadge(){const el=document.getElementById('tsBadge');if(el&&el.dataset.k)el.innerHTML=tsStatus(el.dataset.k)}
/* 第一次畫面時先把雲端資料寫回，再讓工具的 iframe 載入 */
const _tsRender=render;render=function(){try{tsInit()}catch(e){console.warn(e)}return _tsRender.apply(this,arguments)};
