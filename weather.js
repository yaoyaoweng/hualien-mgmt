/* ========== 虛擬辦公室的窗外天氣 ==========
   - 顯示花蓮市現在這個小時的天氣，高清全景、各房間室內圖和 3D 版共用；個人設定 _prefs.voWx：空白＝自動、none＝不顯示、或指定某種天氣先看看。
   - 資料：挪威氣象局 MET Norway 的公開預報（CC BY 4.0，免金鑰，畫面要標來源）。是預報模型的數值，不是測站觀測。
   - 只送出花蓮市的固定座標；不送使用者位置、帳號或任何業務資料。進虛擬辦公室才會抓，資料沒過期不重抓。
   - 抓不到資料就不顯示，不放假資料。
   - 遮罩在 office/v2/weather/：白色部分是窗外，雨和雲只畫在那裡，不會下到室內。換室內圖時要一起重做。 */
"use strict";
const WX_URL='https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=23.977&lon=121.604',WX_KEY='hl_wx1',WX_HOUR=36e5;
/* 種類：[代號, 名稱, 圖示] */
const WX_KINDS=[['clear','晴','sun'],['cloud','多雲','part'],['overcast','陰','cloud'],['fog','霧','fog'],['drizzle','小雨','rain'],['rain','下雨','rain'],['heavy','大雨','rain'],['thunder','雷雨','bolt']];
const WX_NAME=Object.fromEntries(WX_KINDS.map(k=>[k[0],k]));
/* 各張圖天空的上緣與天際線（原圖像素），雲只畫在這一段 */
const WX_SKY={pano:[0,58],'my-office':[205,350],athena:[165,345],hannah:[70,300],lucas:[75,310],ryan:[60,385],alex:[110,305],elena:[35,315],meeting:[290,385],lounge:[298,352],reception:[312,372],'hall-of-fame':[318,405]};
const WX_ICON=(()=>{const c='<path d="M7 17h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 10.6 3.3 3.3 0 0 0 7 17z"/>',up=`<g transform="translate(0 -3)">${c}</g>`;
  return{sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',part:'<path d="M9 4v1.4M3.6 9.5H5M5 5.4l1 1M13 5.4l-1 1M6.2 10.6a3 3 0 1 1 5.4-2.4"/><g transform="translate(1.6 2.4)">'+c+'</g>',cloud:c,fog:up+'<path d="M5 17.5h14M7 20.5h10"/>',rain:up+'<path d="M8.5 17 7.5 20M12.5 17l-1 3M16.5 17l-1 3"/>',bolt:up+'<path d="M12.6 15.5 10.5 18.5h3l-2 3"/>'}})();
const wxIcon=(k,s=15)=>`<svg class="wx-ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WX_ICON[WX_NAME[k][2]]}</svg>`;
/* MET Norway 的天氣代號 → 上面的種類 */
function wxKind(s){s=String(s||'').replace(/_.*/,'');if(!s)return'';if(s.includes('thunder'))return'thunder';if(/rain|sleet|snow/.test(s))return s.startsWith('light')?'drizzle':s.startsWith('heavy')?'heavy':'rain';
  return{clearsky:'clear',fair:'clear',partlycloudy:'cloud',cloudy:'overcast',fog:'fog'}[s]||''}
/* 只留需要的：[時間, 氣溫, 種類]，兩天份 */
function wxPack(j){return j.properties.timeseries.slice(0,48).map(e=>{const d=e.data,n=d.next_1_hours||d.next_6_hours||{};return[Date.parse(e.time),d.instant.details.air_temperature,wxKind((n.summary||{}).symbol_code)]}).filter(e=>e[0]>0&&Number.isFinite(e[1])&&e[2])}

const Wx={d:null,busy:false,retry:0,timer:null,sig:null,
  pref(){return(Prefs.get('_prefs')||{}).voWx||''},
  cache(){if(!this.d){try{const d=JSON.parse(localStorage.getItem(WX_KEY));if(d&&Array.isArray(d.L))this.d=d}catch(e){}}return this.d},
  /* 現在這個小時的預報；超過 12 小時沒更新，或沒有這個小時的資料，就當作沒有 */
  live(t=Date.now()){const d=this.cache();if(!d||t-d.at>12*WX_HOUR||d.at>t+WX_HOUR)return null;const e=d.L.filter(e=>e[0]<=t).pop();return e&&t-e[0]<WX_HOUR*1.5?{kind:e[2],temp:Math.round(e[1])}:null},
  /* 畫面要用的天氣；demo＝使用者自己選來看的，不是現在的天氣 */
  now(){const p=this.pref();if(p==='none')return null;if(WX_NAME[p])return{kind:p,demo:true,text:'示範・'+WX_NAME[p][1]};const w=this.live();return w?{...w,text:`花蓮 ${w.temp}° ${WX_NAME[w.kind][1]}`}:null},
  kind(){const w=this.now();return w?w.kind:''},
  async load(){const t=Date.now(),d=this.cache();if(this.busy||t<this.retry||this.pref()||d&&t<d.exp)return;this.busy=true;
    const c=new AbortController(),k=setTimeout(()=>c.abort(),15000);
    try{const r=await fetch(WX_URL,{signal:c.signal,credentials:'omit'});if(!r.ok)throw new Error('HTTP '+r.status);const L=wxPack(await r.json());if(!L.length)throw new Error('沒有可用的資料');
      const x=Date.parse(r.headers.get('expires')||'')||0;this.d={at:t,exp:Math.min(Math.max(x,t+WX_HOUR/2)+Math.random()*3e5,t+3*WX_HOUR),L}; // 照對方要求：Expires 之前不重抓，並錯開時間
      try{localStorage.setItem(WX_KEY,JSON.stringify(this.d))}catch(e){}}
    catch(e){this.retry=t+WX_HOUR/6;console.warn('窗外天氣這次沒有抓到，十分鐘後再試',e)}
    finally{clearTimeout(k);this.busy=false}
    this.refresh()},

  /* ---------- 畫面 ---------- */
  tag(){const w=this.now();return`<span class="tag wx-tag" id="voWx"${w?'':' hidden'}${w&&!w.demo?' title="花蓮市這個小時的預報"':''}>${w?wxIcon(w.kind)+esc(w.text):''}</span>`},
  bar(){const p=this.pref(),w=this.live();return`<div class="vo-seg vo-sel" title="窗外天氣">${wxIcon(this.kind()||'cloud')}<select id="voWxSel" aria-label="窗外天氣" onchange="setPref({voWx:this.value})">${[['','自動'+(w?'・'+WX_NAME[w.kind][1]:'')],['none','不顯示天氣']].map(([k,l])=>`<option value="${k}"${p===k?' selected':''}>${l}</option>`).join('')}<optgroup label="先看看其他天氣">${WX_KINDS.map(([k,l])=>`<option value="${k}"${p===k?' selected':''}>${l}</option>`).join('')}</optgroup></select></div>`},
  credit(){const w=this.now();return`<p class="mute wx-cr" id="voWxCr"${w&&!w.demo?'':' hidden'}>天氣是花蓮市這個小時的預報，資料來源：<a href="https://www.met.no/en" target="_blank" rel="noopener">MET Norway</a>（<a href="https://creativecommons.org/licenses/by/4.0/deed.zh-hant" target="_blank" rel="noopener">CC BY 4.0</a>，經整理）</p>`},
  /* 窗外那一層：同一張圖調成陰天的顏色，再疊雲、霧、雨。at 是房間代號或 pano */
  html(at,src){const k=this.kind(),s=WX_SKY[at];if(!k||k==='clear'||!s)return'';const p=v=>(v/VO_H*100).toFixed(2)+'%',wet=/drizzle|rain|heavy|thunder/.test(k);
    return`<div class="wx${VoScene.motion()?'':' wx-still'}" data-wx="${k}" aria-hidden="true" style="--m:url(${new URL('office/v2/weather/'+at+'.webp',document.baseURI).href})">${k==='cloud'?'':`<img src="${esc(src)}" alt="">`}<div class="wx-sky" style="top:${p(s[0])};height:${p(s[1]-s[0])}"><i></i></div>${k==='cloud'?'':'<b class="wx-haze"></b>'}${wet?'<u></u><u></u>':''}</div>${k==='cloud'?'':`<div class="wx-dim" data-wx="${k}"></div>`}`},
  /* 全景：放在背景圖和人物之間；天氣和時段都沒變就不動 */
  scene(el,src){if(!el||!src)return;const g=[this.kind(),src,VoScene.motion()].join();if(el._wx===g)return;el._wx=g;el.querySelectorAll('.wx,.wx-dim').forEach(e=>e.remove());el.querySelector('.hl-light').insertAdjacentHTML('afterend',this.html('pano',src))},
  room(id){const el=$('.vo-ri');if(!el)return;el.querySelectorAll('.wx,.wx-dim').forEach(e=>e.remove());el.querySelectorAll(':scope>img:not(.fd)')[1].insertAdjacentHTML('afterend',this.html(id,VO_ROOM[id].interior))},
  /* 天氣變了只換需要換的地方，不重畫整頁 */
  refresh(){if(R!=='office')return;const w=this.now(),g=JSON.stringify([w,this.live()]);if(g===this.sig)return;this.sig=g;
    for(const[id,h]of[['voWx',this.tag()],['voWxCr',this.credit()]]){const e=document.getElementById(id);if(e)e.outerHTML=h}
    const s=$('#voWxSel');if(s&&s!==document.activeElement)s.parentNode.outerHTML=this.bar();
    if(Vo3.on())return;if(VO_AT)this.room(VO_AT);else if(VoScene.el)this.scene(VoScene.el,VoScene.src)},
  /* 進虛擬辦公室時呼叫；之後每分鐘看一次要不要換 */
  start(){this.load();if(!this.timer)this.timer=setInterval(()=>{if(R==='office'&&!document.hidden){this.load();this.refresh()}},6e4)},
};
