/* 3D 虛擬辦公室的窗外天氣：雨絲與各種天氣的光線調整。
   雨只下在建築外圍（後方與左右庭園），不會下到沒有屋頂的室內。種類由 weather.js 的 Wx.kind() 決定。 */
import * as T from './three.office.min.js';
/* cl 雲量、g 顏色變灰的比例、b 天空亮度、sun 陽光、hi 環境光、fn／ff 霧從多遠開始與多遠全白、lamp 室內燈至少多亮、n 雨量 */
export const WX={
  cloud:{cl:.5,g:.1,b:1,sun:.88,hi:1,fn:60,ff:230,lamp:0,n:0},
  overcast:{cl:.95,g:.72,b:.95,sun:.42,hi:1.12,fn:52,ff:200,lamp:.9,n:0},
  fog:{cl:.9,g:.85,b:1.08,sun:.34,hi:1.18,fn:30,ff:84,lamp:1,n:0},
  drizzle:{cl:.95,g:.75,b:.86,sun:.34,hi:1.05,fn:48,ff:180,lamp:1,n:.35},
  rain:{cl:1,g:.82,b:.74,sun:.24,hi:1,fn:44,ff:160,lamp:1.05,n:.7},
  heavy:{cl:1,g:.88,b:.6,sun:.15,hi:.9,fn:40,ff:135,lamp:1.15,n:1},
};WX.thunder=WX.heavy;
export function makeRain(scene,{lite=false}={}){
  const N=lite?1100:2600,H=15,base=new Float32Array(N*12),cn=new Float32Array(N*8),ix=[];
  for(let i=0;i<N;i++){let x,z;do{x=(Math.random()*2-1)*27;z=-25+Math.random()*44}while(Math.abs(x)<16.6&&z>-11.4);const y=Math.random()*H;
    for(let k=0;k<4;k++){base.set([x,y,z],(i*4+k)*3);cn.set([k&1?1:-1,k>>1],(i*4+k)*2)}ix.push(i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(base,3));g.setAttribute('cn',new T.BufferAttribute(cn,2));g.setIndex(ix);
  const u={t:{value:0},k:{value:0}};
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:u,
    vertexShader:`attribute vec2 cn;uniform float t;varying float a;void main(){float r=fract(position.x*7.3+position.z*3.1);vec3 d=normalize(vec3(-.13,-1.,.03));float y=mod(position.y-t*(13.+r*4.),${H.toFixed(1)})-.8;vec3 p=vec3(position.x-(y-7.)*.13*-1.,y,position.z);vec3 s=normalize(cross(d,cameraPosition-p));p+=-d*cn.y*(.55+r*.5)+s*cn.x*.013;a=(1.-cn.y)*.7+.3;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:'varying float a;uniform float k;void main(){gl_FragColor=vec4(.88,.93,.98,a*k);}'});
  const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=8;o.visible=false;scene.add(o);
  return{set(n,k){o.visible=n>0;g.setDrawRange(0,Math.round(N*n)*6);u.k.value=k},tick(t){u.t.value=t%600}};
}
