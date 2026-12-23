/* ========== 休憩區的舒壓空間 ==========
   一分鐘呼吸、海浪聲、坐著做的伸展。從虛擬辦公室「中央花園與咖啡休憩區」進入，每個人都能用。
   - 不讀寫任何資料，也不記錄誰用過。
   - 海浪聲是瀏覽器即時合成的，沒有音檔與授權問題；自己按才播放，15 分鐘後自動停。 */
"use strict";
const RX={
  tabs:[['breath','一分鐘呼吸'],['waves','海浪聲'],['stretch','伸展']],
  /* 吸 4 秒、停 2 秒、吐 6 秒，五輪剛好一分鐘 */
  beat:[['慢慢吸氣',4],['停一下',2],['慢慢吐氣',6]],rounds:5,
  moves:[
    {k:'neck',t:'左右倒倒脖子',d:'肩膀放鬆，頭慢慢倒向一邊，再換另一邊'},
    {k:'shoulder',t:'聳肩再放下',d:'吸氣時肩膀往上提，吐氣時整個放掉'},
    {k:'arms',t:'雙手往上伸',d:'背坐直，雙手慢慢往天花板伸，再放下來'}],
  moveSec:20,_run:0};
const rxCalm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const RX_FIG=`<svg class="rx-fig" viewBox="0 0 200 190" aria-hidden="true"><path class="s" d="M66 186v-52M134 186v-52M60 134h80"/><g class="b"><path class="t" d="M76 134V96q0-20 24-20t24 20v38z"/><g class="al"><path class="l" d="M80 90 60 118"/><path class="l fl" d="M60 118l14 20"/></g><g class="ar"><path class="l" d="M120 90l20 28"/><path class="l fr" d="M140 118l-14 20"/></g><g class="hd"><path class="n" d="M100 78V66"/><circle cx="100" cy="50" r="18"/><path class="h" d="M82 50a18 18 0 0 1 36 0q-8-9-18-9T82 50z"/></g></g></svg>`;

function rxOpen(tab){RX._run++;
  modal(`<div class="rx" data-tab="${tab}"><img class="rx-bg" src="office/v2/rooms/lounge.webp" alt=""><div class="rx-in">
    <div class="rx-top"><div class="vo-seg" role="group" aria-label="舒壓方式">${RX.tabs.map(([k,l])=>`<button class="${k===tab?'on':''}" aria-pressed="${k===tab}" onclick="rxOpen('${k}')">${l}</button>`).join('')}</div><button class="rx-x" onclick="closeModal()" aria-label="關閉">✕</button></div>
    <div class="rx-body">${{breath:rxBreath,waves:rxWaves,stretch:rxStretch}[tab]()}</div></div></div>`,m=>m.querySelector('.modal').classList.add('vo-modal','rx-modal'))}

/* 逐格計時：換分頁、關掉視窗或按停止就自動結束 */
function rxLoop(fn,end){const id=++RX._run,t0=performance.now(),el=$('.rx');
  const f=()=>{if(id!==RX._run||!el||!el.isConnected)return;if(fn((performance.now()-t0)/1000)===false){RX._run++;end&&end();return}requestAnimationFrame(f)};f()}

/* ---------- 一分鐘呼吸 ---------- */
function rxBreath(){return`<div class="rx-ring"><i id="rxC"></i><b id="rxT" aria-live="polite">準備好就開始</b></div><p id="rxN">跟著圓圈，吸氣時變大、吐氣時變小</p><button class="btn pri" id="rxB" onclick="rxBreathGo()">開始</button>`}
function rxBreathGo(){const c=$('#rxC'),t=$('#rxT'),n=$('#rxN'),b=$('#rxB'),one=RX.beat.reduce((a,x)=>a+x[1],0),all=one*RX.rounds;
  b.textContent='停止';b.className='btn';b.onclick=()=>rxOpen('breath');let last='';
  rxLoop(s=>{if(s>=all)return false;let u=s%one,i=0;while(u>=RX.beat[i][1])u-=RX.beat[i++][1];const k=u/RX.beat[i][1],e=k*k*(3-2*k),v=i===0?e:i===1?1:1-e;
    if(!rxCalm())c.style.transform=`scale(${(.55+.45*v).toFixed(4)})`;if(last!==i+':'+Math.floor(s/one)){last=i+':'+Math.floor(s/one);t.textContent=RX.beat[i][0]}
    const w=`還有 ${Math.ceil(all-s)} 秒`;if(n.textContent!==w)n.textContent=w},
    ()=>{c.style.transform='';t.textContent='很好';n.textContent='肩膀放下來，再慢慢回到工作';b.textContent='再一次';b.className='btn pri';b.onclick=rxBreathGo})}

/* ---------- 伸展 ---------- */
function rxStretch(){return`<div id="rxF" class="rx-f">${RX_FIG}</div><b class="rx-h" id="rxT" aria-live="polite">坐著就能做的三個動作</b><p id="rxN">${RX.moves.map(m=>m.t).join('、')}，每個 ${RX.moveSec} 秒</p><div class="rx-bar"><i id="rxP"></i></div><div class="rx-b"><button class="btn pri" id="rxB" onclick="rxStretchGo(0)">開始</button></div><small>動作放慢，不舒服就停下來</small>`}
function rxStretchGo(from){const f=$('#rxF'),t=$('#rxT'),n=$('#rxN'),p=$('#rxP'),box=$('.rx-b'),M=RX.moves,all=(M.length-from)*RX.moveSec;let last=-1;
  rxLoop(s=>{if(s>=all)return false;const i=from+Math.floor(s/RX.moveSec),k=(s%RX.moveSec)/RX.moveSec;if(i!==last){last=i;f.className='rx-f '+M[i].k;t.textContent=`${i+1}／${M.length}　${M[i].t}`;n.textContent=M[i].d;
      box.innerHTML=`<button class="btn" onclick="rxOpen('stretch')">停止</button>${i<M.length-1?`<button class="btn" onclick="rxStretchGo(${i+1})">下一個</button>`:''}`}
    p.style.width=(k*100).toFixed(1)+'%'},
    ()=>{f.className='rx-f';t.textContent='做完了，舒服多了吧';n.textContent='喝口水，再回去忙';p.style.width='100%';box.innerHTML=`<button class="btn pri" onclick="rxStretchGo(0)">再一次</button>`})}

/* ---------- 海浪聲 ---------- */
const Waves={x:null,vol:.6,
  on(){return!!this.x},
  start(){if(this.x)return;const C=window.AudioContext||window.webkitAudioContext;if(!C)throw new Error('這個瀏覽器不支援播放');const c=new C(),out=c.createGain();out.gain.value=0;out.connect(c.destination);
    const n=c.sampleRate*6,buf=c.createBuffer(2,n,c.sampleRate);for(let ch=0;ch<2;ch++){const d=buf.getChannelData(ch);let b=0;for(let i=0;i<n;i++){b=(b+.03*(Math.random()*2-1))/1.03;d[i]=b*3.2+(Math.random()*2-1)*.05}
      for(let i=0,m=c.sampleRate/2;i<m;i++){const k=i/m;d[i]=d[i]*k+d[n-m+i|0]*(1-k)}} // 接頭淡化，循環時沒有喀聲
    const src=f=>{const s=c.createBufferSource();s.buffer=buf;s.loop=true;s.loopEnd=5.5;s.start(0,f);return s};
    /* 兩道不同節奏的浪，加上一層遠處的底噪 */
    for(const[at,hz,per,amp,base]of[[0,520,11,.5,.22],[2.1,900,7.3,.26,.06],[3.7,260,17,.3,.3]]){const s=src(at),lp=c.createBiquadFilter(),g=c.createGain(),o=c.createOscillator(),og=c.createGain();lp.type='lowpass';lp.frequency.value=hz;g.gain.value=base+amp/2;o.frequency.value=1/per;og.gain.value=amp/2;o.connect(og).connect(g.gain);
      const of=c.createGain();of.gain.value=hz*.45;o.connect(of).connect(lp.frequency);o.start();s.connect(lp).connect(g).connect(out)}
    this.x={c,out,off:setTimeout(()=>this.stop(),15*60e3)};c.resume&&c.resume();out.gain.linearRampToValueAtTime(this.vol,c.currentTime+2);this.paint()},
  set(v){this.vol=+v;if(this.x){const g=this.x.out.gain,t=this.x.c.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(this.vol,t,.15)}},
  stop(){const x=this.x;if(!x)return;this.x=null;clearTimeout(x.off);const t=x.c.currentTime;x.out.gain.cancelScheduledValues(t);x.out.gain.setTargetAtTime(0,t,.25);setTimeout(()=>x.c.close(),1500);this.paint()},
  toggle(){try{this.on()?this.stop():this.start()}catch(e){toast(e.message)}},
  /* 關掉視窗後繼續播，角落留一個停止鈕 */
  paint(){Bgm.mix();let c=$('#rxChip'); // 海浪聲開著時背景音樂變小聲，停了再恢復
    if(this.on()&&!c){c=document.createElement('button');c.id='rxChip';c.innerHTML='<i></i>海浪聲播放中<span>停止</span>';c.onclick=()=>this.stop();document.body.append(c)}else if(!this.on()&&c)c.remove();
    const b=$('#rxW');if(b){b.textContent=this.on()?'停止':'播放海浪聲';b.className='btn'+(this.on()?'':' pri');$('.rx-sea').classList.toggle('on',this.on());$('#rxN').textContent=this.on()?'關掉這個視窗也會繼續播，15 分鐘後自動停':'按下才會出聲，記得先看一下手機音量'}}};
function rxWaves(){const on=Waves.on();return`<div class="rx-sea${on?' on':''}" aria-hidden="true"><i></i><i></i><i></i></div><p id="rxN">${on?'關掉這個視窗也會繼續播，15 分鐘後自動停':'按下才會出聲，記得先看一下手機音量'}</p><button class="btn${on?'':' pri'}" id="rxW" onclick="Waves.toggle()">${on?'停止':'播放海浪聲'}</button><label class="rx-v">音量<input type="range" min="0" max="1" step="0.05" value="${Waves.vol}" oninput="Waves.set(this.value)"></label>`}
