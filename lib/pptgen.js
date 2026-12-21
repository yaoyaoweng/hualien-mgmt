/* 頒獎簡報產生器：以空白 16:9 範本（lib/ppt-tpl.js）加上投影片，輸出 .pptx */
(function(){
"use strict";
const IN=914400,W=12192000,H=6858000;
const C={bur:'793E49',bur2:'5E2F38',gold:'C9A96E',gold2:'B3A18B',cream:'F7F3EC',ink:'34332F',white:'FFFFFF',mute:'8A8178'};
const X=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const E=v=>Math.round(v*IN);
const FONT='Microsoft JhengHei';
function run(p){return`<a:r><a:rPr lang="zh-TW" altLang="en-US" sz="${Math.round((p.sz||18)*100)}"${p.b?' b="1"':''}${p.sp?` spc="${p.sp}"`:''} dirty="0"><a:solidFill><a:srgbClr val="${p.color||C.ink}"/></a:solidFill><a:latin typeface="${FONT}"/><a:ea typeface="${FONT}"/><a:cs typeface="${FONT}"/></a:rPr><a:t>${X(p.t)}</a:t></a:r>`}
function paras(ps,algn){return ps.map(p=>`<a:p><a:pPr algn="${p.align||algn||'ctr'}"><a:lnSpc><a:spcPct val="${p.ls||100000}"/></a:lnSpc>${p.before?`<a:spcBef><a:spcPts val="${p.before*100}"/></a:spcBef>`:''}</a:pPr>${(p.runs||[p]).map(run).join('')}</a:p>`).join('')}
let sid=2;
function sp(x,y,w,h,o={}){const id=sid++;const geom=o.geom||'rect';
  const fill=o.fill?`<a:solidFill><a:srgbClr val="${o.fill}"${o.alpha?`><a:alpha val="${o.alpha}"/></a:srgbClr>`:'/>'}</a:solidFill>`:'<a:noFill/>';
  const ln=o.line?`<a:ln w="${Math.round((o.lw||1)*12700)}"><a:solidFill><a:srgbClr val="${o.line}"/></a:solidFill></a:ln>`:'<a:ln><a:noFill/></a:ln>';
  const adj=geom==='roundRect'?`<a:avLst><a:gd name="adj" fmla="val ${o.adj||12000}"/></a:avLst>`:'<a:avLst/>';
  const body=o.text?`<p:txBody><a:bodyPr wrap="square" lIns="${E(o.pad??0.1)}" rIns="${E(o.pad??0.1)}" tIns="${E(0.05)}" bIns="${E(0.05)}" anchor="${o.anchor||'ctr'}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paras(o.text,o.align)}</p:txBody>`:`<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="zh-TW"/></a:p></p:txBody>`;
  return`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${o.name||'Shape '+id}"/><p:cNvSpPr${o.text?' txBox="1"':''}/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${E(x)}" y="${E(y)}"/><a:ext cx="${E(w)}" cy="${E(h)}"/></a:xfrm><a:prstGeom prst="${geom}">${adj}</a:prstGeom>${fill}${ln}</p:spPr>${body}</p:sp>`}
function pic(rid,x,y,w,h){const id=sid++;return`<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Logo"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${E(x)}" y="${E(y)}"/><a:ext cx="${E(w)}" cy="${E(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`}
function slide(bg,shapes){sid=2;return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${bg}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${(typeof shapes==='function'?shapes():shapes).join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`}
const SW=13.333,SH=7.5;
const logoW=1.9,logoH=logoW*137/360;
function header(title,sub){return[sp(0,0,SW,0.12,{fill:C.bur}),pic('rIdLogo',0.6,0.42,logoW,logoH),
  sp(2.8,0.38,7.7,0.9,{text:[{t:title,sz:34,b:1,color:C.bur,sp:300}],align:'ctr'}),
  sp(2.8,1.18,7.7,0.45,{text:[{t:sub,sz:14,color:C.mute,sp:200}],align:'ctr'}),
  sp(5.67,1.72,2,0.03,{fill:C.gold})]}
function footer(t){return[sp(0,SH-0.5,SW,0.5,{fill:C.bur,text:[{t,sz:11,color:C.gold,sp:300}]})]}
/* 三個名次的頒獎台：中間第一名最高 */
function podium(items,label){const order=[1,0,2];const cols=[1.4,4.97,8.53];const bw=3.4;const hs=[3.55,2.85,2.45];const R=[];
  order.forEach((ri,ci)=>{const it=items[ri];if(!it)return;const h=hs[ri];const x=cols[ci],y=SH-0.5-h;
    R.push(sp(x,y,bw,h,{fill:ri===0?C.bur:C.white,line:ri===0?null:C.gold2,lw:1.25,geom:'roundRect',adj:6000}));
    R.push(sp(x+bw/2-0.45,y-0.45,0.9,0.9,{geom:'ellipse',fill:ri===0?C.gold:ri===1?'A9A9A9':'B08D57',line:C.white,lw:3,text:[{t:String(ri+1),sz:28,b:1,color:C.white}]}));
    R.push(sp(x+0.15,y+0.6,bw-0.3,0.85,{text:[{t:it.n||'—',sz:it.n&&it.n.length>6?24:30,b:1,color:ri===0?C.white:C.ink}]}));
    if(it.sub)R.push(sp(x+0.15,y+1.42,bw-0.3,0.45,{text:[{t:it.sub,sz:15,color:ri===0?C.gold:C.mute}]}));
    if(it.s)R.push(sp(x+0.4,y+1.95,bw-0.8,0.55,{geom:'roundRect',adj:50000,fill:ri===0?C.bur2:C.cream,text:[{t:it.s,sz:16,b:1,color:ri===0?C.gold:C.bur}]}))});
  return R}
function kings(K){const n=K.length;const bw=3.5,gap=0.5;const x0=(SW-(n*bw+(n-1)*gap))/2;const R=[];
  K.forEach((k,i)=>{const x=x0+i*(bw+gap),y=2.35;R.push(sp(x,y,bw,3.9,{fill:C.white,line:C.gold2,lw:1.25,geom:'roundRect',adj:6000}));
    R.push(sp(x,y,bw,0.9,{fill:C.bur,geom:'roundRect',adj:20000,text:[{t:'👑 '+k.t,sz:22,b:1,color:C.gold,sp:200}]}));
    R.push(sp(x+0.2,y+1.3,bw-0.4,0.9,{text:[{t:k.n,sz:32,b:1,color:C.ink}]}));
    if(k.sub)R.push(sp(x+0.2,y+2.15,bw-0.4,0.45,{text:[{t:k.sub,sz:15,color:C.mute}]}));
    if(k.s)R.push(sp(x+0.5,y+2.8,bw-1,0.6,{geom:'roundRect',adj:50000,fill:C.cream,text:[{t:k.s,sz:17,b:1,color:C.bur}]}))});return R}
function spotlight(a,mo){return[sp(SW/2-2.9,0.75,5.8,5.8,{geom:'ellipse',line:C.gold,lw:1.5}),sp(SW/2-2.6,1.05,5.2,5.2,{geom:'ellipse',line:'8F5A63',lw:0.75}),
  sp(0,1.45,SW,0.6,{text:[{t:`${mo} 月　${a.t}`,sz:22,b:1,color:C.gold,sp:600}]}),
  sp(0.8,2.35,SW-1.6,1.6,{text:[{t:a.n,sz:a.n.length>8?54:72,b:1,color:C.white,sp:200}]}),
  ...(a.sub?[sp(0,3.95,SW,0.6,{text:[{t:a.sub,sz:22,color:'E9D9C2'}]})]:[]),
  ...(a.s?[sp(SW/2-2,4.75,4,0.7,{geom:'roundRect',adj:50000,fill:C.gold,text:[{t:a.s,sz:22,b:1,color:C.bur2}]})]:[]),
  sp(0,SH-0.75,SW,0.4,{text:[{t:'花蓮業務中心　恭喜得獎',sz:12,color:C.gold2,sp:400}]})]}
async function build(d){/* d={y,mo,strong:[{n,sub,s}],elite:[...],kings:[{t,n,sub,s}]} */
  const zip=await JSZip.loadAsync(Uint8Array.from(atob(window.PPT_TPL),c=>c.charCodeAt(0)));
  const logo=Uint8Array.from(atob(window.CoDoc.LOGO_B64),c=>c.charCodeAt(0));zip.file('ppt/media/logo.png',logo);
  const roc=d.y-1911;const S=[];
  S.push(slide(C.cream,()=>[sp(0,0,4.6,SH,{fill:C.bur}),sp(4.6,0,0.08,SH,{fill:C.gold}),
    sp(0.5,1.6,3.6,0.5,{text:[{t:'HONOR AWARDS',sz:14,color:C.gold,sp:600}]}),sp(0.5,2.2,3.6,2.2,{text:[{t:String(d.mo),sz:120,b:1,color:C.white},]}),sp(0.5,4.35,3.6,0.7,{text:[{t:'月',sz:30,color:C.gold,sp:400}]}),
    pic('rIdLogo',5.6,1.2,2.6,2.6*137/360),
    sp(5.5,2.5,7.3,1.3,{align:'l',text:[{t:'榮耀榜 頒獎典禮',sz:54,b:1,color:C.ink,sp:300,align:'l'}]}),
    sp(5.55,3.85,1.6,0.04,{fill:C.gold}),
    sp(5.5,4.1,7.3,0.6,{align:'l',text:[{t:`花蓮業務中心・中華民國 ${roc} 年 ${d.mo} 月`,sz:20,color:C.mute,align:'l'}]}),
    sp(5.5,4.7,7.3,0.6,{align:'l',text:[{t:'三強三傑・件數王・保費王・增員王',sz:16,color:C.bur,align:'l',sp:200}]})]));
  if(d.strong.some(x=>x&&x.n))S.push(slide(C.cream,()=>[...header('三強・事業部',`${d.mo} 月業績競賽`),...podium(d.strong),...footer('HUALIEN SALES CENTER')]));
  if(d.elite.some(x=>x&&x.n))S.push(slide(C.cream,()=>[...header('三傑・個人',`${d.mo} 月業績競賽`),...podium(d.elite),...footer('HUALIEN SALES CENTER')]));
  if(d.kings.length)S.push(slide(C.cream,()=>[...header('各項王',`${d.mo} 月業績競賽`),...kings(d.kings),...footer('HUALIEN SALES CENTER')]));
  const rk=['第一名','第二名','第三名'];const spot=[];
  d.kings.forEach(k=>spot.push({t:k.t,n:k.n,sub:k.sub,s:k.s}));
  [2,1,0].forEach(i=>{const x=d.elite[i];if(x&&x.n)spot.push({t:'三傑 '+rk[i],n:x.n,sub:x.sub,s:x.s})});
  [2,1,0].forEach(i=>{const x=d.strong[i];if(x&&x.n)spot.push({t:'三強 '+rk[i],n:x.n,sub:x.sub,s:x.s})});
  spot.forEach(a=>S.push(slide(C.bur,()=>spotlight(a,d.mo))));
  S.push(slide(C.bur,()=>[sp(0,2.2,SW,1.2,{text:[{t:'恭喜所有得獎夥伴',sz:54,b:1,color:C.white,sp:300}]}),sp(SW/2-1,3.55,2,0.04,{fill:C.gold}),sp(0,3.8,SW,0.7,{text:[{t:'一起邁向下個月的目標！',sz:24,color:C.gold,sp:200}]}),sp(0,SH-0.9,SW,0.4,{text:[{t:`花蓮業務中心　${roc} 年 ${d.mo} 月`,sz:12,color:C.gold2,sp:400}]})]));
  let pres=await zip.file('ppt/presentation.xml').async('string'),rels=await zip.file('ppt/_rels/presentation.xml.rels').async('string'),ct=await zip.file('[Content_Types].xml').async('string');
  let ids='';S.forEach((xml,i)=>{const n=i+1;zip.file(`ppt/slides/slide${n}.xml`,xml);
    zip.file(`ppt/slides/_rels/slide${n}.xml.rels`,`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout7.xml"/><Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.png"/></Relationships>`);
    rels=rels.replace('</Relationships>',`<Relationship Id="rIdS${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${n}.xml"/></Relationships>`);
    ct=ct.replace('</Types>',`<Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`);
    ids+=`<p:sldId id="${255+n}" r:id="rIdS${n}"/>`});
  if(!/Extension="png"/.test(ct))ct=ct.replace('<Default Extension="rels"','<Default Extension="png" ContentType="image/png"/><Default Extension="rels"');
  pres=pres.replace('</p:sldMasterIdLst>',`</p:sldMasterIdLst><p:sldIdLst>${ids}</p:sldIdLst>`);
  zip.file('ppt/presentation.xml',pres);zip.file('ppt/_rels/presentation.xml.rels',rels);zip.file('[Content_Types].xml',ct);
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE'})}
window.PptGen={build};
})();
