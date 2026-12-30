/* 3D 虛擬辦公室：四個時段的光線（晨間、日間、夕陽、夜間）加上窗外天氣，切換時平滑過渡 */
import * as T from './three.office.min.js';
import {WX,makeRain} from './sky.js';
const P={
  morning:{sun:'#ffdcae',si:2.7,dir:[-17,17,-3],sky:'#e8f0f6',gnd:'#b89f7e',hi:.7,env:.32,top:'#7fb4dd',mid:'#cfe3ee',low:'#ffe6c8',fog:'#e6e4d8',sea:'#3d9ab5',lamp:.75,pool:.12,halo:.16,city:0,star:0,exp:1},
  day:{sun:'#fff4e2',si:3.3,dir:[-13,21,9],sky:'#dcebf7',gnd:'#a8937a',hi:.72,env:.36,top:'#4f9ddb',mid:'#a9d5f0',low:'#e4f2f8',fog:'#cfe5ee',sea:'#2f93b8',lamp:.72,pool:.07,halo:.09,city:0,star:0,exp:1},
  sunset:{sun:'#ff9a52',si:3,dir:[18,11,4],sky:'#ffd9bd',gnd:'#8d6a58',hi:.72,env:.32,top:'#5a6fa8',mid:'#f3a883',low:'#ffcf94',fog:'#eeb491',sea:'#8f8198',lamp:1.15,pool:.3,halo:.34,city:.55,star:0,exp:1.02},
  night:{sun:'#9dbbf0',si:.85,dir:[-12,20,6],sky:'#4a608f',gnd:'#33261d',hi:.46,env:.11,top:'#070f24',mid:'#132446',low:'#2b3f66',fog:'#15233f',sea:'#12294a',lamp:1.7,pool:.4,halo:.5,city:1,star:1,exp:1.12},
};
export function makeLights(scene,renderer,world,{lite=false}={}){
  const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(new T.RoomEnvironment(),.04).texture;pm.dispose();
  const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();scene.add(hemi,sun,sun.target);sun.castShadow=true;
  sun.shadow.mapSize.set(lite?1024:2048,lite?1024:2048);Object.assign(sun.shadow.camera,{left:-21,right:21,top:17,bottom:-17,near:4,far:64});sun.shadow.bias=-.0006;sun.shadow.normalBias=.035;sun.shadow.radius=lite?2:3.5;
  // 夜晚與黃昏真正會照亮東西的暖光（不投影，省效能）
  const pts=(lite?[[1.5,3.2,1.2,30],[0,3,9.4,24]]:[[1.5,3.2,1.2,30],[0,3,9.4,24],[-4,3,-7.6,20],[4,3,-7.6,20],[-11.3,2.8,-1.8,20],[-11.3,2.8,4.2,20],[11.3,2.8,-1,20],[11.3,2.8,4.6,20]]).map(([x,y,z,i])=>{const l=new T.PointLight('#ffbf7e',0,11,1.6);l.position.set(x,y,z);l.userData.i=i;scene.add(l);return l});
  scene.fog=new T.Fog('#fff',60,230);
  const col=k=>new T.Color(k),cur={},to={};const C=['sun','sky','gnd','top','mid','low','fog','sea'],N=['si','hi','env','lamp','pool','halo','city','star','exp','cl','fn','ff'];let left=0,wx='',far=0;const rain=makeRain(scene,{lite}),_g=new T.Color();
  const load=(o,p)=>{const v=P[p];C.forEach(k=>o[k]=col(v[k]));N.forEach(k=>o[k]=v[k]);o.dir=new T.Vector3(...v.dir);o.cl=0;o.fn=60;o.ff=230;
    const q=WX[wx];if(!q)return;for(const k of['top','mid','low','fog','sea','sky','sun']){const c=o[k],l=(c.r*.3+c.g*.5+c.b*.2)*(k==='sky'||k==='sun'?1:q.b),b=k==='sun'||k==='sky'?q.g*.6:k==='sea'?q.g*.7:q.g;c.lerp(_g.setRGB(l*.94,l,l*1.07),b)}
    o.si*=q.sun;o.hi*=q.hi;o.cl=q.cl;o.fn=q.fn;o.ff=q.ff;o.star*=1-q.cl;if(p!=='night')o.lamp=Math.max(o.lamp,q.lamp)};
  const fog=()=>{const s=wx?far:0;scene.fog.near=cur.fn+s;scene.fog.far=cur.ff+s};
  const apply=()=>{const u=world.sky.uniforms;sun.color.copy(cur.sun);sun.intensity=cur.si;sun.position.copy(cur.dir).normalize().multiplyScalar(34);hemi.color.copy(cur.sky);hemi.groundColor.copy(cur.gnd);hemi.intensity=cur.hi;scene.environmentIntensity=cur.env;
    u.top.value.copy(cur.top);u.mid.value.copy(cur.mid);u.low.value.copy(cur.low);u.star.value=cur.star;u.cl.value=cur.cl;fog();scene.fog.color.copy(cur.fog);world.sea.color.copy(cur.sea);world.mats.glow.color.setScalar(cur.lamp);world.mats.pool.opacity=cur.pool;world.halo.uniforms.k.value=cur.halo;world.city.opacity=cur.city;renderer.toneMappingExposure=cur.exp;
    const w=Math.max(0,(cur.lamp-.9)/.8);pts.forEach(l=>{l.intensity=l.userData.i*w;l.visible=w>.01})};
  let name='';const wet=()=>{const q=WX[wx];rain.set(q?q.n:0,name==='night'?.3:name==='sunset'?.5:.62)};
  return{sun,rain,
    /* 鏡頭拉遠時（手機直向）霧跟著往後退，辦公室才不會被霧蓋住 */
    far(d){d=Math.max(0,d-34);if(Math.abs(d-far)>.5){far=d;if(name)fog()}},
    set(p,now,w=wx){if(!P[p]||p===name&&w===wx)return;const first=!name;name=p;wx=w;wet();load(to,p);if(first||now){load(cur,p);left=0;apply()}else left=1.6},
    tick(dt){if(left<=0)return false;const k=Math.min(1,dt/left*1.7);left-=dt;if(left<=0){load(cur,name)}else{C.forEach(c=>cur[c].lerp(to[c],k));N.forEach(n=>cur[n]+=(to[n]-cur[n])*k);cur.dir.lerp(to.dir,k)}apply();return true}};
}
