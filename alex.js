/* ========== FB 粉專發文：排程、Alex 寫稿、圖文、Athena 初審、主管複審 ==========
   流程：規劃 →（Alex 寫稿）草稿 →（送 Athena 初審）🟢已審核／🟡待主管審／🔴退回草稿 → 已發文
   法規依據（Athena 規則表）：保險業招攬廣告自律規範、保險經紀人管理規則第38條及第49條、
   金融服務業從事廣告業務招攬及營業促銷活動辦法第5條、保險法第167條之1（境外保單）、個資法、著作權法。
   規則只是初步篩檢，不等於法遵核可。 */
"use strict";
const POST_KINDS=['小知識','專業','節日','活動','轉發'];
const POST_ST=['規劃','草稿','待主管審','已審核','已發文','取消'];
const PRO_TOPICS=['保險','稅務','傳承','法律'];
const KIND_LABEL={小知識:'保險小知識',專業:'專業觀點',節日:'節日祝福',活動:'活動紀錄',轉發:'轉發公勝愛分享'};
const KIND_COLOR={小知識:'#3C7A6B',專業:'#1F3A5F',節日:'#B5524B',活動:'#A0743A',轉發:'#6B5B8C'};
const TAX_NOTE='※本文依現行法令整理，實際適用請依個案狀況洽詢專業會計師或律師。';
function pKind(p){return POST_KINDS.includes(p.kind)?p.kind:(p.cat==='專業'?'專業':'小知識')}

/* ---------- 節日 ---------- */
function lunarParts(ds){try{const f=new Intl.DateTimeFormat('zh-TW-u-ca-chinese',{month:'numeric',day:'numeric',timeZone:'Asia/Taipei'});const o={};f.formatToParts(new Date(ds+'T12:00:00+08:00')).forEach(x=>o[x.type]=x.value);return{m:+o.month,d:+o.day}}catch(e){return null}}
function festivals(y){const F={};const add=(d,n)=>{if(d&&d.startsWith(String(y))&&!F[d])F[d]=n};
  [['01-01','元旦'],['02-14','情人節'],['03-08','婦女節'],['04-04','兒童節'],['05-01','勞動節'],['08-08','父親節'],['09-28','教師節'],['10-10','國慶日'],['12-25','聖誕節'],['12-22','冬至']].forEach(([md,n])=>add(y+'-'+md,n));
  const may=new Date(y,4,1);const sun=1+((7-may.getDay())%7);add(iso(new Date(y,4,sun+7)),'母親節');
  const H=typeof calHolidays==='function'?calHolidays():{};const find=re=>Object.keys(H).filter(d=>d.startsWith(String(y))&&re.test(H[d])).sort()[0];
  let cny=find(/初一/);
  const L={};for(let d=new Date(y,0,1);d.getFullYear()===y;d.setDate(d.getDate()+1)){const ds=iso(d);const l=lunarParts(ds);if(l)L[ds]=l}
  const byL=(m,d)=>Object.keys(L).find(ds=>L[ds].m===m&&L[ds].d===d);
  if(!cny)cny=byL(1,1);
  if(cny){add(addDays(cny,-1),'除夕');F[cny]='春節';add(addDays(cny,14),'元宵節')}
  add(find(/端午/)||byL(5,5),'端午節');add(find(/中秋/)||byL(8,15),'中秋節');add(byL(7,7),'七夕');add(byL(9,9),'重陽節');
  const qm=find(/清明/);if(qm)add(qm,'清明節');
  return F}

/* ---------- 排程：一三五＋每週一則專業文＋節日 ---------- */
function weekNo(ds){const d=new Date(ds+'T00:00:00');const j=new Date(d.getFullYear(),0,1);return Math.floor(((d-j)/864e5+((j.getDay()+6)%7))/7)}
function genPosts(m){const[y,mo]=m.split('-').map(Number);const F=festivals(y);let n=0;const has=(ds,k)=>S.info.posts.some(p=>p.date===ds&&(!k||pKind(p)===k));
  const slots=[];for(let d=new Date(y,mo-1,1);d.getMonth()===mo-1;d.setDate(d.getDate()+1))if([1,3,5].includes(d.getDay()))slots.push(iso(d));
  const weeks={};slots.forEach(s=>(weeks[weekNo(s)]=weeks[weekNo(s)]||[]).push(s));
  Object.entries(weeks).forEach(([w,ss])=>{const free=ss.filter(s=>!F[s]);const pro=free.find(s=>new Date(s+'T00:00:00').getDay()===3)||free[0];
    ss.forEach(s=>{if(has(s))return;const fest=F[s];
      if(fest)S.info.posts.push({id:uid(),date:s,kind:'節日',topic:fest+'祝福',fest,status:'規劃',text:'',link:''});
      else if(s===pro)S.info.posts.push({id:uid(),date:s,kind:'專業',pro:PRO_TOPICS[+w%PRO_TOPICS.length],topic:'',status:'規劃',text:'',link:''});
      else S.info.posts.push({id:uid(),date:s,kind:'小知識',topic:'',status:'規劃',text:'',link:''});n++})});
  Object.entries(F).forEach(([ds,name])=>{if(ds.startsWith(m)&&!has(ds)){S.info.posts.push({id:uid(),date:ds,kind:'節日',topic:name+'祝福',fest:name,status:'規劃',text:'',link:''});n++}});
  log('產生 '+m+' 發文排程 '+n+' 則');save();render();toast(n?'新增 '+n+' 則（含節日）':'本月排程已存在')}

/* ---------- Athena 規則表 ---------- */
const ATH_RULES=[
 {lv:'red',re:/保證(獲利|收益|報酬|配息|本金|領回|賺)|穩賺|包賺|一定賺|零風險|無風險|保本保息|穩穩領/,why:'不得表示保證獲利或保證本金安全',law:'自律規範第4條、廣告招攬辦法第5條第9款',fix:'改成說明保障的功能，不談獲利'},
 {lv:'red',re:/(比|優於|勝過|贏過|輸給)(銀行)?定存|打敗通膨|比存銀行|存銀行不如/,why:'不得與銀行存款或其他金融商品比較',law:'自律規範第4條第2款、第5-2條',fix:'刪掉比較，只說明保險本身的用途'},
 {lv:'red',re:/政府(保證|掛保證|背書)|金管會(保證|掛保證|認證|推薦)|國家保證/,why:'不得使人誤以為政府保證商品',law:'自律規範第4條第8款、廣告招攬辦法第5條第7款',fix:'刪除這段說法'},
 {lv:'red',re:/(香港|新加坡|百慕達|澳門|美國|境外|海外)(保單|保險商品|儲蓄險)/,why:'國內不得招攬境外保單，最重可處 3 年以下有期徒刑',law:'保險法第167條之1',fix:'不要提境外保單；若是提醒民眾風險，請送主管確認寫法'},
 {lv:'red',re:/(解約|退保|轉保)(換|改買|再買|才划算)|舊保單(不划算|該換|解掉|沒用)|趕快解約|解掉(舊|原本)/,why:'不得慫恿保戶解約、退保或轉保',law:'保險經紀人管理規則第49條第6款、第27款',fix:'改成「建議定期檢視保障」這類中性說法'},
 {lv:'red',re:/規避(遺產|贈與)?稅|避稅|逃稅|(不用|免|不必)(繳|課)?(遺產稅|贈與稅)|一定不課稅|保證免稅|稅務漏洞/,why:'不得把保險說成避稅工具；國稅局會依實質課稅原則課稅',law:'財政部實質課稅原則、廣告招攬辦法第5條第2款',fix:'改成「依法規劃、預留稅源」等中性說法，並加免責說明'},
 {lv:'red',re:/攻擊同業|(某|別)(家|間)公司(很爛|很差|不理賠|都騙人)/,why:'不得攻訐同業',law:'自律規範第4條第8款',fix:'刪除比較同業的內容'},
 {lv:'yellow',re:/最高|第一名|No\.?\s?1|最便宜|最划算|全台最|唯一|史上最/,why:'「最」「第一」「唯一」需要有客觀依據，否則算誇大',law:'自律規範第4條第2款、廣告招攬辦法第5條第6款',fix:'若是得獎請寫出獎項名稱和年度；不然改成較保守的說法'},
 {lv:'yellow',re:/節稅|稅負|免稅額|最低稅負/,why:'稅務相關說法容易被認為誇大，需確認正確並加免責說明',law:'廣告招攬辦法第5條第2款',fix:'確認數字是最新年度，並加上免責說明'},
 {lv:'yellow',re:/預定利率|宣告利率|IRR|年化報酬|報酬率|分紅率|配息率|\d+(\.\d+)?\s*[%％]/,why:'提到利率、報酬或百分比，必須衡平揭露風險，屬特定商品者要公司核可',law:'自律規範第4條第5款、第7款、保險經紀人管理規則第38條',fix:'拿掉數字，或請主管確認並附風險說明'},
 {lv:'yellow',re:/(人壽|產險|產物|保險公司)[^，。\s]{0,10}(保單|商品|專案|方案)|限時專案|新商品|即將上市/,why:'提到特定商品就屬招攬廣告，要經公勝公司核可，且不得預先宣傳未核准商品',law:'保險經紀人管理規則第38條、第49條第21款、自律規範第4-1條',fix:'改成一般觀念分享，不寫商品名稱'},
 {lv:'yellow',re:/投資型|變額|類全委|全權委託|月配息|撥回/,why:'投資型保險須揭示投資風險警語，不可只強調報酬',law:'自律規範第5條、第5-2條',fix:'加上投資風險警語，或改成一般觀念'},
 {lv:'yellow',re:/停售|最後機會|即將漲價|錯過不再|倒數|搶購/,why:'製造急迫感的促銷說法容易被認為不當招攬',law:'廣告招攬辦法第5條第2款',fix:'刪掉催促購買的字眼'},
 {lv:'yellow',re:/抽獎|贈品|免費送|好禮|送你/,why:'抽獎或贈品活動要符合公司促銷規範與 FB 活動規則',law:'廣告招攬辦法、公司內規',fix:'請主管確認活動辦法'},
 {lv:'info',re:/醫療險|實支實付|住院|手術|癌症險|重大傷病|長照險|失能/,why:'醫療相關內容不要暗示一定理賠；如果涉及商品要加理賠警語',law:'自律規範第4-2條',fix:'說明「依保單條款約定」'},
 {lv:'info',re:/(高齡|躉繳|短期|鉅額|舉債|密集|帶病|重病)投保/,why:'這些是國稅局實質課稅的常見態樣，不要寫成可以規避稅',law:'財政部實質課稅八大態樣',fix:'寫成提醒風險'}];
const TAX_RE=/遺產稅|贈與稅|所得稅|最低稅負|繼承|遺囑|信託|特留分|實質課稅|節稅|稅負|民法/;
function athenaRules(p){const t=p.text||'';const out=[];
  ATH_RULES.forEach(r=>{const m=t.match(r.re);if(m)out.push({level:r.lv,quote:m[0],why:r.why+'（'+r.law+'）',fix:r.fix,src:'rule'})});
  S.info.banned.filter(w=>w&&t.includes(w)&&!out.some(o=>o.quote.includes(w))).forEach(w=>out.push({level:'red',quote:w,why:'禁用詞表',fix:S.info.alts[w]?'改成「'+S.info.alts[w]+'」':'刪除或改寫',src:'rule'}));
  if((TAX_RE.test(t)||(pKind(p)==='專業'&&p.pro!=='保險'))&&!/個案|專業(人士|會計師|律師)|現行法令/.test(t))out.push({level:'yellow',quote:'（缺免責說明）',why:'稅務、法律、傳承內容要加免責說明',fix:'按「加上免責說明」',src:'rule',addNote:1});
  if((p.imgs||[]).some(x=>x.src==='photo')&&!p.consent)out.push({level:'yellow',quote:'（照片）',why:'照片裡如果有可辨識的客戶或同仁，要先取得本人同意（個資法）',fix:'確認同意後在編輯貼文勾選「已取得同意」',src:'rule'});
  if(pKind(p)==='轉發'&&!/^https:\/\//.test(p.shareUrl||''))out.push({level:'yellow',quote:'（缺連結）',why:'轉發貼文要貼上公勝愛分享的貼文連結',fix:'在編輯貼文填入連結',src:'rule'});
  return out}
const LV_RANK={info:0,green:0,yellow:1,red:2};
function lvTag(l){return l==='red'?'<span class="tag bad">🔴 違規</span>':l==='yellow'?'<span class="tag w">🟡 需主管確認</span>':l==='green'?'<span class="tag ok">🟢 通過</span>':'<span class="tag">提醒</span>'}

/* ---------- AI 提示詞 ---------- */
const ALEX_SYS=`你是 Alex，公勝保險經紀人公司「花蓮業務中心」的粉專小編，負責寫 Facebook 粉絲專頁貼文的草稿。讀者是花蓮在地的一般民眾、客戶和同仁的親友。

【寫法：要像真人小編，不要有 AI 感】
- 用台灣口語、繁體中文、全形標點，像在地保險顧問團隊在跟熟客聊天。可以用「我們」自稱。
- 開頭直接丟一個具體的生活情境、一句對話或一個問題，例如花蓮常見的颱風、地震、騎機車通勤、走蘇花、陪長輩看病、小孩開學。不要每篇都用同一種開頭。
- 禁用這些 AI 常見套話：「在這個快節奏的時代」「你是否曾經」「讓我們一起」「不僅……更……」「總之」「綜上所述」「值得一提的是」「無論是……還是……」「守護你的每一天」「為你的人生保駕護航」「一起來看看吧」。
- 不要用破折號（——），不要每段都放 emoji（整篇最多 2 個），不要用「首先、其次、最後」。
- 【最重要】文章要短，只畫重點，主要內容放在圖卡上。讀者滑手機只會看圖卡和前兩行，所以文字是圖卡的補充：一句生活情境開頭，接 2～3 個重點（可以用短短的條列或一句一行），再一句收尾。不要長篇解釋。
- 段落短，每段 1～2 句，段落之間空一行。句子長短要有變化。
- 可以有一點幽默或溫度，但不要浮誇，不要用驚嘆號連發。
- 結尾自然收，可以邀請大家留言、分享經驗，或「有問題歡迎私訊我們」，但不要推銷、不要催促購買。
- hashtag 最多 3 個，放最後一行，例如 #公勝花蓮 #保險小知識。
- 字數（含 hashtag 以外的全部文字）：保險小知識 60～120 字；專業文 100～180 字；節日祝福 40～80 字；活動紀錄 80～150 字；轉發 40～80 字。寧可短，不要超過。

【法規：一定要遵守，寫完自己檢查一次】
- 不提任何特定保險公司的商品名稱、費率、預定利率、報酬率、分紅率，不做商品推銷（那需要公司核可）。
- 不說保證獲利、保本、穩賺、零風險，不跟銀行定存或其他投資比較，不說「打敗通膨」。
- 不用「最」「第一」「唯一」等誇大字眼，不攻擊同業。
- 不暗示政府或金管會保證任何商品，不提境外保單（香港、新加坡等）。
- 不鼓勵解約、退保、轉保；可以說「定期檢視保障」。
- 稅務、傳承、法律內容：只講一般觀念和現行法令，不說保險可以避稅或一定不課稅；提到實質課稅時要寫成提醒。數字不確定就不要寫數字。這類貼文最後一定要加上：「${TAX_NOTE}」
- 醫療相關：理賠要說「依保單條款約定」，不暗示一定賠。
- 照片裡的人不要寫出全名，客戶不要寫出可辨識的個資。

【輸出】只輸出一個 JSON 物件，不要有其他文字：
{"topic":"這篇的主題（12 字內）","text":"完整貼文內容（含 hashtag）","card":{"title":"圖卡大標（14 字內，口語）","icon":"圖卡插圖，從這些挑一個最貼切的：颱風、地震、意外、車、機車、醫療、健康、家庭、小孩、長輩、長照、退休、旅遊、稅務、存錢、法律、傳承、房子、保障、雨傘、文件、學習、工作、禮物、慶祝、花、太陽、月亮、蛋糕、愛心、活動、公告、成長","points":["圖卡重點，3～5 條，每條 22 字內，要寫出完整的重點內容，只看圖卡也看得懂；節日祝福可以只給 1～2 條祝福語"]},"sources":["有用到的新聞或資料網址，沒有就空陣列"],"note":"給審稿的人一句話：哪裡你不太確定、需要確認"}`;

const ATH_SYS=`你是 Athena，公勝保險經紀人公司花蓮業務中心的秘書長，負責 Facebook 粉專貼文發出前的法規初審。依台灣以下規範檢查貼文：保險業招攬廣告自律規範、保險經紀人管理規則（第38條宣傳廣告須經公司核可、第49條禁止行為）、金融服務業從事廣告業務招攬及營業促銷活動辦法（第5條）、保險法第167條之1（境外保單）、財政部實質課稅原則、個人資料保護法、著作權法。

判斷標準：
- red（違規，不能發）：保證獲利／保本、與存款比較、暗示政府保證、境外保單、勸人解約轉保、說保險可以避稅、攻擊同業、明顯不實。
- yellow（不確定，送單位主管審）：提到特定商品、費率、報酬或百分比、投資型商品、稅務法律數字不確定、誇大字眼、促銷抽獎、可能有個資或著作權疑慮、時事內容可能不正確、缺少必要的免責說明。
- green：一般知識、節日祝福、活動紀錄，沒有上述問題。
另外，如果有句子讀起來很像 AI 寫的套話，用 info 等級列出並給更自然的改法（info 不影響判定）。
不要吹毛求疵：一般保險觀念的介紹本身沒有問題。quote 請引用貼文裡的原句片段。用繁體中文。`;
const ATH_FMT={type:'object',properties:{level:{type:'string',enum:['green','yellow','red']},summary:{type:'string'},issues:{type:'array',items:{type:'object',properties:{level:{type:'string',enum:['red','yellow','info']},quote:{type:'string'},why:{type:'string'},fix:{type:'string'}},required:['level','quote','why','fix'],additionalProperties:false}}},required:['level','summary','issues'],additionalProperties:false};

function parseJ(t){const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)throw new Error('AI 回覆格式不對，請再試一次');return JSON.parse(t.slice(a,b+1))}
function postWd(ds){return'日一二三四五六'[new Date(ds+'T00:00:00').getDay()]}

/* ---------- Alex 寫稿 ---------- */
const AL={busy:{}};
async function alexDraft(id,news){const p=S.info.posts.find(x=>x.id===id);if(!p)return;if(!aiOn()){toast('要先由單位主管完成粉專小幫手第二步（AI 金鑰）');return}
  if(AL.busy[id])return;AL.busy[id]=1;render();toast('Alex 正在寫…大約 20～60 秒',60000);
  try{const k=pKind(p);const photos=(p.imgs||[]).filter(x=>x.src==='photo'&&x.id).map(x=>x.id);
    const recent=S.info.posts.filter(x=>x.id!==id&&x.topic&&x.date>=addDays(p.date,-60)&&x.date<=addDays(p.date,30)).map(x=>x.topic).slice(-20);
    const voice=(S.info.voice||'').trim();const liked=S.info.posts.filter(x=>x.status==='已發文'&&x.text).slice(-4).map(x=>x.text);
    const u=[`發文日：${p.date}（${postWd(p.date)}）`,`貼文類型：${KIND_LABEL[k]}${k==='專業'?`（領域：${p.pro||'保險'}）`:''}`,
      p.fest?`節日：${p.fest}`:'',p.topic&&!/祝福$/.test(p.topic)?`指定主題：${p.topic}`:`主題：${k==='節日'?'節日祝福，可以順帶一句跟保障或家人有關的溫暖提醒，但不要推銷':'請你挑一個適合這個日子、最近沒寫過的實用題目'}`,
      p.brief?`給 Alex 的資料／重點：\n${p.brief}`:'',
      k==='轉發'?`這是轉發公司總粉專「公勝愛分享」的貼文${p.shareUrl?'（'+p.shareUrl+'）':''}，請寫一段簡短的轉發引言，內容依上面的資料。`:'',
      photos.length?`附上 ${photos.length} 張活動照片，請看照片內容自然地寫進去（不要寫出照片中人物的全名）。`:'',
      recent.length?`前後兩個月已經排的主題（避免重複）：${recent.join('、')}`:'',
      news?'請先用網路搜尋近兩週台灣的新聞（保險、健康、天災、交通、政策、節令等），挑一則跟主題能自然連結的時事帶進文章，並在 sources 放網址。如果找不到合適的就不要硬套。':'',
      voice?`我們粉專喜歡的文風範例（模仿語氣，不要抄內容）：\n${voice.slice(0,3000)}`:liked.length?`我們粉專過去的貼文（模仿語氣，不要抄內容）：\n${liked.join('\n---\n').slice(0,3000)}`:'',
      p.review&&p.review.issues&&p.review.issues.length&&p.text?`上一版被審稿退回的問題，這次要修正：\n${p.review.issues.filter(i=>i.level!=='info').map(i=>'・'+i.quote+'：'+i.why).join('\n')}`:''].filter(Boolean).join('\n\n');
    const j=await fbCall('claude',{system:ALEX_SYS,messages:[{role:'user',content:u}],max_tokens:4000,web:!!news,driveImgs:photos});
    const o=parseJ(j.text);if(!o.text)throw new Error('Alex 沒有寫出內容，請再試一次');
    p.text=String(o.text).trim();if(o.topic&&(!p.topic||/祝福$/.test(p.topic)&&k!=='節日'))p.topic=String(o.topic);if(!p.topic&&o.topic)p.topic=String(o.topic);
    p.card=o.card&&o.card.title?{title:String(o.card.title),icon:String(o.card.icon||''),points:(o.card.points||[]).map(String).slice(0,5)}:p.card;
    p.sources=(o.sources||[]).filter(u=>/^https:\/\//.test(u)).slice(0,5);p.alexNote=String(o.note||'');
    if(['規劃','待主管審','已審核'].includes(p.status))p.status='草稿';p.review=null;p.by='Alex';p.at=new Date().toISOString();
    log('Alex 寫稿 '+p.date);save();
    if(p.card&&k!=='轉發'&&!(p.imgs||[]).some(x=>x.src==='photo')){try{await cardMake(p,true)}catch(e){toast('圖卡沒做成：'+e.message,4000)}}
    toast('Alex 寫好了，記得看一下再送 Athena 審',3500);postView(id)}
  catch(e){toast('Alex 寫稿失敗：'+e.message,6000)}finally{delete AL.busy[id];render()}}

/* ---------- Athena 初審 ---------- */
async function athenaCheck(id){const p=S.info.posts.find(x=>x.id===id);if(!p||!p.text){toast('還沒有內容');return}
  if(AL.busy[id])return;AL.busy[id]=1;render();
  let issues=athenaRules(p);let level=issues.some(i=>i.level==='red')?'red':issues.some(i=>i.level==='yellow')?'yellow':'green';let summary='',ai=false;
  try{if(aiOn()){toast('Athena 審稿中…',30000);
      const u=`貼文類型：${KIND_LABEL[pKind(p)]}\n發文日：${p.date}\n圖片：${(p.imgs||[]).length} 張${(p.imgs||[]).some(x=>x.src==='photo')?'（含照片，'+(p.consent?'已確認取得照片中人物同意':'尚未確認照片人物同意')+'）':''}${p.sources&&p.sources.length?'\n引用來源：'+p.sources.join(' '):''}\n\n貼文內容：\n${p.text}`;
      const j=await fbCall('claude',{system:ATH_SYS,messages:[{role:'user',content:u}],max_tokens:3000,format:ATH_FMT});const o=parseJ(j.text);ai=true;summary=o.summary||'';
      (o.issues||[]).forEach(i=>{if(!issues.some(x=>x.quote===i.quote&&x.level===i.level))issues.push({level:i.level,quote:i.quote,why:i.why,fix:i.fix,src:'ai'})});
      if(LV_RANK[o.level]>LV_RANK[level])level=o.level}}
  catch(e){toast('AI 審稿沒成功，先用規則表判斷：'+e.message,5000)}
  finally{delete AL.busy[id]}
  p.review={level,issues,summary,ai,at:new Date().toISOString()};
  p.status=level==='green'?'已審核':level==='yellow'?'待主管審':'草稿';
  log('Athena 初審 '+p.date+' '+level);save();fbAutoKick();render();
  toast(level==='green'?'🟢 Athena 審核通過，已排入發文':level==='yellow'?'🟡 有些地方不確定，已送單位主管審':'🔴 有違規內容，請修改後再送審',4500);postView(id)}
function athAddNote(id){const p=S.info.posts.find(x=>x.id===id);if(!p)return;if(!p.text.includes(TAX_NOTE)){p.text=p.text.replace(/\s*(#[^\n]+)?\s*$/,m=>'\n\n'+TAX_NOTE+(m.trim()?'\n\n'+m.trim():''));if(p.status!=='規劃')p.status='草稿';p.review=null;save();toast('已加上免責說明，請重新送審')}postView(id)}
function bossOk(id){const p=S.info.posts.find(x=>x.id===id);if(!p||ROLE!=='boss')return;p.status='已審核';p.review=Object.assign(p.review||{},{boss:'核准',bossAt:new Date().toISOString()});log('主管核准貼文 '+p.date);save();fbAutoKick();closeModal();render();toast('已核准')}
function bossNo(id){const p=S.info.posts.find(x=>x.id===id);if(!p||ROLE!=='boss')return;form('退回貼文',[{k:'note',label:'退回原因（Alex 重寫時會參考）',type:'textarea',rows:3}],{note:''},o=>{p.status='草稿';p.review=Object.assign(p.review||{issues:[]},{boss:'退回',bossNote:o.note||''});if(o.note)p.review.issues=[...(p.review.issues||[]),{level:'yellow',quote:'主管意見',why:o.note,fix:'',src:'boss'}];log('主管退回貼文 '+p.date);fbAutoKick()})}
function postPending(){return ROLE==='boss'?S.info.posts.filter(p=>p.status==='待主管審'):[]}
function postNote(){const p=postPending();if(!p.length)return'';return`<div class="note warn" style="cursor:pointer" onclick="TAB.info='posts';TAB.infoM='${p[0].date.slice(0,7)}';go('info')">🟡 有 ${p.length} 則粉專貼文等你審核（Athena 不確定的地方），點這裡看。</div>`}

/* ---------- 圖片 ---------- */
function imgLoad(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file);const im=new Image();im.onload=()=>{ok(im)};im.onerror=()=>no(new Error('讀不到這張圖片'));im.src=u})}
function imgScale(src,max,q){const w=src.naturalWidth||src.width,h=src.naturalHeight||src.height;const s=Math.min(1,max/Math.max(w,h));const c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(src,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)}
async function imgUpload(src,name){const big=imgScale(src,2048,.88);const th=imgScale(src,200,.6);const j=await fbCall('upload',{b64:big.split(',')[1],mime:'image/jpeg',name});return{id:j.id,th}}
function postPhotos(id){const p=S.info.posts.find(x=>x.id===id);if(!p)return;if(!fbOn()){toast('要先由單位主管完成粉專小幫手第一步，才能放圖片');return}
  const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.multiple=true;
  inp.onchange=async()=>{const fs=[...inp.files].slice(0,6-(p.imgs||[]).length);if(!fs.length){toast('一則貼文最多 6 張圖');return}
    toast('上傳中…',30000);try{for(const f of fs){const im=await imgLoad(f);const r=await imgUpload(im,f.name.replace(/\.\w+$/,'')+'.jpg');(p.imgs=p.imgs||[]).push({...r,src:'photo'})}
      if(['已審核','待主管審'].includes(p.status)){p.status='草稿';p.review=null}save();fbAutoKick();toast('已加入 '+fs.length+' 張照片');postView(id)}catch(e){toast('上傳失敗：'+e.message,5000)}};inp.click()}
function imgDel(id,i){const p=S.info.posts.find(x=>x.id===id);if(!p)return;p.imgs.splice(i,1);if(p.status==='已審核'){p.status='草稿';p.review=null}save();fbAutoKick();postView(id)}
function imgMove(id,i){const p=S.info.posts.find(x=>x.id===id);if(!p||i<1)return;const a=p.imgs;[a[i-1],a[i]]=[a[i],a[i-1]];save();fbAutoKick();postView(id)}
async function imgDl(id,i){const p=S.info.posts.find(x=>x.id===id);const im=p&&p.imgs[i];if(!im)return;try{const j=await fbCall('img',{id:im.id});const b=Uint8Array.from(atob(j.b64),c=>c.charCodeAt(0));dl(`${p.date}_${i+1}.jpg`,new Blob([b],{type:j.mime||'image/jpeg'}))}catch(e){toast(e.message,4000)}}

/* ---------- 知識圖卡 ---------- */
const CARD_FONT='"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';
function wrapText(x,t,maxW){const out=[];let line='';for(const ch of String(t)){const tt=line+ch;if(x.measureText(tt).width>maxW&&line&&!/[，。、！？：；」』）,.!?]/.test(ch)){out.push(line);line=ch}else line=tt}if(line)out.push(line);return out}
/* 圖示：Lucide（ISC 授權，https://lucide.dev） */
const CARD_ICONS={"颱風":["M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973","m13 12-3 5h4l-3 5"],"地震":["M7 18v-6a5 5 0 1 1 10 0v6","M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z","M21 12h1","M18.5 4.5 18 5","M2 12h1","M12 2v1","m4.929 4.929.707.707","M12 12v6"],"意外":["M7 18v-6a5 5 0 1 1 10 0v6","M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z","M21 12h1","M18.5 4.5 18 5","M2 12h1","M12 2v1","m4.929 4.929.707.707","M12 12v6"],"車":["M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2","M5.0 17.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0","M9 17h6","M15.0 17.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0"],"機車":["M12 17.5v-2.672a2 2 0 0 0-.586-1.414l-2.006-2.006a.5.5 0 0 1 .053-.754l3.116-2.337a.5.5 0 0 1 .716.123l1.113 1.67a2 2 0 0 0 1.664.89H17","M15.0 5.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0","M15.0 17.5a3.5 3.5 0 1 0 7.0 0a3.5 3.5 0 1 0 -7.0 0","M2.0 17.5a3.5 3.5 0 1 0 7.0 0a3.5 3.5 0 1 0 -7.0 0"],"醫療":["M11 2v2","M5 2v2","M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1","M8 15a6 6 0 0 0 12 0v-3","M18.0 10.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0"],"健康":["M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5","M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"],"家庭":["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2","M16 3.128a4 4 0 0 1 0 7.744","M22 21v-2a4 4 0 0 0-3-3.87","M5.0 7.0a4.0 4.0 0 1 0 8.0 0a4.0 4.0 0 1 0 -8.0 0"],"小孩":["M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5","M15 12h.01","M19.38 6.813A9 9 0 0 1 20.8 10.2a2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1","M9 12h.01"],"長輩":["M11 14h2a2 2 0 0 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16","m14.45 13.39 5.05-4.694C20.196 8 21 6.85 21 5.75a2.75 2.75 0 0 0-4.797-1.837.276.276 0 0 1-.406 0A2.75 2.75 0 0 0 11 5.75c0 1.2.802 2.248 1.5 2.946L16 11.95","m2 15 6 6","m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a1 1 0 0 0-2.75-2.91"],"長照":["M11 14h2a2 2 0 0 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16","m14.45 13.39 5.05-4.694C20.196 8 21 6.85 21 5.75a2.75 2.75 0 0 0-4.797-1.837.276.276 0 0 1-.406 0A2.75 2.75 0 0 0 11 5.75c0 1.2.802 2.248 1.5 2.946L16 11.95","m2 15 6 6","m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a1 1 0 0 0-2.75-2.91"],"退休":["M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3","M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z","M5 18v2","M19 18v2"],"旅遊":["M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2"],"稅務":["M13.744 17.736a6 6 0 1 1-7.48-7.48","M15 6h1v4","m6.134 14.768.866-.5 2 3.464","M10.0 8.0a6.0 6.0 0 1 0 12.0 0a6.0 6.0 0 1 0 -12.0 0"],"存錢":["M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z","M16 10h.01","M2 8v1a2 2 0 0 0 2 2h1"],"法律":["M12 3v18","m19 8 3 8a5 5 0 0 1-6 0zV7","M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1","m5 8 3 8a5 5 0 0 1-6 0zV7","M7 21h10"],"傳承":["M8 19a4 4 0 0 1-2.24-7.32A3.5 3.5 0 0 1 9 6.03V6a3 3 0 1 1 6 0v.04a3.5 3.5 0 0 1 3.24 5.65A4 4 0 0 1 16 19Z","M12 19v3"],"房子":["M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8","M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"],"保障":["M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z","m9 12 2 2 4-4"],"雨傘":["M12 13v7a2 2 0 0 0 4 0","M12 2v2","M20.992 13a1 1 0 0 0 .97-1.274 10.284 10.284 0 0 0-19.923 0A1 1 0 0 0 3 13z"],"文件":["M9.0 2.0h6.0a1.0 1.0 0 0 1 1.0 1.0v2.0a1.0 1.0 0 0 1 -1.0 1.0h-6.0a1.0 1.0 0 0 1 -1.0 -1.0v-2.0a1.0 1.0 0 0 1 1.0 -1.0z","M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2","m9 14 2 2 4-4"],"學習":["M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z","M22 10v6","M6 12.5V16a6 3 0 0 0 12 0v-3.5"],"工作":["M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16","M4.0 6.0h16.0a2.0 2.0 0 0 1 2.0 2.0v10.0a2.0 2.0 0 0 1 -2.0 2.0h-16.0a2.0 2.0 0 0 1 -2.0 -2.0v-10.0a2.0 2.0 0 0 1 2.0 -2.0z"],"禮物":["M12 7v14","M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8","M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5","M4.0 7.0h16.0a1.0 1.0 0 0 1 1.0 1.0v2.0a1.0 1.0 0 0 1 -1.0 1.0h-16.0a1.0 1.0 0 0 1 -1.0 -1.0v-2.0a1.0 1.0 0 0 1 1.0 -1.0z"],"慶祝":["M10 2.015a3 3 0 0 1 .836 3.216","M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2","M15 2h.01","M21 16h.01","M22 11.764a3 3 0 0 0-4.246.247","M22 7h.01","M3.828 15.828 8.13 20.13","m5.46 11.462 7.001 7","M6 3h.01","M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z"],"花":["M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1","M10.0 8.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0","M12 10v12","M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5","M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5"],"太陽":["M8.0 12.0a4.0 4.0 0 1 0 8.0 0a4.0 4.0 0 1 0 -8.0 0","M12 2v2","M12 20v2","m4.93 4.93 1.41 1.41","m17.66 17.66 1.41 1.41","M2 12h2","M20 12h2","m6.34 17.66-1.41 1.41","m19.07 4.93-1.41 1.41"],"月亮":["M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"],"蛋糕":["M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8","M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1","M2 21h20","M7 8v3","M12 8v3","M17 8v3","M7 4h.01","M12 4h.01","M17 4h.01"],"愛心":["M19.414 14.414C21 12.828 22 11.5 22 9.5a5.5 5.5 0 0 0-9.591-3.676.6.6 0 0 1-.818.001A5.5 5.5 0 0 0 2 9.5c0 2.3 1.5 4 3 5.5l5.535 5.362a2 2 0 0 0 2.879.052 2.12 2.12 0 0 0-.004-3 2.124 2.124 0 1 0 3-3 2.124 2.124 0 0 0 3.004 0 2 2 0 0 0 0-2.828l-1.881-1.882a2.41 2.41 0 0 0-3.409 0l-1.71 1.71a2 2 0 0 1-2.828 0 2 2 0 0 1 0-2.828l2.823-2.762"],"活動":["M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z","M9.0 13.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0"],"公告":["M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z","M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14","M8 6v8"],"成長":["M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3","M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4","M5 21h14"]};
const ICON_KW=[['颱風','颱風|豪雨|淹水|泡水|風災'],['地震','地震'],['機車','機車|騎車'],['車','汽車|開車|車禍|車險|蘇花|強制險'],['醫療','醫療|住院|手術|看病|醫院|實支|理賠'],['健康','健康|癌症|重大傷病|失能|心臟'],['小孩','小孩|孩子|寶寶|學生|開學|兒童'],['長照','長照|長輩|父母|爸媽|失智|照顧'],['退休','退休|老後|年金'],['旅遊','旅遊|出國|旅平險|出遊'],['稅務','稅|國稅局'],['存錢','儲蓄|存錢|理財|預算'],['法律','法律|民法|遺囑|特留分|契約'],['傳承','傳承|繼承|信託|下一代'],['房子','房子|房屋|住宅|火險|租屋'],['意外','意外|受傷|骨折'],['工作','工作|上班|職場|勞保'],['愛心','公益|捐|關懷']];
function cardIcon(p){const c=p.card||{};if(CARD_ICONS[c.icon])return c.icon;const k=pKind(p);if(k==='節日')return /中秋/.test(p.fest||'')?'月亮':/母親|父親|情人/.test(p.fest||'')?'花':/生日|週年/.test(p.fest||'')?'蛋糕':'禮物';if(k==='活動')return'活動';if(k==='轉發')return'公告';
  const t=(c.title||'')+(c.points||[]).join('')+(p.topic||'');for(const [n,re] of ICON_KW)if(new RegExp(re).test(t))return n;
  if(k==='專業')return{稅務:'稅務',法律:'法律',傳承:'傳承'}[p.pro]||'保障';return'保障'}
function balance(x,t,T,maxW){if(T.length<2||T.length>3||/，/.test(T[0].slice(-1)))return T;let w=Math.ceil(x.measureText(t).width/T.length);for(let i=0;i<20&&w<=maxW;i++,w+=8){const R=wrapText(x,t,w);if(R.length===T.length)return R}return T}
function tint(hex,a){const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;const m=v=>Math.round(v+(255-v)*a);return`rgb(${m(r)},${m(g)},${m(b)})`}
function drawIcon(x,name,cx,cy,size,color,lw){const d=CARD_ICONS[name];if(!d)return;x.save();const s=size/24;x.translate(cx-size/2,cy-size/2);x.scale(s,s);x.strokeStyle=color;x.lineWidth=lw/s;x.lineCap='round';x.lineJoin='round';d.forEach(q=>x.stroke(new Path2D(q)));x.restore()}
function cardDraw(cv,p){const k=pKind(p);const c=p.card||{title:p.topic||'',points:[]};const col=KIND_COLOR[k]||'#3C7A6B';const W=1080;cv.width=W;cv.height=W;const x=cv.getContext('2d');const ic=cardIcon(p);
  const g=x.createLinearGradient(0,0,W,W);g.addColorStop(0,'#FBF7F0');g.addColorStop(1,tint(col,.84));x.fillStyle=g;x.fillRect(0,0,W,W);
  const dots=(x0,y0,cols,rows,gap,r,a)=>{x.fillStyle=col;x.globalAlpha=a;for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){x.beginPath();x.arc(x0+i*gap,y0+j*gap,r,0,7);x.fill()}x.globalAlpha=1};
  const spark=(sx,sy,r)=>{x.save();x.translate(sx,sy);x.fillStyle=col;x.beginPath();for(let i=0;i<8;i++){const rr=i%2?r*.32:r,a=i*Math.PI/4-Math.PI/2;x.lineTo(Math.cos(a)*rr,Math.sin(a)*rr)}x.closePath();x.fill();x.restore()};
  if(k==='節日'){
    x.globalAlpha=.10;x.fillStyle=col;[[120,140,190],[990,300,140],[930,960,260],[90,900,120]].forEach(([a,b,r])=>{x.beginPath();x.arc(a,b,r,0,7);x.fill()});x.globalAlpha=1;
    [['#E8B04B',170,330,10],['#E8B04B',905,180,14],[col,240,620,8],['#E8B04B',860,640,9],[col,780,120,7]].forEach(([cc,a,b,r])=>{x.fillStyle=cc;x.beginPath();x.arc(a,b,r,0,7);x.fill()});
    spark(300,190,26);spark(800,420,20);
    x.fillStyle=col;x.beginPath();x.arc(W/2,250,120,0,7);x.fill();x.strokeStyle=col;x.globalAlpha=.3;x.lineWidth=4;x.beginPath();x.arc(W/2,250,142,0,7);x.stroke();x.globalAlpha=1;drawIcon(x,ic,W/2,250,130,'#fff',9);
    x.textAlign='center';x.fillStyle=col;x.font=`700 44px ${CARD_FONT}`;x.fillText(p.fest||'',W/2,460);
    let tf=104;x.font=`800 ${tf}px ${CARD_FONT}`;while(tf>72&&wrapText(x,c.title,900).length>2){tf-=8;x.font=`800 ${tf}px ${CARD_FONT}`}const L=wrapText(x,c.title,900).slice(0,2);x.fillStyle='#1E2A28';L.forEach((l,i)=>x.fillText(l,W/2,580+i*tf*1.2));
    x.fillStyle='#4A5553';x.font=`500 44px ${CARD_FONT}`;let y=580+(L.length-1)*tf*1.2+90;(c.points||[]).slice(0,2).forEach(pt=>wrapText(x,pt,860).slice(0,2).forEach(l=>{x.fillText(l,W/2,y);y+=62}));x.textAlign='left'}
  else{
    x.fillStyle=col;x.globalAlpha=.09;x.beginPath();x.arc(1010,90,300,0,7);x.fill();x.globalAlpha=1;dots(560,108,4,2,26,4,.22);
    x.beginPath();x.moveTo(0,W-250);x.bezierCurveTo(300,W-330,620,W-160,W,W-260);x.lineTo(W,W);x.lineTo(0,W);x.fillStyle=col;x.globalAlpha=.07;x.fill();x.globalAlpha=1;
    const IX=905,IY=205,IR=112;x.fillStyle=col;x.beginPath();x.arc(IX,IY,IR,0,7);x.fill();x.strokeStyle=col;x.globalAlpha=.28;x.lineWidth=4;x.beginPath();x.arc(IX,IY,IR+22,0,7);x.stroke();x.globalAlpha=1;drawIcon(x,ic,IX,IY,124,'#fff',8.5);
    x.fillStyle='#E8B04B';spark(IX-160,IY-70,22);x.beginPath();x.arc(IX+128,IY+118,9,0,7);x.fill();
    x.fillStyle=col;x.font=`700 34px ${CARD_FONT}`;const lab=KIND_LABEL[k]+(k==='專業'&&p.pro?'・'+p.pro:'');const lw=x.measureText(lab).width+56;x.beginPath();x.roundRect(80,96,lw,64,32);x.fill();x.fillStyle='#fff';x.textBaseline='middle';x.fillText(lab,108,129);x.textBaseline='alphabetic';
    const TW=690,cm=String(c.title).split('，');let tf=88,T=null;if(cm.length===2)for(;tf>=70;tf-=6){x.font=`800 ${tf}px ${CARD_FONT}`;if(x.measureText(cm[0]+'，').width<=TW&&x.measureText(cm[1]).width<=TW){T=[cm[0]+'，',cm[1]];break}}if(!T){tf=88;for(;;){x.font=`800 ${tf}px ${CARD_FONT}`;T=wrapText(x,c.title,TW);if(T.length<=2||tf<=62)break;tf-=6}T=balance(x,c.title,T,TW)}T=T.slice(0,3);const tl=Math.round(tf*1.2);
    const pts=(c.points||[]).slice(0,5);const top=260+T.length*tl+40,bot=W-150;let pf=50,PL,pl,pad,gap,hh;
    for(;;){x.font=`500 ${pf}px ${CARD_FONT}`;PL=pts.map(pt=>wrapText(x,pt,780).slice(0,2));pl=Math.round(pf*1.3);pad=Math.round(pf*.5);gap=Math.round(pf*.36);hh=PL.reduce((a,L)=>a+L.length*pl+pad*2+gap,0)-gap;if(hh<=bot-top||pf<=34)break;pf-=2}
    const ty=Math.max(300,Math.min(330,top-40+(bot-top-hh)/4));x.fillStyle='#1E2A28';x.font=`800 ${tf}px ${CARD_FONT}`;T.forEach((l,i)=>x.fillText(l,80,ty+i*tl));
    let y=ty+(T.length-1)*tl+40;x.fillStyle=col;x.fillRect(80,y,110,9);y+=9+Math.max(30,(bot-y-9-hh)/2);
    PL.forEach((L,i)=>{const bh=L.length*pl+pad*2;x.fillStyle='rgba(255,255,255,.82)';x.beginPath();x.roundRect(80,y,W-160,bh,22);x.fill();x.fillStyle=col;x.beginPath();x.roundRect(80,y,10,bh,[22,0,0,22]);x.fill();
      const cr=Math.round(pf*.56),cy=y+bh/2;x.beginPath();x.arc(150,cy,cr,0,7);x.fill();x.fillStyle='#fff';x.font=`700 ${Math.round(cr*1.1)}px ${CARD_FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText(i+1,150,cy+1);
      x.fillStyle='#2B3533';x.font=`500 ${pf}px ${CARD_FONT}`;x.textAlign='left';const y0=cy-(L.length-1)*pl/2;L.forEach((l,j)=>x.fillText(l,210,y0+j*pl+1));x.textBaseline='alphabetic';y+=bh+gap})}
  x.fillStyle=col;x.fillRect(0,W-100,W,100);x.fillStyle='#fff';x.font=`700 34px ${CARD_FONT}`;x.textBaseline='middle';x.fillText('公勝保經　花蓮業務中心',80,W-50);
  if(k==='專業'&&p.pro!=='保險'||TAX_RE.test(p.text||'')){x.globalAlpha=.85;x.font=`400 24px ${CARD_FONT}`;x.textAlign='right';x.fillText('※依現行法令整理，個案請洽專業人士',W-80,W-50);x.globalAlpha=1;x.textAlign='left'}
  x.textBaseline='alphabetic';return cv}
async function cardMake(p,quiet){const cv=cardDraw(document.createElement('canvas'),p);const r=await imgUpload(cv,`${p.date}_圖卡.jpg`);p.imgs=(p.imgs||[]).filter(x=>x.src!=='card');p.imgs.unshift({...r,src:'card'});save();fbAutoKick();if(!quiet)toast('圖卡已更新')}
function cardEdit(id){const p=S.info.posts.find(x=>x.id===id);if(!p)return;if(!fbOn()){toast('要先由單位主管完成粉專小幫手第一步');return}const c=p.card||{title:p.topic||'',points:[]};
  modal(`<h2>知識圖卡</h2><div style="display:flex;gap:18px;flex-wrap:wrap"><canvas id="cdv" style="width:340px;height:340px;border-radius:12px;border:1px solid var(--line)"></canvas>
  <div style="flex:1;min-width:240px"><label class="f"><span>大標（14 字內）</span><input id="cdT" value="${esc(c.title)}"></label><label class="f"><span>重點（一行一條，最多 5 條）</span><textarea id="cdP" rows="5">${esc((c.points||[]).join('\n'))}</textarea></label><label class="f"><span>插圖</span><select id="cdI">${Object.keys(CARD_ICONS).map(n=>`<option${n===cardIcon(p)?' selected':''}>${n}</option>`).join('')}</select></label><p class="mute">修改後左邊預覽會更新。</p></div></div>
  <div class="note" style="margin-top:12px"><b>想要更漂亮？用 Canva 精修</b><br><span class="mute">按下面的範本，會先把大標和重點複製起來，再開啟 Canva。在 Canva 貼上、下載圖片，再按「上傳 Canva 成品」換掉這張圖卡。</span>
  <div class="bar" style="margin:8px 0 0">${(S.info.canva||[]).map((t,i)=>`<button class="btn sm" data-cv="${i}">複製文字・開 ${esc(t.name)}</button>`).join('')||'<span class="mute">還沒有 Canva 範本，'+(ROLE==='boss'?'可以按右邊新增。':'請主管到「Canva 範本」新增。')+'</span>'}${ROLE==='boss'?'<button class="btn sm" onclick="canvaEdit()">Canva 範本</button>':''}<button class="btn sm gold" id="cdUp">上傳 Canva 成品</button></div></div>
  <div class="acts"><button class="btn" data-x="c">取消</button><button class="btn p" id="cdOk">放進貼文</button></div>`,m=>{
    const draw=()=>{p.card={title:$('#cdT').value.trim(),icon:$('#cdI').value,points:$('#cdP').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,5)};cardDraw($('#cdv'),p)};draw();
    m.querySelector('#cdT').oninput=draw;m.querySelector('#cdI').onchange=draw;
    m.querySelectorAll('[data-cv]').forEach(b=>b.onclick=()=>{draw();const t=S.info.canva[+b.dataset.cv];const txt=[p.card.title,...p.card.points].join('\n');window.open(t.url,'_blank','noopener');(navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>toast('大標和重點已複製，到 Canva 貼上就好',4000),()=>toast('複製失敗，請手動複製左邊的文字',4000))});
    m.querySelector('#cdUp').onclick=()=>{draw();const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.onchange=async()=>{const f=inp.files[0];if(!f)return;toast('上傳中…',30000);try{const im=await imgLoad(f);const r=await imgUpload(im,`${p.date}_圖卡.jpg`);p.imgs=(p.imgs||[]).filter(x=>x.src!=='card');p.imgs.unshift({...r,src:'card',canva:true});if(['已審核','待主管審'].includes(p.status)){p.status='草稿';p.review=null}save();fbAutoKick();toast('已換成 Canva 圖卡');postView(id)}catch(e){toast('上傳失敗：'+e.message,5000)}};inp.click()};m.querySelector('#cdP').oninput=draw;m.querySelector('[data-x=c]').onclick=()=>postView(id);
    m.querySelector('#cdOk').onclick=async e=>{e.target.disabled=true;try{draw();await cardMake(p);if(p.status==='已審核'){p.status='草稿';p.review=null;save()}postView(id)}catch(err){toast(err.message,5000);e.target.disabled=false}}})}

/* ---------- 列表 ---------- */
function postsView(ed){const m=TAB.infoM||ym();const t=today();const list=S.info.posts.filter(p=>p.date.startsWith(m)).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
  const cnt=s=>list.filter(p=>p.status===s).length;const boss=ROLE==='boss';
  let h=`<div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="grow">Facebook 粉專：${S.info.fbUrl?`<a href="${esc(S.info.fbUrl)}" target="_blank" rel="noopener">${esc(S.info.fbUrl.replace(/^https?:\/\/(www\.)?/,''))}</a>`:'<b>還沒設定粉專網址</b>'}<br><span class="mute">流程：Alex 寫稿 → Athena 初審（🟢 直接通過、🟡 送主管審、🔴 退回修改）→ 發文。每週一三五發文，每週一則專業文，節日另發祝福。</span></span>${ed?`<button class="btn sm" onclick="fbSet()">設定粉專網址</button><button class="btn sm" onclick="voiceEdit()">文風範例</button>`:''}</div>`;
  h+=fbBar(ed);
  h+=`<div class="bar"><button class="btn sm" onclick="TAB.infoM=shiftM('${m}',-1);render()">${I('left',16)}</button><input type="month" value="${m}" onchange="TAB.infoM=this.value;render()"><button class="btn sm" onclick="TAB.infoM=shiftM('${m}',1);render()">${I('right',16)}</button>${ed?`<button class="btn gold" onclick="genPosts('${m}')">產生本月排程（含節日）</button><button class="btn" onclick="editPost()">${I('plus',15)}單篇</button><button class="btn" onclick="editPost(null,'活動')">${I('plus',15)}活動貼文</button><button class="btn" onclick="editPost(null,'轉發')">${I('plus',15)}轉發公勝愛分享</button>`:''}<span class="sp"></span><span class="mute">待寫 ${cnt('規劃')}・草稿 ${cnt('草稿')}・待主管審 ${cnt('待主管審')}・已審核 ${cnt('已審核')}・已發 ${cnt('已發文')}</span></div>`;
  h+=table(['日期','類型','主題／內容','狀態',''],list.map(p=>{const k=pKind(p);const late=p.date<t&&!['已發文','取消'].includes(p.status);const busy=AL.busy[p.id];
    const th=(p.imgs||[]).slice(0,3).map(x=>`<img src="${esc(x.th)}" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:6px;margin:4px 4px 0 0">`).join('');
    const acts=[];
    if(busy)acts.push('<span class="mute">處理中…</span>');
    else{if(ed&&['規劃','草稿'].includes(p.status)&&aiOn())acts.push(`<button class="btn sm gold" onclick="alexDraft('${p.id}')">${p.text?'請 Alex 重寫':'請 Alex 寫稿'}</button>`);
      if(ed&&p.status==='草稿'&&p.text)acts.push(`<button class="btn sm teal" onclick="athenaCheck('${p.id}')">送 Athena 審</button>`);
      if(boss&&p.status==='待主管審')acts.push(`<button class="btn sm teal" onclick="postView('${p.id}')">審核</button>`);
      if(ed&&fbAutoOn()&&p.status==='已審核'&&!fbBlock(p))acts.push(`<button class="btn sm gold" onclick="fbNow('${p.id}')">立即發文</button>`);
      if(p.link&&/^https:\/\//.test(p.link))acts.push(`<a class="btn sm" href="${esc(p.link)}" target="_blank" rel="noopener">看貼文</a>`);
      acts.push(`<button class="btn sm" onclick="postView('${p.id}')">預覽</button>`);if(ed)acts.push(`<button class="btn sm" onclick="editPost('${p.id}')">編輯</button>`)}
    return[`${fmtD(p.date)}${p.time&&p.time!=='09:00'?`<br><span class="mute">${esc(p.time)}</span>`:''}`,`<span class="tag" style="background:${KIND_COLOR[k]}1A;color:${KIND_COLOR[k]}">${esc(k==='專業'&&p.pro?'專業・'+p.pro:k)}</span>`,
      `<b>${esc(p.topic||(k==='專業'?'（'+(p.pro||'')+'題目由 Alex 挑）':'（主題未定）'))}</b>${p.text?`<br><span class="mute">${esc(p.text.slice(0,46))}${p.text.length>46?'…':''}</span>`:''}${th?'<br>'+th:''}`,
      `<span class="tag ${p.status==='已發文'||p.status==='已審核'?'ok':late?'bad':p.status==='待主管審'?'w':''}">${late?'逾期・':''}${esc(p.status)}</span>${p.review&&p.review.boss==='核准'&&p.status!=='草稿'?' <span class="tag ok">主管核准</span>':p.review&&p.review.level&&['草稿','待主管審','已審核'].includes(p.status)?' '+lvTag(p.review.level):''}${' '+fbState(p)}`,acts.join(' ')]}),'這個月還沒有排程，按「產生本月排程」');
  return h}

/* ---------- 預覽與審核 ---------- */
function postView(id){const p=S.info.posts.find(x=>x.id===id);if(!p)return;const k=pKind(p);const ed=can('info');const boss=ROLE==='boss';const rv=p.review;
  const imgs=(p.imgs||[]).map((x,i)=>`<div style="position:relative;display:inline-block;margin:0 6px 6px 0"><img src="${esc(x.th)}" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:8px;border:1px solid var(--line)"><div style="font-size:11px;text-align:center" class="mute">${x.src==='card'?'圖卡':'照片'}${ed?` ・<a href="javascript:void 0" onclick="imgDel('${id}',${i})">移除</a>${i?` ・<a href="javascript:void 0" onclick="imgMove('${id}',${i})">往前</a>`:''}`:''} ・<a href="javascript:void 0" onclick="imgDl('${id}',${i})">下載</a></div></div>`).join('');
  const iss=rv&&rv.issues&&rv.issues.length?`<div style="margin-top:6px">${rv.issues.map(i=>`<div style="padding:8px 0;border-top:1px solid var(--line)">${lvTag(i.level)} <b>${esc(i.quote)}</b><br><span class="mute">${esc(i.why)}</span>${i.fix?`<br>建議：${esc(i.fix)}`:''}${i.addNote&&ed?` <button class="btn sm" onclick="athAddNote('${id}')">加上免責說明</button>`:''}</div>`).join('')}</div>`:'';
  modal(`<h2>${esc(fmtD(p.date))} ${esc(p.time||'09:00')}・${esc(KIND_LABEL[k])}${k==='專業'&&p.pro?'・'+esc(p.pro):''}</h2>
  <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start">
  <div style="flex:1 1 340px;min-width:280px;max-width:480px;border:1px solid var(--line);border-radius:12px;padding:14px 16px;background:#fff">
    <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px"><div style="width:40px;height:40px;border-radius:50%;background:#244B43;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700">公</div><div><b>${esc(fbA().page||'公勝保經 花蓮業務中心')}</b><div class="mute" style="font-size:12px">${esc(fmtD(p.date))}</div></div></div>
    <div style="white-space:pre-wrap;line-height:1.7;font-size:14.5px">${p.text?esc(p.text):'<span class="mute">（還沒有內容）</span>'}</div>
    ${p.kind==='轉發'&&p.shareUrl?`<div class="mute" style="margin-top:8px;font-size:12.5px">🔗 ${esc(p.shareUrl)}</div>`:''}
    ${(p.imgs||[]).length?`<div style="margin-top:10px">${imgs}</div>`:''}
    ${ed&&p.status!=='已發文'?`<div class="bar" style="margin:8px 0 0">${k!=='轉發'?`<button class="btn sm" onclick="postPhotos('${id}')">上傳照片</button><button class="btn sm" onclick="cardEdit('${id}')">${(p.imgs||[]).some(x=>x.src==='card')?'修改圖卡':'做知識圖卡'}</button>`:''}</div>`:''}
  </div>
  <div style="flex:1 1 260px;min-width:240px">
    <h3 style="margin:0 0 6px">審核</h3><div>${esc(p.status)} ${rv&&rv.level?lvTag(rv.level):''}${rv&&rv.boss?` ・主管${esc(rv.boss)}`:''}</div>
    ${rv&&rv.summary?`<p class="mute" style="margin:6px 0">Athena：${esc(rv.summary)}</p>`:''}${rv&&!rv.ai?'<p class="mute" style="margin:6px 0;font-size:12px">（只用規則表檢查）</p>':''}${iss}
    ${p.alexNote?`<p class="mute" style="margin-top:10px">Alex 備註：${esc(p.alexNote)}</p>`:''}
    ${p.sources&&p.sources.length?`<p class="mute" style="margin-top:6px;font-size:12.5px">參考來源：${p.sources.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https:\/\/(www\.)?/,'').slice(0,38))}</a>`).join('、')}</p>`:''}
    ${p.brief?`<p class="mute" style="margin-top:6px;font-size:12.5px">給 Alex 的資料：${esc(p.brief.slice(0,200))}</p>`:''}
  </div></div>
  <div class="acts">${p.text?`<button class="btn" onclick="fbGo('${id}')">複製並開啟粉專</button>`:''}<span class="sp"></span>
  ${ed&&['規劃','草稿'].includes(p.status)&&aiOn()?`<button class="btn" onclick="closeModal();alexDraft('${id}')">${p.text?'請 Alex 重寫':'請 Alex 寫稿'}</button>${k==='小知識'||k==='專業'?`<button class="btn" onclick="closeModal();alexDraft('${id}',1)">寫稿（結合時事）</button>`:''}`:''}
  ${ed&&p.status==='草稿'&&p.text?`<button class="btn teal" onclick="closeModal();athenaCheck('${id}')">送 Athena 審</button>`:''}
  ${boss&&p.status==='待主管審'?`<button class="btn danger-t" onclick="bossNo('${id}')">退回</button><button class="btn p" onclick="bossOk('${id}')">核准</button>`:''}
  ${ed?`<button class="btn" onclick="editPost('${id}')">編輯</button>`:''}<button class="btn" data-x="c">關閉</button></div>`,m=>{m.querySelector('[data-x=c]').onclick=closeModal})}

/* ---------- 編輯 ---------- */
function editPost(id,kind){const p=id?S.info.posts.find(x=>x.id===id):{date:today(),status:'規劃',kind:kind||'小知識',time:'09:00'};if(!p)return;const boss=ROLE==='boss';
  const sts=boss?POST_ST:['規劃','草稿','取消'].concat(POST_ST.filter(s=>s===p.status&&!['規劃','草稿','取消'].includes(s)));
  const fields=[{k:'date',label:'發文日',type:'date',req:1,half:1},{k:'time',label:'發文時間',type:'time',half:1},
    {k:'kind',label:'類型',type:'select',opts:POST_KINDS.map(x=>[x,KIND_LABEL[x]]),half:1},{k:'pro',label:'專業文領域（專業文才需要）',type:'select',opts:[['',''],...PRO_TOPICS.map(x=>[x,x])],half:1},
    {k:'topic',label:'主題（留空讓 Alex 挑）'},
    {k:'brief',label:'給 Alex 的資料／重點（活動名稱、時間地點、想強調的事；轉發時貼上原文重點）',type:'textarea',rows:3},
    {k:'shareUrl',label:'轉發的貼文連結（轉發公勝愛分享才需要）'},
    {k:'text',label:'貼文內容',type:'textarea',rows:7},
    {k:'consent',label:'照片中可辨識的客戶或同仁，已取得本人同意',type:'select',opts:[['','未確認／沒有人物'],['1','已取得同意']],half:1},
    {k:'status',label:'狀態'+(boss?'':'（審核由 Athena／主管決定）'),type:'select',opts:sts,half:1},
    {k:'link',label:'FB 貼文連結（自動發文會自動填）'}];
  const old={text:p.text||'',date:p.date,time:p.time,imgs:(p.imgs||[]).length};
  form(id?'編輯貼文':'新增貼文',fields,{...p,time:p.time||'09:00',consent:p.consent?'1':''},o=>{
    if(o.shareUrl&&!/^https:\/\/(www\.|m\.)?(facebook|fb)\.com\//.test(o.shareUrl.trim())){toast('轉發連結要是 facebook.com 的貼文網址');return false}
    if(o.link&&!/^https:\/\//.test(o.link.trim())){toast('貼文連結要是 https:// 開頭');return false}
    o.consent=o.consent==='1';o.shareUrl=(o.shareUrl||'').trim();o.link=(o.link||'').trim();if(o.kind!=='專業')o.pro='';
    if(!boss&&o.status==='已審核'&&p.status!=='已審核'){o.status='草稿'}
    const changed=(o.text||'')!==old.text;
    if(id){Object.assign(p,o);if(changed&&['已審核','待主管審'].includes(p.status)){p.status='草稿';p.review=null;toast('內容改過了，要重新送 Athena 審',3500)}else if(changed)p.review=null}
    else{if(o.text&&o.status==='規劃')o.status='草稿';S.info.posts.push({id:uid(),...o})}
    log('貼文 '+o.date+' '+o.status);fbAutoKick()},id?`<button class="btn danger-t" onclick="closeModal();delPost('${id}')">刪除</button>`:'')}
function delPost(id){confirmBox('確定刪除這則貼文？',()=>{const i=S.info.posts.findIndex(x=>x.id===id);if(i>=0)S.info.posts.splice(i,1);log('刪除貼文');fbAutoKick()})}
function fbGo(id){const p=S.info.posts.find(x=>x.id===id);if(!p)return;if(!['已審核','已發文'].includes(p.status))toast('提醒：這則還沒通過審核',3500);const hits=S.info.banned.filter(w=>w&&(p.text||'').includes(w));copy(p.text||'');if(hits.length)toast('已複製，但含禁用詞：'+hits.join('、'));window.open(S.info.fbUrl||'https://www.facebook.com/','_blank','noopener')}
function canvaEdit(){form('Canva 範本',[{k:'v',label:'一行一個範本：先寫名稱，空一格，再貼 Canva 的範本連結（在 Canva 範本按「分享」→「範本連結」複製）。例如：小知識 https://www.canva.com/design/…',type:'textarea',rows:6}],{v:(S.info.canva||[]).map(t=>t.name+' '+t.url).join('\n')},o=>{S.info.canva=(o.v||'').split('\n').map(l=>l.trim().match(/^(.+?)\s+(https:\/\/\S*canva\.\S+)$/)).filter(Boolean).map(m=>({name:m[1].slice(0,12),url:m[2]})).slice(0,6);log('更新 Canva 範本');toast(`已存 ${S.info.canva.length} 個範本`)})}
function voiceEdit(){form('文風範例',[{k:'v',label:'貼 3～5 篇你喜歡的粉專貼文（我們自己的或別人的都可以），Alex 會模仿語氣。篇與篇之間空一行打 ---',type:'textarea',rows:12}],{v:S.info.voice||''},o=>{S.info.voice=(o.v||'').slice(0,6000);log('更新文風範例')})}
