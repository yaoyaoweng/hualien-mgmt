/* ========== 虛擬辦公室的背景音樂 ==========
   - 音樂是瀏覽器照樂譜即時演奏出來的，沒有音檔，也沒有授權問題：
     輕鋼琴、咖啡廳是這裡自己編的曲子；節日曲目只用年代久遠、著作權已屆滿的傳統曲（來源寫在 BGM_TUNES）。
   - 預設關閉。打開後記在個人設定（_prefs.voMusic／voMusicStyle／voMusicVol），只在虛擬辦公室裡播放，離開就淡出。
   - 每一段先在背景算好整段聲音再接著播，所以分頁切到後面也不會斷。 */
"use strict";
const BGM_SR=32000,BGM_TAIL=3.2;

/* ---------- 樂器：每個音先算出一小段聲音，重複使用 ---------- */
const BgmTone={c:{},hz:m=>440*2**((m-69)/12),
  get(k,m){const id=k+m;return this.c[id]||(this.c[id]=this[k](this.hz(m),m))},
  /* 多個泛音疊加：[倍率, 音量, 衰減秒數] */
  add(L,sec,att=.004){const n=sec*BGM_SR|0,o=new Float32Array(n);for(const[f,a,T]of L){if(f>BGM_SR*.45)continue;const w=2*Math.PI*f/BGM_SR,c=2*Math.cos(w),g=Math.exp(-6.9/(T*BGM_SR));let s1=Math.sin(-w),s2=Math.sin(-2*w),e=a;for(let i=0;i<n;i++){const s=c*s1-s2;s2=s1;s1=s;o[i]+=s*e;e*=g}}
    const A=att*BGM_SR|0,E=.06*BGM_SR|0;for(let i=0;i<A;i++)o[i]*=i/A;for(let i=0;i<E;i++)o[n-1-i]*=i/E;return o},
  thump(o,a,hz,ms){let y=0;const n=ms*BGM_SR/1000|0,k=1-Math.exp(-2*Math.PI*hz/BGM_SR);for(let i=0;i<n*4&&i<o.length;i++){y+=k*(Math.random()*2-1-y);o[i]+=y*a*Math.exp(-i/n)*Math.min(1,i/40)}return o},
  pno(f,m){const T=5.2*2**(-(m-55)/22),L=[];for(let n=1;n<=9;n++){const h=n*Math.sqrt(1+.00035*n*n),a=.5*n**-1.35*Math.exp(-n*(.16+Math.max(0,m-60)*.012));for(const d of[-.35,.35])L.push([f*h*2**(d/1200*(1+n*.2)),a*.5,T/(1+.42*(n-1))]);L.push([f*h,a*.35,T*.18])}return this.thump(this.add(L,Math.min(4.2,T*.8+.5),.005),.10,420,7)},
  ep(f){return this.add([[f,.5,3.2],[f*1.0012,.22,2.8],[f*2,.10,1.5],[f*3,.035,.8],[f*6.98,.022,.22],[f*14,.012,.09]],2.8,.006)},
  box(f){return this.add([[f,.42,2.6],[f*2.002,.13,1.3],[f*4.01,.09,.6],[f*6.7,.05,.25],[f*10.2,.02,.1]],2.6,.0015)},
  bass(f){return this.thump(this.add([[f,.75,1.5],[f*2,.28,.8],[f*3,.10,.4],[f*4,.04,.25]],1.7,.008),.10,300,10)},
  /* 撥弦 */
  pluck(f,sec,damp,bright,amp){const n=sec*BGM_SR|0,o=new Float32Array(n),P=BGM_SR/f,N=Math.floor(P-.5),fr=P-.5-N,b=new Float32Array(N+2);let y=0;for(let i=0;i<N;i++){y+=bright*(Math.random()*2-1-y);b[i]=y}let mean=0;for(let i=0;i<N;i++)mean+=b[i]/N;for(let i=0;i<N;i++)b[i]=(b[i]-mean)*(1-.5*Math.cos(2*Math.PI*i/N*3));
    const L=N+2;let i0=0,pv=0;b[N]=b[0];b[N+1]=b[1];const q=new Float32Array(L);q.set(b);for(let i=0;i<n;i++){const r1=(i0-N+2*L)%L,r2=(i0-N-1+2*L)%L;let s;if(i<N)s=b[i];else{const d=q[r1]*(1-fr)+q[r2]*fr;s=damp*.5*(d+pv);pv=d}q[i0]=s;o[i]=s*amp;i0=(i0+1)%L}
    let pk=0;for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(o[i]));const E=.08*BGM_SR|0;for(let i=0;i<n;i++)o[i]*=amp*.55/pk*(i>n-E?(n-i)/E:1);return o},
  gtr(f){return this.pluck(f,1.9,.9945,.32,.9)},
  zheng(f){return this.pluck(f,2.8,.9982,.62,.85)},
  /* 打擊 */
  noise(sec,dec,hp,lp,a){const n=sec*BGM_SR|0,o=new Float32Array(n);let x=0,y=0;const kh=1-Math.exp(-2*Math.PI*hp/BGM_SR),kl=1-Math.exp(-2*Math.PI*lp/BGM_SR);for(let i=0;i<n;i++){const r=Math.random()*2-1;x+=kh*(r-x);y+=kl*(r-x-y);o[i]=y*a*Math.exp(-i/(dec*BGM_SR))*Math.min(1,i/60)}return o},
  shk(){return this.noise(.12,.022,5200,11000,.5)},
  brush(){return this.noise(.35,.085,1800,6500,.42)},
  rim(){return this.thump(this.add([[1680,.24,.05],[2470,.12,.03],[520,.12,.04]],.12,.0008),.06,3000,3)},
  wood(f){return this.add([[f,.5,.11],[f*2.71,.16,.05],[f*5.1,.05,.02]],.2,.0008)},
  slb(){const L=[];for(let i=0;i<14;i++)L.push([4300+i*510+Math.random()*180,.05,.09+Math.random()*.12]);return this.add(L,.3,.002)},
  gong(){return this.add([[392,.3,1.5],[523*1.02,.22,1.1],[805,.15,.8],[1190,.10,.5],[1730,.06,.3]],1.6,.003)}};

/* ---------- 樂譜小工具 ---------- */
const BGM_N={C:0,D:2,E:4,F:5,G:7,A:9,B:11},bgmPc=s=>BGM_N[s[0]]+(s[1]==='#'?1:s[1]==='b'?-1:0);
/* 旋律：「E E G2 C'.5」＝音名、' 高八度、, 低八度、後面的數字是拍數（不寫就是一拍），R 是休止 */
const bgmMel=s=>{let t=0;return s.replace(/\|/g,' ').trim().split(/\s+/).map(k=>{const[,n,o,d]=/^(R|[A-G][#b]?)([',]*)([\d.]*)$/.exec(k),b=d?+d:1,r={t,b,m:n==='R'?null:60+bgmPc(n)+12*((o.match(/'/g)||[]).length-(o.match(/,/g)||[]).length)};t+=b;return r})};
const BGM_Q={'':[0,4,7],m:[0,3,7],7:[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],m9:[0,3,7,10,14],maj9:[0,4,7,11,14],9:[0,4,7,10,14],13:[0,4,10,14,21],m6:[0,3,7,9],sus:[0,5,7,10],'7b9':[0,4,7,10,13],m7b5:[0,3,6,10]};
const bgmCh=s=>{let t=0;return s.replace(/\|/g,' ').trim().split(/\s+/).map(k=>{const[,n,q,d]=/^([A-G][#b]?)(m7b5|maj7|maj9|m7|m9|m6|m|7b9|7|9|13|sus)?:([\d.]+)$/.exec(k),r={t,b:+d,r:bgmPc(n),q:BGM_Q[q||'']};t+=+d;return r})};
const bgmRnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/* 節日曲目：全部是著作權已屆滿的老曲子。bar＝一小節幾拍，key＝整首移調 */
const BGM_TUNES={
  jingle:{by:'Jingle Bells，J. Pierpont，1857',bpm:104,bar:4,bells:1,m:'E E E2 E E E2 E G C1.5 D.5 E4 F F F1.5 F.5 F E E E.5 E.5 E D D E D2 G2 E E E2 E E E2 E G C1.5 D.5 E4 F F F1.5 F.5 F E E E.5 E.5 G G F D C4',
    c:'C:4 C:4 C:4 C:4 F:4 C:4 D7:4 G7:4 C:4 C:4 C:4 C:4 F:4 C:4 G7:4 C:4'},
  silent:{by:'Silent Night，F. X. Gruber，1818',bpm:84,bar:3,m:"G1.5 A.5 G E3 G1.5 A.5 G E3 D'2 D' B3 C'2 C' G3 A2 A C'1.5 B.5 A G1.5 A.5 G E3 A2 A C'1.5 B.5 A G1.5 A.5 G E3 D'2 D' F'1.5 D'.5 B C'3 E'3 C'1.5 G.5 E G1.5 F.5 D C3 R3",
    c:'C:3 C:3 C:3 C:3 G7:3 G7:3 C:3 C:3 F:3 F:3 C:3 C:3 F:3 F:3 C:3 C:3 G7:3 G7:3 C:3 C:3 C:3 G7:3 C:3 C:3'},
  deck:{by:'Deck the Halls，威爾斯傳統曲，16 世紀',bpm:108,bar:4,bells:1,m:"G1.5 F.5 E D C D E C D.5 E.5 F.5 D.5 E1.5 D.5 C B, C2 G1.5 F.5 E D C D E C D.5 E.5 F.5 D.5 E1.5 D.5 C B, C2 D1.5 E.5 F D E1.5 F.5 G D E.5 F#.5 G A.5 B.5 C' B A G2 G1.5 F.5 E D C D E C A.5 A.5 A.5 A.5 G1.5 F.5 E D C2",
    c:'C:4 C:4 G7:2 C:2 G7:2 C:2 C:4 C:4 G7:2 C:2 G7:2 C:2 G7:4 C:2 G:2 C:2 G:2 D7:2 G7:2 C:4 C:4 F:2 C:2 G7:2 C:2'},
  wish:{by:'We Wish You a Merry Christmas，英格蘭傳統曲',bpm:126,bar:3,up:1,bells:1,m:"G C' C'.5 D'.5 C'.5 B.5 A A A D' D'.5 E'.5 D'.5 C'.5 B G G E' E'.5 F'.5 E'.5 D'.5 C' A G.5 G.5 A D' B C'2 G C' C' C' B2 B C' B A G2 D' E' D' C' G' G G.5 G.5 A D' B C'2",
    c:'C:3 F:3 D7:3 G:3 E7:3 Am:3 F:1 G7:2 C:3 C:3 G:3 D7:3 G:3 C:3 G7:3 F:1 G7:2 C:2'},
  auld:{by:'Auld Lang Syne，蘇格蘭傳統曲',bpm:84,bar:4,up:1,m:"G C1.5 C.5 C E D1.5 C.5 D E C1.5 C.5 E G A3 A G1.5 E.5 E C D1.5 C.5 D E.5 D.5 C1.5 A,.5 A, G, C3 A G1.5 E.5 E C D1.5 C.5 D A G1.5 E.5 E G A3 C' G1.5 E.5 E C D1.5 C.5 D E.5 D.5 C1.5 A,.5 A, G, C3",
    c:'C:4 G7:4 C:4 F:4 C:4 G7:4 F:2 G7:2 C:4 C:4 G7:4 C:4 F:4 C:4 G7:4 F:2 G7:2 C:3'},
  ode:{by:'快樂頌，貝多芬，1824',bpm:100,bar:4,m:'E E F G G F E D C C D E E1.5 D.5 D2 E E F G G F E D C C D E D1.5 C.5 C2 D D E C D E.5 F.5 E C D E.5 F.5 E D C D G,2 E E F G G F E D C C D E D1.5 C.5 C2',
    c:'C:4 G7:4 Am:4 C:2 G7:2 C:4 G7:4 Am:2 C:2 G7:2 C:2 G7:4 G7:2 C:2 E7:2 Am:2 D7:2 G7:2 C:4 G7:4 Am:2 C:2 G7:2 C:2'},
  jasmine:{by:'茉莉花，中國傳統民歌',bpm:76,bar:4,pent:1,m:"E1 E.5 G.5 A.5 C'.5 C'.5 A.5 G1 G.5 A.5 G2 E1 E.5 G.5 A.5 C'.5 C'.5 A.5 G1 G.5 A.5 G2 G1 G1 G1 E.5 G.5 A1 A1 G2 E1 D.5 E.5 G1 E.5 D.5 C1 C.5 D.5 C2 E.5 D.5 C.5 E.5 D1.5 E.5 G1 A.5 C'.5 G2 D.5 E.5 G.5 D.5 E.5 C.5 A,1 G,2 A,1 C1 D1.5 E.5 C.5 D.5 C.5 A,.5 G,3 R1",
    c:'C:4 C:4 Am:4 C:4 C:4 F:2 C:2 C:2 Am:2 C:4 G:4 C:4 G:2 Am:2 G:2 Am:2 G:2 Am:2 G:4'},
  canon:{by:'D 大調卡農，帕海貝爾，約 1680',bpm:66,bar:4,m:"E'2 D'2 C'2 B2 A2 G2 A2 B2 C'1 E'1 G'1 F'1 E'1 C'1 E'1 D'1 C'1 A1 C'1 G1 F1 A1 G1 B1 C'.5 G.5 C'.5 D'.5 B.5 G.5 B.5 D'.5 E'.5 C'.5 E'.5 G'.5 B.5 G.5 E'.5 D'.5 C'.5 A.5 C'.5 E'.5 G.5 E.5 C'.5 B.5 A.5 F.5 A.5 C'.5 B1 D'1",
    c:'C:2 G:2 Am:2 Em:2 F:2 C:2 F:2 G:2 C:2 G:2 Am:2 Em:2 F:2 C:2 F:2 G:2 C:2 G:2 Am:2 Em:2 F:2 C:2 F:2 G:2'},
  lullaby:{by:'搖籃曲，布拉姆斯，1868',bpm:76,bar:3,up:1,m:"E.5 E.5 G2 E.5 E.5 G2 E.5 G.5 C' B1.5 A.5 A G D.5 E.5 F D D.5 E.5 F2 D.5 F.5 B.5 A.5 G B C'2 C.5 C.5 C'2 A.5 F.5 G2 E.5 C.5 F G A G2 C.5 C.5 C'2 A.5 F.5 G2 E.5 C.5 F E D C2",
    c:'C:3 C:3 C:3 G7:3 G7:3 G7:3 G7:3 C:3 F:3 C:3 F:3 C:3 F:3 C:3 G7:3 C:2'},
  troll:{by:'山魔王的宮殿，葛利格，1875',bpm:96,bar:4,tip:1,m:"B,.5 C#.5 D.5 E.5 F#.5 D.5 F#1 F.5 C#.5 F1 E.5 C.5 E1 B,.5 C#.5 D.5 E.5 F#.5 D.5 F#.5 B.5 A.5 F#.5 D.5 F#.5 A2 F#.5 G#.5 A#.5 B.5 C#'.5 A#.5 C#'1 D'.5 A#.5 D'1 C#'.5 A#.5 C#'1 F#.5 G#.5 A#.5 B.5 C#'.5 A#.5 C#'1 D'.5 A#.5 D'1 C#'2 B,.5 C#.5 D.5 E.5 F#.5 D.5 F#1 F.5 C#.5 F1 E.5 C.5 E1 B,.5 C#.5 D.5 E.5 F#.5 D.5 F#.5 B.5 A.5 F#.5 D.5 F#.5 B2",
    c:'Bm:4 Bm:4 Bm:4 D:4 F#:4 F#:4 F#:4 F#:4 Bm:4 Bm:4 Bm:4 Bm:4'}};

/* ---------- 編曲：回傳 {len, ev:[時間, 樂器, 音高, 音量, 左右]} ---------- */
const BgmScore={
  /* 鋼琴的左手：把和弦拆開慢慢彈 */
  arp(E,c,q,bar,key,v,R){const root=36+((c.r+key)%12+12)%12+(((c.r+key)%12+12)%12<5?12:0),up=n=>{let m=48+((c.r+key+n)%12+12)%12;return m<52?m+12:m},P=[...new Set(c.q.map(up))].sort((a,b)=>a-b);
    E.push([c.t*q,'pno',root,v*1.0,-.15]);const pat=bar===3?[0,1,2,1,2,1]:[0,2,1,2,3,2,1,2];for(let i=1;i<c.b*2;i++){const m=i===2&&c.b>2?root+7+(root<43?0:0):P[pat[i%pat.length]%P.length];E.push([(c.t+i*.5)*q+R()*.012,'pno',m,v*(.46+.14*R())*(i%2?.86:1),-.12+.05*(i%3)])}},
  tune(id,R){const T=BGM_TUNES[id],q=60/T.bpm,E=[],key=[0,2,-2,3,-3][R()*5|0],M=bgmMel(T.m),C=bgmCh(T.c),up=T.up?1:0,intro=T.bar,off=(intro-(up?1:0))*q,beats=M[M.length-1].t+M[M.length-1].b;
    const lead=T.pent?'zheng':T.tip?'gtr':'box',sh=T.pent||T.tip?0:12;
    for(const n of M){if(n.m==null)continue;const t=off+n.t*q,ac=((n.t-up)%T.bar+T.bar)%T.bar===0?1:.84;E.push([t+R()*.008,lead,n.m+key+sh,(T.pent?.62:.40)*ac,.16]);if(!T.tip)E.push([t+.01+R()*.012,'pno',n.m+key,(T.pent?.26:.44)*ac,.08]);if(T.pent&&n.b>=1.5&&R()<.7)for(let k=1;k<n.b*4-1;k++)E.push([t+k*q/4,'zheng',n.m+key,.16*(1-k/(n.b*4)),.2])}
    const I={...C[0],t:0,b:T.bar};const L=[I,...C.map(c=>({...c,t:c.t+intro}))];
    for(const c of L){if(T.tip){for(let i=0;i<c.b;i++)E.push([(c.t+i)*q,'bass',36+((c.r+key+(i%2?7:0))%12+12)%12,.55,0],[(c.t+i+.5)*q,'gtr',55+((c.r+key+c.q[1+i%2])%12+12)%12,.22,-.3])}
      else if(T.pent){const r0=43+((c.r+key-7)%12+12)%12;for(let i=0;i<c.b;i+=2){[0,7,12,16-(c.q[1]===3?1:0)].forEach((d,k)=>E.push([(c.t+i+k*.5)*q,'pno',r0+d-(k?0:12),.34*(k?.7:1),-.15]))}}
      else this.arp(E,c,q,T.bar,key,.42,R)}
    const all=intro+beats-(up?1:0);if(T.bells)for(let i=0;i<all*2;i++)E.push([i*.5*q,'slb',0,(i%2?.13:.24)*(i<4?.5:1),.35]);
    return{len:Math.ceil((all+1)/T.bar)*T.bar*q,ev:E,name:T.by}},
  /* 輕鋼琴：慢板，和弦進行固定幾組，旋律用同一個動機變化 */
  piano(R){const q=60/(62+R()*8),E=[],key=[0,2,-2,-4,3,5][R()*6|0],P=['C:4 Am7:4 F:4 G:4 Em7:4 Am7:4 Dm7:4 Gsus:4','F:4 G:4 Em7:4 Am7:4 Dm7:4 G7:4 Cmaj7:4 C:4','Cmaj7:4 Em7:4 Fmaj7:4 Fm6:4 Cmaj7:4 Am7:4 Dm7:4 Gsus:4','Am7:4 Fmaj7:4 C:4 G:4 Am7:4 Fmaj7:4 Dm7:4 Gsus:4'],a=R()*4|0,b=(a+1+(R()*3|0))%4,C=bgmCh(P[a]+' '+P[b]+' '+P[a]);for(const c of C)this.arp(E,c,q,4,key,.40,R);
    const RY=[[1.5,.5,1,1],[1,1,2],[.5,.5,1,2],[2,1,1],[3,1],[1,.5,.5,2]],mot=[RY[R()*6|0],RY[R()*6|0]],PEN=[0,2,4,7,9];let cur=76;const near=(m,L)=>L.reduce((x,y)=>Math.abs(y-m)<Math.abs(x-m)?y:x);
    C.forEach((c,i)=>{const ph=i%4;if(i<1||ph===3&&R()<.75){if(ph===3&&R()<.6){const m=near(cur,c.q.flatMap(n=>[60,72].map(o=>o+(c.r+n)%12)));E.push([c.t*q,'pno',m+key,.52,.12])}return}
      let t=c.t+(i%8===1?1:0);const ry=mot[(i>>2)%2===0?i%2:1-i%2];for(const d of ry){if(t>=c.t+4)break;const strong=(t-c.t)%2===0,set=(strong?c.q.slice(0,3).map(n=>(c.r+n)%12):PEN),L=set.flatMap(n=>[60,72,84].map(o=>o+n)).filter(m=>m>=67&&m<=86),want=cur+[-3,-2,2,3,-5,4][R()*6|0]+(cur>81?-3:cur<70?3:0);cur=near(want,L);E.push([t*q+R()*.018,'pno',cur+key,(strong?.60:.48)*(1+.12*Math.sin(i*.8)),.14]);if(strong&&d>=2&&R()<.35)E.push([t*q+.02,'pno',near(cur-4,L.filter(m=>m<cur-2).length?L.filter(m=>m<cur-2):L)+key,.30,.05]);t+=d}});
    return{len:C.length*4*q,ev:E,name:'輕鋼琴'}},
  /* 咖啡廳：輕巴薩諾瓦，木吉他、低音、沙鈴，電鋼琴偶爾帶旋律 */
  cafe(R){const q=60/(106+R()*10),E=[],key=[0,-2,3,5,-4][R()*5|0],F=['Dm9:4 G13:4 Cmaj9:4 A7b9:4 Dm9:4 G13:4 Cmaj9:4 C9:4','Fmaj7:4 Fm6:4 Em7:4 A7b9:4 Dm9:4 G13:4 Cmaj9:4 A7b9:4','Cmaj9:4 Cmaj9:4 D9:4 D9:4 Dm9:4 G13:4 Cmaj9:4 G13:4'],a=R()*3|0,C=bgmCh([F[a],F[(a+1)%3],F[a],F[(a+2)%3]].join(' ')),G=[[0,1.5,3],[.5,2,3.5]],sw=t=>t+(t%1===.5?.06:0);
    let cur=74;C.forEach((c,i)=>{const r=33+((c.r+key-9)%12+12)%12;E.push([c.t*q,'bass',r,.62,0],[(c.t+1.5)*q,'bass',r+7,.36,0],[(c.t+2)*q,'bass',r+7,.52,0],[(c.t+3.5)*q,'bass',r,.32,0]);
      const V=c.q.slice(1).map(n=>{let m=55+((c.r+key+n-7)%12+12)%12;return m}).sort((x,y)=>x-y).slice(0,4);for(const g of G[i%2])V.forEach((m,k)=>E.push([(c.t+sw(g))*q+k*.009,'gtr',m,(g%1?.30:.36)*(.9+.2*R()),-.28]));
      for(let k=0;k<8;k++)E.push([(c.t+sw(k*.5))*q,'shk',0,k%2?.11:.17,.38]);for(const g of i%2?[1,2.5]:[0,1.5,3])E.push([(c.t+g)*q,'rim',0,.17,-.4]);E.push([(c.t+1)*q,'brush',0,.12,.2],[(c.t+3)*q,'brush',0,.14,.2]);
      if(i<2||i%4===3||i>=16&&i<18)return;let t=c.t+[.5,1,0][R()*3|0];const L=c.q.flatMap(n=>[60,72].map(o=>o+(c.r+n)%12)).concat([0,2,4,7,9].flatMap(n=>[60,72].map(o=>o+n))).filter(m=>m>=65&&m<=83).sort((x,y)=>x-y);while(t<c.t+3.5){const d=[.5,1,1.5,.5,2][R()*5|0];const w=cur+[-2,-3,2,3,-4,5][R()*6|0]+(cur>79?-4:cur<68?4:0);cur=L.reduce((x,y)=>Math.abs(y-w)<Math.abs(x-w)?y:x);if(R()<.86)E.push([sw(t)*q,'ep',cur+key,.36+.12*R(),.18]);t+=d}});
    return{len:C.length*4*q,ev:E,name:'咖啡廳'}},
  /* 過年、端午：自己編的五聲音階快板，古箏加木魚小鑼 */
  lively(R){const q=60/112,E=[],key=[0,2,-3,5][R()*4|0],A=["G.5 A.5 C' A.5 G.5 E D.5 E.5 G E.5 D.5 C","E.5 G.5 A G.5 E.5 D C.5 D.5 E D2","C'.5 A.5 G A.5 C'.5 D' C'.5 A.5 G E2","G.5 E.5 D E.5 G.5 A G.5 E.5 D C2"],B=["A A.5 G.5 A C' G G.5 E.5 G2","E E.5 D.5 E G D D.5 C.5 D2"],S=[A[0],A[1],A[0],A[3],B[0],B[1],A[2],A[3],A[0],A[1],A[2],A[3]],M=bgmMel(S.join(' ')),C=bgmCh('C:4 Am:4 G:4 G:4 C:4 Am:4 F:2 G:2 C:4 F:4 C:4 C:4 G:4 Am:4 C:4 F:2 G:2 C:4 C:4 Am:4 G:4 G:4 Am:4 C:4 F:2 G:2 C:4');
    for(const n of M){if(n.m==null)continue;const t=(n.t+4)*q;E.push([t+R()*.006,'zheng',n.m+key+(R()<.0?12:0),n.t%2===0?.62:.5,.12],[t+.006,'box',n.m+key+12,.14,.25]);if(n.b>=2)for(let k=1;k<6;k++)E.push([t+k*q/4,'zheng',n.m+key,.2*(1-k/7),.2])}
    for(const c of[{t:-4,b:4,r:0,q:[0,4,7]},...C]){const r=36+((c.r+key)%12+12)%12;for(let i=0;i<c.b;i++){E.push([(c.t+4+i)*q,'bass',i%2?r+7-(r>43?12:0):r,.42,0],[(c.t+4+i+.5)*q,'gtr',60+((c.r+key+c.q[1+i%2])%12+12)%12-(((c.r+key+c.q[1+i%2])%12+12)%12>6?12:0),.26,-.25])}}
    const all=M[M.length-1].t+M[M.length-1].b+4;for(let i=0;i<all;i++){E.push([i*q,'wood',i%4===0?79:76,.16,-.35]);if(i%2)E.push([(i+.5)*q,'wood',76,.10,-.35]);if(i%16===0)E.push([i*q,'gong',0,.13,.3])}
    return{len:all*q,ev:E,name:'五聲快板'}}};
const BGM_FEST={xmas:['jingle','silent','deck','wish'],newyear:['auld','ode'],cny:['lively','jasmine','lively'],valentine:['canon','piano'],mother:['lullaby','canon'],dragon:['lively','jasmine'],father:['ode','canon'],moon:['jasmine','piano'],halloween:['troll','cafe']};

/* ---------- 把樂譜算成一整段聲音（在瀏覽器背景執行，不卡畫面） ---------- */
async function bgmRender(S){const O=window.OfflineAudioContext||window.webkitOfflineAudioContext,n=Math.ceil((S.len+BGM_TAIL)*BGM_SR),c=new O(2,n,BGM_SR),dry=c.createGain(),wet=c.createGain(),cv=c.createConvolver(),out=c.createBiquadFilter();
  out.type='lowpass';out.frequency.value=9000;out.Q.value=.3;out.connect(c.destination);dry.connect(out);wet.gain.value=.55;wet.connect(cv);cv.connect(out);
  const m=1.9*BGM_SR|0,ir=c.createBuffer(2,m,BGM_SR);for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let y=0;for(let i=0;i<m;i++){const k=.10+.42*Math.exp(-i/m*3.2);y+=k*(Math.random()*2-1-y);d[i]=y*Math.exp(-i/m*5.4)*Math.min(1,i/500)}}cv.buffer=ir;
  const B={},bus={};let last=performance.now();
  for(const[t,k,p,v,pan]of S.ev){if(t>=S.len+BGM_TAIL)continue;const id=k+p;if(!B[id]){const a=k==='wood'?BgmTone.get(k,p):BgmTone.get(k,p||60);const b=c.createBuffer(1,a.length,BGM_SR);b.getChannelData(0).set(a);B[id]=b;if(performance.now()-last>14){await new Promise(z=>setTimeout(z));last=performance.now()}}
    const pk=(pan*10|0);if(!bus[pk]){const g=c.createGain();if(c.createStereoPanner){const s=c.createStereoPanner();s.pan.value=pan;g.connect(s);s.connect(dry);s.connect(wet)}else{g.connect(dry);g.connect(wet)}bus[pk]=g}
    const s=c.createBufferSource(),g=c.createGain();s.buffer=B[id];g.gain.value=v;s.connect(g);g.connect(bus[pk]);s.start(Math.max(0,t))}
  const r=await new Promise((ok,no)=>{c.oncomplete=e=>ok(e.renderedBuffer);const p=c.startRendering();p&&p.catch&&p.catch(no)});
  /* 每一段調到差不多大聲，最大聲也不會破音 */
  const a=r.getChannelData(0),b=r.getChannelData(1);let sq=0,pk=0;for(let i=0;i<n;i++){sq+=a[i]*a[i]+b[i]*b[i];pk=Math.max(pk,Math.abs(a[i]),Math.abs(b[i]))}const g=Math.min(.082/Math.sqrt(sq/2/n),.86/pk);for(let i=0;i<n;i++){a[i]*=g;b[i]*=g}return r}

/* ---------- 播放 ---------- */
const Bgm={c:null,out:null,want:false,run:0,no:0,now:'',next:0,busy:false,
  pref(){const p=Prefs.get('_prefs')||{};return{on:!!p.voMusic,style:['auto','piano','cafe'].includes(p.voMusicStyle)?p.voMusicStyle:'auto',vol:p.voMusicVol>=0?+p.voMusicVol:.5}},
  save(o){Prefs.put('_prefs',{...(Prefs.get('_prefs')||{}),...o}).catch(()=>{})},
  can:()=>!!(window.AudioContext||window.webkitAudioContext)&&!!(window.OfflineAudioContext||window.webkitOfflineAudioContext),
  level(){return this.want?this.pref().vol**1.6*1.9*(Waves.on()?.3:1):0},
  mix(s=.5){if(!this.c)return;const g=this.out.gain,t=this.c.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(this.level(),t,s)},
  list(){const s=this.pref().style;return s!=='auto'?[s]:BGM_FEST[Fest.id()]||['piano','cafe']},
  score(seed){const L=this.list(),k=L[this.no++%L.length],R=bgmRnd(seed);return BgmScore[k]?BgmScore[k](R):BgmScore.tune(k,R)},
  /* 一段接一段：這一段播到一半時先算好下一段，時間到準時接上 */
  async feed(){const id=this.run;if(this.busy)return;this.busy=true;try{const S=this.score(Date.now()&0x7fffffff),b=await bgmRender(S);if(id!==this.run||!this.c)return;const c=this.c,s=c.createBufferSource(),g=c.createGain(),at=Math.max(c.currentTime+.08,this.next);s.buffer=b;s.connect(g);g.connect(this.out);s.start(at);this.next=at+S.len;this.src=(this.src||[]).filter(x=>x.end>c.currentTime);this.src.push({s,g,end:at+S.len+BGM_TAIL});this.now=S.name;if(this.src.length===1)this.paint();
      const w=c.createBufferSource();w.buffer=c.createBuffer(1,8,BGM_SR);w.connect(this.out);w.onended=()=>{if(id===this.run)this.feed()};w.start(at+S.len*.4)}
    catch(e){console.warn('背景音樂產生失敗',e);this.want=false;toast('這台裝置放不出背景音樂')}finally{this.busy=false;if(id!==this.run&&this.want&&this.c)this.feed()}},
  start(){if(!this.can())return toast('這個瀏覽器不支援播放音樂');this.want=true;this.fest=Fest.id();if(!this.c){const C=window.AudioContext||window.webkitAudioContext;this.c=new C();this.out=this.c.createGain();this.out.gain.value=0;this.out.connect(this.c.destination)}
    clearTimeout(this.off);this.c.resume&&this.c.resume();this.mix(.8);if(!this.next||this.next<this.c.currentTime)this.restart()},
  restart(){this.run++;const t=this.c.currentTime;for(const x of this.src||[]){x.g.gain.setTargetAtTime(0,t,.25);try{x.s.stop(t+1.5)}catch(e){}}this.src=[];this.next=0;this.no=0;this.feed()},
  pause(){this.want=false;if(!this.c)return;this.mix(.3);clearTimeout(this.off);this.off=setTimeout(()=>{if(!this.want&&this.c)this.c.suspend()},1600)},
  toggle(){const on=!this.pref().on;this.save({voMusic:on});on?this.start():this.pause();this.paint()},
  style(k){this.save({voMusicStyle:k});if(this.want)this.restart();this.paint()},
  vol(v){this.save({voMusicVol:+v});this.mix(.1)},
  bar(){if(!this.can())return'';const p=this.pref(),f=Fest.now();return`<div class="vo-seg vo-bgm" role="group" aria-label="背景音樂"><button class="${p.on?'on':''}" aria-pressed="${p.on}" onclick="Bgm.toggle()">♪ ${p.on&&this.want&&!(this.src||[]).length?'準備中':'音樂'+(p.on?'開':'關')}</button>${p.on?`<select aria-label="曲風" onchange="Bgm.style(this.value)">${[['auto',f?'自動（'+f.name+'）':'自動'],['piano','輕鋼琴'],['cafe','咖啡廳']].map(([k,l])=>`<option value="${k}"${p.style===k?' selected':''}>${esc(l)}</option>`).join('')}</select><input type="range" min="0" max="1" step=".05" value="${p.vol}" aria-label="音量" oninput="Bgm.vol(this.value)">`:''}</div>`},
  paint(){const e=$('.vo-bgm');if(e)e.outerHTML=this.bar()},
  /* 每次換頁都會叫一次：在辦公室就播，離開就淡出。瀏覽器規定要先點過畫面才能出聲，所以重新整理後會等第一下點擊 */
  sync(){const p=this.pref(),f=Fest.id();if(R!=='office'||!p.on){if(this.want)this.pause();return}if(this.want){if(this.fest!==f&&p.style==='auto')this.restart();this.fest=f;return}this.fest=f;if(this.c||navigator.userActivation&&navigator.userActivation.hasBeenActive)return this.start();
    if(this.wait)return;this.wait=1;const go=()=>{removeEventListener('pointerup',go,true);removeEventListener('keydown',go,true);this.wait=0;if(R==='office'&&this.pref().on&&!this.want)this.start()};addEventListener('pointerup',go,true);addEventListener('keydown',go,true)}};
