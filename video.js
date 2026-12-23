/* ========== 資訊推動組：貼文轉短影音（直式 9:16，圖卡重點動畫／活動照片回顧，可配音樂） ==========
   全部在瀏覽器裡產生：畫面用 canvas 動畫，音樂用 Web Audio 即時合成或使用者上傳，MediaRecorder 錄成影片檔。 */
const VW=720,VH=1280;
const VID={};
const ez={out:u=>1-Math.pow(1-u,3),back:u=>{const c=1.7;return Math.max(0,1+(c+1)*Math.pow(u-1,3)+c*Math.pow(u-1,2))},io:u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2};
const clamp01=v=>v<0?0:v>1?1:v;
function vSeg(t,a,b){return clamp01((t-a)/(b-a))}

/* --- 畫面 --- */
function vBg(x,col,t){const g=x.createLinearGradient(0,0,VW,VH);g.addColorStop(0,'#FBF7F0');g.addColorStop(1,tint(col,.8));x.fillStyle=g;x.fillRect(0,0,VW,VH);
  x.fillStyle=col;x.globalAlpha=.08;x.beginPath();x.arc(640+Math.sin(t*.6)*20,120,260,0,7);x.fill();x.beginPath();x.arc(60,1150+Math.cos(t*.5)*20,220,0,7);x.fill();x.globalAlpha=1;
  x.fillStyle='#E8B04B';[[110,260,8],[620,520,10],[90,820,7],[650,960,8]].forEach(([a,b,r],i)=>{x.globalAlpha=.5+.5*Math.sin(t*2+i);x.beginPath();x.arc(a,b+Math.sin(t+i)*8,r,0,7);x.fill()});x.globalAlpha=1}
function vText(x,lines,cx,y,lh,a,dy){x.globalAlpha=a;lines.forEach((l,i)=>x.fillText(l,cx,y+i*lh+(dy||0)));x.globalAlpha=1}
function vPic(x,name,cx,cy,size,s){const im=cardPic(name);if(!im||s<=0)return;const z=size*s;x.save();x.shadowColor='rgba(0,0,0,.18)';x.shadowBlur=z*.08;x.shadowOffsetY=z*.04;x.drawImage(im,cx-z/2,cy-z/2,z,z);x.restore()}
function vFoot(x,col,p){x.fillStyle=col;x.fillRect(0,VH-110,VW,110);x.fillStyle='#fff';x.textAlign='center';x.font=`700 32px ${CARD_FONT}`;x.fillText('公勝保經　花蓮業務中心',VW/2,VH-48);
  if(pKind(p)==='專業'&&p.pro!=='保險'||TAX_RE.test(p.text||'')){x.font=`400 20px ${CARD_FONT}`;x.globalAlpha=.85;x.fillText('※依現行法令整理，個案請洽專業人士',VW/2,VH-16);x.globalAlpha=1}}
function vCover(x,im,s,ox,oy){const iw=im.naturalWidth||im.videoWidth||VW,ih=im.naturalHeight||im.videoHeight||VH;const r=Math.max(VW/iw,VH/ih)*s;const w=iw*r,h=ih*r;x.drawImage(im,(VW-w)/2+ox,(VH-h)/2+oy,w,h)}

/* --- 分鏡 --- */
function vPlan(p,mode,photos){const k=pKind(p),col=KIND_COLOR[k]||'#3C7A6B',c=p.card||{title:p.topic||'',points:[]},ic=cardIcon(p);const pts=(c.points||[]).slice(0,5);const S=[];
  const lab=KIND_LABEL[k]+(k==='專業'&&p.pro?'・'+p.pro:'')+(p.fest?'・'+p.fest:'');
  const title=(x,t,u,y0)=>{x.fillStyle='#1E2A28';x.textAlign='center';let f=80;x.font=`800 ${f}px ${CARD_FONT}`;while(f>56&&wrapText(x,c.title,620).length>2){f-=6;x.font=`800 ${f}px ${CARD_FONT}`}
    let L=wrapText(x,c.title,620).slice(0,3);const cm=String(c.title).split('，');if(L.length>1&&cm.length===2&&x.measureText(cm[0]+'，').width<=620&&x.measureText(cm[1]).width<=620)L=[cm[0]+'，',cm[1]];else L=balance(x,c.title,L,620);L.forEach((l,i)=>{const a=ez.out(vSeg(u,.25+i*.12,.6+i*.12));x.globalAlpha=a;x.fillText(l,VW/2,y0+i*f*1.2+(1-a)*40)});x.globalAlpha=1;return y0+(L.length-1)*f*1.2};
  const pill=(x,u,y)=>{x.font=`700 30px ${CARD_FONT}`;const w=x.measureText(lab).width+50;x.globalAlpha=ez.out(vSeg(u,0,.2));x.fillStyle=col;x.beginPath();x.roundRect(VW/2-w/2,y-40,w,58,29);x.fill();x.fillStyle='#fff';x.textAlign='center';x.fillText(lab,VW/2,y);x.globalAlpha=1};
  // 開場
  S.push({d:3.4,draw:(x,u,t)=>{vBg(x,col,t);pill(x,u,170);x.fillStyle='#fff';x.globalAlpha=.8;x.beginPath();x.arc(VW/2,430,170*ez.back(vSeg(u,.05,.35)),0,7);x.fill();x.globalAlpha=1;
    vPic(x,ic,VW/2,430+Math.sin(t*2)*6,260,ez.back(vSeg(u,.1,.4)));const y=title(x,t,u,760);x.fillStyle=col;const w=120*ez.out(vSeg(u,.6,.9));x.fillRect(VW/2-w/2,y+50,w,8);vFoot(x,col,p)}});
  if(mode==='photo'&&photos.length){
    photos.forEach((im,i)=>{const cap=pts[i]||'';const isV=im.tagName==='VIDEO';S.push({d:isV?Math.min(8,Math.max(2,im.duration||4)):3.2,vid:isV?im:null,draw:(x,u,t)=>{x.fillStyle='#111';x.fillRect(0,0,VW,VH);const a=ez.out(vSeg(u,0,.18));x.globalAlpha=a;isV?vCover(x,im,1,0,0):vCover(x,im,1.04+.1*u,(i%2?-1:1)*20*u,0);x.globalAlpha=1;
      if(cap){const g=x.createLinearGradient(0,VH-520,0,VH-110);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.72)');x.fillStyle=g;x.fillRect(0,VH-520,VW,410);
        x.fillStyle='#fff';x.textAlign='center';x.font=`700 50px ${CARD_FONT}`;const L=wrapText(x,cap,620).slice(0,3);const b=ez.out(vSeg(u,.15,.45));vText(x,L,VW/2,VH-150-(L.length-1)*66,66,b,(1-b)*30)}
      vFoot(x,col,p)}})})}
  else pts.forEach((pt,i)=>S.push({d:3.4,draw:(x,u,t)=>{vBg(x,col,t);vPic(x,ic,VW/2,230+Math.sin(t*2)*5,150,1);
    x.fillStyle=col;x.textAlign='center';x.font=`700 30px ${CARD_FONT}`;x.fillText(`重點 ${i+1}／${pts.length}`,VW/2,370);
    const s=ez.back(vSeg(u,0,.25));x.beginPath();x.arc(VW/2,520,78*s,0,7);x.fill();x.fillStyle='#fff';x.font=`800 ${Math.round(84*s)}px ${CARD_FONT}`;x.textBaseline='middle';x.fillText(i+1,VW/2,524);x.textBaseline='alphabetic';
    x.fillStyle='#1E2A28';let f=64;x.font=`700 ${f}px ${CARD_FONT}`;while(f>46&&wrapText(x,pt,600).length>3){f-=4;x.font=`700 ${f}px ${CARD_FONT}`}const L=wrapText(x,pt,600).slice(0,4);
    L.forEach((l,j)=>{const a=ez.out(vSeg(u,.15+j*.08,.45+j*.08));x.globalAlpha=a;x.fillText(l,VW/2,720+j*f*1.3+(1-a)*36)});x.globalAlpha=1;
    for(let j=0;j<pts.length;j++){x.fillStyle=j===i?col:tint(col,.6);x.beginPath();x.arc(VW/2+(j-(pts.length-1)/2)*34,1080,j===i?10:7,0,7);x.fill()}vFoot(x,col,p)}}));
  // 結尾
  S.push({d:3,draw:(x,u,t)=>{vBg(x,col,t);vPic(x,ic,VW/2,460,240,ez.back(vSeg(u,0,.3)));x.fillStyle='#1E2A28';x.textAlign='center';x.font=`800 58px ${CARD_FONT}`;
    const a=ez.out(vSeg(u,.2,.5));vText(x,[k==='節日'?'祝福大家':'有問題歡迎私訊我們'],VW/2,740,0,a,(1-a)*30);x.fillStyle=col;x.font=`700 40px ${CARD_FONT}`;vText(x,['公勝保經　花蓮業務中心'],VW/2,830,0,ez.out(vSeg(u,.35,.65)));
    vFoot(x,col,p);x.fillStyle='#FBF7F0';x.globalAlpha=vSeg(u,.85,1);x.fillRect(0,0,VW,VH);x.globalAlpha=1}});
  let at=0;S.forEach(s=>{s.at=at;at+=s.d});return{S,total:at}}
function vDraw(x,plan,t){const s=plan.S.find(s=>t<s.at+s.d)||plan.S[plan.S.length-1];plan.S.forEach(o=>{if(o.vid&&o!==s&&!o.vid.paused)o.vid.pause()});if(s.vid&&s.vid.paused&&t-s.at<s.d-.2){s.vid.muted=true;s.vid.currentTime=Math.max(0,t-s.at);s.vid.play().catch(()=>{})}x.save();s.draw(x,clamp01((t-s.at)/s.d),t);x.restore();
  const prev=plan.S[plan.S.indexOf(s)-1];if(prev&&t-s.at<.35){x.globalAlpha=1-(t-s.at)/.35;x.fillStyle='#FBF7F0';x.fillRect(0,0,VW,VH);x.globalAlpha=1}}

/* --- 音樂：內建合成（輕快／溫暖）或上傳 --- */
function vMusic(ac,dest,kind,total,buf){const out=ac.createGain();out.connect(dest);const t0=ac.currentTime+.05;out.gain.setValueAtTime(0,t0);out.gain.linearRampToValueAtTime(.9,t0+.8);out.gain.setValueAtTime(.9,t0+total-1.6);out.gain.linearRampToValueAtTime(0,t0+total);
  if(kind==='upload'&&buf){const s=ac.createBufferSource();s.buffer=buf;s.loop=true;s.connect(out);s.start(t0);s.stop(t0+total+.1);return}
  if(kind==='none')return;
  const bpm=kind==='warm'?76:108,beat=60/bpm,bar=beat*4;const prog=[[60,64,67],[55,59,62,67],[57,60,64],[53,57,60,65]];const hz=n=>440*Math.pow(2,(n-69)/12);
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=kind==='warm'?1400:2400;lp.connect(out);
  const note=(n,st,dur,type,vol,att)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=hz(n);o.connect(g);g.connect(lp);g.gain.setValueAtTime(0,st);g.gain.linearRampToValueAtTime(vol,st+att);g.gain.exponentialRampToValueAtTime(.0008,st+dur);o.start(st);o.stop(st+dur+.05)};
  for(let b=0;b*bar<total;b++){const ch=prog[b%4],st=t0+b*bar;
    ch.forEach(n=>note(n-12,st,bar*1.05,'triangle',.045,.4));note(ch[0]-24,st,bar,'sine',.12,.05);
    if(kind==='warm')[0,1.5,2,3].forEach((q,i)=>note(ch[i%ch.length]+12,st+q*beat,beat*2.2,'sine',.05,.01));
    else for(let q=0;q<8;q++)note(ch[q%ch.length]+12+(q%4===3?12:0),st+q*beat/2,beat*.9,'triangle',.05,.005)}}

/* --- 視窗 --- */
async function vidMake(id){const p=S.info.posts.find(x=>x.id===id);if(!p)return;vidStudio(p,{back:()=>postView(id)})}
function vidStudio(p,opt){opt=opt||{};const local=opt.media||[];const ph=(p.imgs||[]).filter(x=>x.src==='photo'&&x.id).slice(0,8);const nMedia=ph.length+local.length;if(!(p.card&&p.card.title)&&!nMedia){toast('要先有圖卡或素材，才能做影片');return}if(!(p.card&&p.card.title))p.card={title:p.topic||'活動回顧',points:[]};
  modal(`<h2>做成短影音</h2><div style="display:flex;gap:18px;flex-wrap:wrap"><canvas id="vcv" width="${VW}" height="${VH}" style="width:252px;height:448px;border-radius:12px;border:1px solid var(--line);background:#FBF7F0"></canvas>
  <div style="flex:1;min-width:240px"><label class="f"><span>樣式</span><select id="vMode"><option value="card">圖卡重點動畫</option>${nMedia?`<option value="photo"${pKind(p)==='活動'||local.length?' selected':''}>照片／影片素材（${nMedia} 個）</option>`:''}</select></label>
  <label class="f"><span>背景音樂</span><select id="vMus"><option value="light">輕快</option><option value="warm"${pKind(p)==='節日'?' selected':''}>溫暖</option><option value="none">不要音樂</option><option value="upload">上傳自己的音樂…</option></select></label>
  <p class="mute" id="vInfo">直式 9:16，適合 FB 連續短片（Reels）。</p><p class="mute">產生時請停在這個畫面，不要切到別的分頁，影片是即時錄下來的。用自己的音樂要確認有使用權。</p></div></div>
  <div class="acts"><button class="btn" data-x="c">關閉</button><button class="btn" id="vPlay">預覽</button><button class="btn gold" id="vRec">產生影片</button></div>`,m=>{
    const cv=m.querySelector('#vcv'),x=cv.getContext('2d');let photos=[],buf=null,stop=null;
    const plan=()=>vPlan(p,m.querySelector('#vMode').value,photos);
    const still=()=>{const pl=plan();vDraw(x,pl,1.6);m.querySelector('#vInfo').textContent=`直式 9:16，長度約 ${Math.round(pl.total)} 秒，適合 FB 連續短片（Reels）。`};
    const loadPh=async()=>{if(photos.length||!nMedia)return;photos=local.slice();if(!ph.length)return;toast('讀取照片中…',20000);for(const im of ph){try{const j=await fbCall('img',{id:im.id});photos.unshift(await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=`data:${j.mime||'image/jpeg'};base64,${j.b64}`}))}catch(e){}}toast('照片讀好了',1500)};
    cardReady(p).then(async()=>{if(m.querySelector('#vMode').value==='photo')await loadPh();still()});
    m.querySelector('#vMode').onchange=async e=>{if(e.target.value==='photo')await loadPh();still()};
    m.querySelector('#vMus').onchange=e=>{if(e.target.value!=='upload')return;const inp=document.createElement('input');inp.type='file';inp.accept='audio/*';inp.onchange=async()=>{const f=inp.files[0];if(!f){e.target.value='light';return}try{const ac=new AudioContext();buf=await ac.decodeAudioData(await f.arrayBuffer());ac.close();toast('音樂已載入：'+f.name)}catch(err){toast('讀不到這個音樂檔',4000);e.target.value='light'}};inp.click()};
    const run=async rec=>{if(stop){stop();return}if(m.querySelector('#vMode').value==='photo')await loadPh();await cardReady(p);const pl=plan(),mus=m.querySelector('#vMus').value;
      const ac=new AudioContext();const dest=rec?ac.createMediaStreamDestination():ac.destination;vMusic(ac,dest,mus,pl.total,buf);
      let mr=null,chunks=[],mime='';if(rec){mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported(t))||'';
        if(!mime){toast('這個瀏覽器不能錄影片，請改用電腦版 Chrome',5000);ac.close();return}
        const st=cv.captureStream(30);dest.stream.getAudioTracks().forEach(tr=>st.addTrack(tr));mr=new MediaRecorder(st,{mimeType:mime,videoBitsPerSecond:6e6});mr.ondataavailable=e=>e.data.size&&chunks.push(e.data);mr.start(500)}
      const b1=m.querySelector('#vPlay'),b2=m.querySelector('#vRec');const t1=b1.textContent,t2=b2.textContent;(rec?b2:b1).textContent='停止';(rec?b1:b2).disabled=true;
      const t0=performance.now();let raf=0,done=false;
      const end=ok=>{if(done)return;done=true;cancelAnimationFrame(raf);clearInterval(iv);stop=null;b1.textContent=t1;b2.textContent=t2;b1.disabled=b2.disabled=false;
        if(mr){mr.onstop=()=>{ac.close();if(!ok)return;const ext=/mp4/.test(mime)?'mp4':'webm';dl(`${p.date}_${(p.topic||p.card.title).replace(/[\\/:*?"<>|]/g,'').slice(0,20)}.${ext}`,new Blob(chunks,{type:mime.split(';')[0]}));log('產生短影音 '+p.date);toast(ext==='mp4'?'影片已下載':'影片已下載（WebM 格式，FB 可以直接上傳）',5000)};mr.stop()}else ac.close();still()};
      stop=()=>end(false);
      const tick=()=>{const t=(performance.now()-t0)/1000;if(t>=pl.total){vDraw(x,pl,pl.total-.01);setTimeout(()=>end(true),200);return}vDraw(x,pl,t)};
      const iv=setInterval(tick,1000/30);const loop=()=>{if(done)return;raf=requestAnimationFrame(loop)};loop()};
    m.querySelector('#vPlay').onclick=()=>run(false);m.querySelector('#vRec').onclick=()=>run(true);
    m.querySelector('[data-x=c]').onclick=()=>{if(stop)stop();photos.forEach(v=>v.pause&&v.pause());opt.back?opt.back():closeModal()}})}

/* --- Alex 寫真人拍攝腳本（偶爾用） --- */
const SCRIPT_SYS=`你是 Alex，公勝保險經紀人公司花蓮業務中心的粉專小編，要幫同仁寫一支 30～60 秒直式短影音（FB 連續短片）的真人拍攝腳本，用手機就能拍。
- 開頭 3 秒要有吸引人的一句話或畫面。台灣口語，像真人在聊天，不要有 AI 感、不要像廣告。
- 分鏡 5～8 個，每個寫：秒數、畫面（拍什麼、誰入鏡、在哪裡拍，花蓮在地場景更好）、台詞（入鏡的人要說的話）、字幕（畫面上的大字，12 字內）。
- 法規：不提特定保險商品、費率、報酬率，不說保證、最好、第一，不鼓勵解約轉保；稅務法律內容要提醒「個案請洽專業人士」。不要拍到客戶可辨識的個資。
- 最後給 2～3 個拍攝小提醒（光線、收音、構圖）。
只輸出 JSON：{"title":"影片標題","hook":"開頭第一句","shots":[{"sec":"0-3","scene":"畫面","line":"台詞","caption":"字幕"}],"tips":["小提醒"],"caption":"發文時搭配的短文案（含 hashtag，80 字內）"}`;
function scriptText(s){return`【${s.title}】\n開頭：${s.hook}\n\n`+(s.shots||[]).map((x,i)=>`${i+1}. ${x.sec} 秒\n畫面：${x.scene}\n台詞：${x.line}\n字幕：${x.caption}`).join('\n\n')+`\n\n拍攝提醒：\n${(s.tips||[]).map(t=>'・'+t).join('\n')}\n\n發文文案：\n${s.caption||''}`}
function scriptView(id){const p=S.info.posts.find(x=>x.id===id);if(!p||!p.script)return;const s=p.script;
  modal(`<h2>拍攝腳本：${esc(s.title)}</h2><p><b>開頭第一句：</b>${esc(s.hook)}</p>${table(['秒','畫面','台詞','字幕'],(s.shots||[]).map(x=>[esc(x.sec),esc(x.scene),esc(x.line),`<b>${esc(x.caption)}</b>`]))}
  <p><b>拍攝提醒</b><br>${(s.tips||[]).map(t=>'・'+esc(t)).join('<br>')}</p><p><b>發文文案</b><br>${esc(s.caption||'').replace(/\n/g,'<br>')}</p>
  <div class="acts"><button class="btn" data-x="c">關閉</button><button class="btn" id="scRe">請 Alex 重寫</button><button class="btn gold" id="scCp">複製腳本</button></div>`,m=>{
    m.querySelector('[data-x=c]').onclick=()=>postView(id);m.querySelector('#scCp').onclick=()=>copy(scriptText(s));m.querySelector('#scRe').onclick=()=>scriptMake(id,true)})}
async function scriptMake(id,again){const p=S.info.posts.find(x=>x.id===id);if(!p)return;if(p.script&&!again){scriptView(id);return}if(!aiOn()){toast('要先由單位主管完成粉專小幫手第二步（AI 金鑰）');return}
  if(AL.busy['s'+id])return;AL.busy['s'+id]=1;toast('Alex 正在寫拍攝腳本…約 20～40 秒',40000);
  try{const c=p.card||{};const u=[`貼文類型：${KIND_LABEL[pKind(p)]}${p.pro?'（'+p.pro+'）':''}`,p.topic?'主題：'+p.topic:'',c.title?'圖卡大標：'+c.title:'',(c.points||[]).length?'重點：\n'+c.points.map(x=>'・'+x).join('\n'):'',p.text?'貼文內容：\n'+p.text:'',p.brief?'補充資料：\n'+p.brief:'',again&&p.script?'上一版的標題是「'+p.script.title+'」，這次換個拍法。':''].filter(Boolean).join('\n\n');
    const j=await fbCall('claude',{system:SCRIPT_SYS,messages:[{role:'user',content:u}],max_tokens:3000});const o=parseJ(j.text);if(!(o.shots||[]).length)throw new Error('Alex 沒寫出分鏡，請再試一次');
    p.script={title:String(o.title||''),hook:String(o.hook||''),shots:o.shots.slice(0,10).map(x=>({sec:String(x.sec||''),scene:String(x.scene||''),line:String(x.line||''),caption:String(x.caption||'')})),tips:(o.tips||[]).map(String).slice(0,4),caption:String(o.caption||''),at:new Date().toISOString()};
    log('Alex 寫拍攝腳本 '+p.date);save();toast('腳本寫好了');scriptView(id)}
  catch(e){toast('寫腳本失敗：'+e.message,6000)}finally{delete AL.busy['s'+id]}}

/* --- 短影音工作室：有素材就丟進來做（不用先有貼文） --- */
const VS={media:{}};// 影片素材只放在這台電腦的記憶體（關掉網頁就沒了）；照片會存到主管的 Google 雲端
const VID_SYS=`你是 Alex，公勝保險經紀人公司花蓮業務中心的粉專小編。同仁要做一支 15～30 秒的直式短影音，請依他給的說明整理影片內容。
- 台灣口語，像真人，不要有 AI 感；不提特定商品、費率、報酬率，不說保證、最好、第一。
- 大標 16 字內；重點 3～5 條，每條 22 字內，會一幕一條出現在畫面上（如果是活動素材，重點會當照片字幕）。
- 另外寫一段發文文案（80 字內，含 1～2 個 hashtag）。`;
function vidList(){return S.info.videos=S.info.videos||[]}
function vidStudioView(ed){const L=vidList().slice().sort((a,b)=>(b.at||'').localeCompare(a.at||''));
  let h=`<div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="grow"><b>短影音工作室</b><br><span class="mute">有照片、影片片段或一個想法，就丟進來。可以請 Alex 整理成大標和重點，再做成直式短影音（FB 連續短片）。</span></span>${ed?`<button class="btn gold" onclick="vidEdit()">${I('plus',15)}新影片</button>`:''}</div>`;
  if(!L.length)return h+`<div class="card empty"><p>還沒有影片。按「新影片」開始。</p></div>`;
  return h+`<div class="grid g2">`+L.map(v=>`<div class="card"><h3><span class="ttl">${esc(v.card.title||'未命名')}</span><span class="tag">${esc(KIND_LABEL[v.kind]||'')}</span></h3><p class="mute">${esc(fmtD(v.date))}・${(v.imgs||[]).length} 張照片${(VS.media[v.id]||[]).length?`・${VS.media[v.id].length} 個本機素材`:''}${v.made?'・已產生過':''}</p>${(v.card.points||[]).length?`<p>${v.card.points.map(x=>'・'+esc(x)).join('<br>')}</p>`:''}${v.caption?`<p class="mute">文案：${esc(v.caption)}</p>`:''}
    <div class="bar">${ed?`<button class="btn sm gold" onclick="vidGo('${v.id}')">🎬 做影片</button><button class="btn sm" onclick="vidEdit('${v.id}')">編輯</button>${v.caption?`<button class="btn sm" onclick="copy(vidList().find(x=>x.id==='${v.id}').caption)">複製文案</button>`:''}<button class="btn sm danger-t" onclick="vidDel('${v.id}')">刪除</button>`:''}</div></div>`).join('')+`</div>`}
function vidDel(id){confirmBox('確定刪除這支影片的設定？（已下載的影片檔不受影響）',()=>{const L=vidList();const i=L.findIndex(x=>x.id===id);if(i>=0)L.splice(i,1);delete VS.media[id];log('刪除短影音');save();render()})}
function vidGo(id){const v=vidList().find(x=>x.id===id);if(!v)return;vidStudio(v,{media:VS.media[id]||[],back:()=>{closeModal();v.made=1;save();render()}})}
function vidEdit(id){const L=vidList();const v=id?L.find(x=>x.id===id):{id:uid(),date:today(),kind:'小知識',card:{title:'',icon:'',points:[]},imgs:[],brief:'',caption:''};if(!v)return;const loc=VS.media[v.id]=VS.media[v.id]||[];
  modal(`<h2>${id?'編輯影片':'新影片'}</h2>
  <label class="f"><span>想講什麼？素材是什麼？（給 Alex 看，例如「尾牙活動，有大合照和頒獎，想感謝大家」）</span><textarea id="veB" rows="3">${esc(v.brief||'')}</textarea></label>
  <div class="bar"><button class="btn sm gold" id="veAI">請 Alex 整理大標和重點</button></div>
  <div class="row2"><label class="f"><span>大標</span><input id="veT" value="${esc(v.card.title)}"></label><label class="f"><span>類型（決定顏色）</span><select id="veK">${['小知識','專業','節日','活動'].map(k=>`<option value="${k}"${v.kind===k?' selected':''}>${KIND_LABEL[k]}</option>`).join('')}</select></label></div>
  <label class="f"><span>重點／字幕（一行一條，最多 5 條）</span><textarea id="veP" rows="4">${esc((v.card.points||[]).join('\n'))}</textarea></label>
  <div class="row2"><label class="f"><span>插圖</span><select id="veI"><option value="">自動挑選</option>${Object.keys(CARD_PICS).map(n=>`<option${n===v.card.icon?' selected':''}>${n}</option>`).join('')}</select></label><label class="f"><span>發文文案</span><input id="veC" value="${esc(v.caption||'')}"></label></div>
  <p><b>素材</b>　<span class="mute" id="veM"></span></p><div class="bar"><button class="btn sm" id="vePh">加照片</button><button class="btn sm" id="veVd">加影片片段</button></div>
  <p class="mute">照片會存到主管的 Google 雲端，之後都能用；影片片段只在這次打開網頁時有效（關掉就要重新加），每段最多取 8 秒。</p>
  <div class="acts"><button class="btn" data-x="c">取消</button><button class="btn" id="veSave">儲存</button><button class="btn gold" id="veGo">儲存並做影片</button></div>`,m=>{
    const cnt=()=>{m.querySelector('#veM').textContent=`照片 ${(v.imgs||[]).length} 張・影片片段 ${loc.length} 段`};cnt();
    const grab=()=>{v.brief=$('#veB').value.trim();v.kind=$('#veK').value;v.caption=$('#veC').value.trim();v.card={title:$('#veT').value.trim(),icon:$('#veI').value,points:$('#veP').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,5)};v.topic=v.card.title;v.at=new Date().toISOString()};
    const keep=()=>{grab();if(!v.card.title&&!(v.imgs||[]).length&&!loc.length){toast('請至少填大標或加素材');return false}if(!L.includes(v))L.push(v);log('短影音 '+(v.card.title||''));save();return true};
    m.querySelector('#veAI').onclick=async e=>{if(!aiOn()){toast('要先由單位主管完成粉專小幫手第二步（AI 金鑰）');return}grab();if(!v.brief){toast('請先寫想講什麼');return}const b=e.target;b.disabled=true;b.textContent='Alex 整理中…';
      try{const j=await fbCall('claude',{system:VID_SYS,messages:[{role:'user',content:`說明：${v.brief}\n素材：照片 ${(v.imgs||[]).length} 張、影片片段 ${loc.length} 段`}],max_tokens:1500,format:{type:'object',properties:{title:{type:'string'},kind:{type:'string',enum:['小知識','專業','節日','活動']},icon:{type:'string',enum:Object.keys(CARD_PICS)},points:{type:'array',items:{type:'string'}},caption:{type:'string'}},required:['title','kind','icon','points','caption'],additionalProperties:false}});
        const o=parseJ(j.text);$('#veT').value=o.title||'';$('#veK').value=o.kind||'小知識';$('#veI').value=o.icon||'';$('#veP').value=(o.points||[]).slice(0,5).join('\n');$('#veC').value=o.caption||''}
      catch(err){toast('Alex 整理失敗：'+err.message,6000)}finally{b.disabled=false;b.textContent='請 Alex 整理大標和重點'}};
    m.querySelector('#vePh').onclick=()=>{const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.multiple=true;inp.onchange=async()=>{const fs=[...inp.files].slice(0,8-(v.imgs||[]).length);if(!fs.length){toast('照片最多 8 張');return}
      if(fbOn()){toast('上傳中…',30000);try{for(const f of fs){const im=await imgLoad(f);const r=await imgUpload(im,f.name.replace(/\.\w+$/,'')+'.jpg');(v.imgs=v.imgs||[]).push({...r,src:'photo'})}toast('已加入 '+fs.length+' 張照片')}catch(e){toast('上傳失敗：'+e.message,5000)}}
      else{for(const f of fs)loc.push(await imgLoad(f));toast('小幫手還沒設定，照片只在這次有效')}cnt()};inp.click()};
    m.querySelector('#veVd').onclick=()=>{const inp=document.createElement('input');inp.type='file';inp.accept='video/*';inp.multiple=true;inp.onchange=async()=>{for(const f of [...inp.files].slice(0,6)){const el=document.createElement('video');el.muted=true;el.playsInline=true;el.preload='auto';el.src=URL.createObjectURL(f);await new Promise(ok=>{el.onloadeddata=ok;el.onerror=ok});if(el.videoWidth)loc.push(el);else toast('讀不到影片：'+f.name,4000)}cnt()};inp.click()};
    m.querySelector('[data-x=c]').onclick=closeModal;
    m.querySelector('#veSave').onclick=()=>{if(keep()){closeModal();render()}};
    m.querySelector('#veGo').onclick=()=>{if(keep())vidGo(v.id)}})}
