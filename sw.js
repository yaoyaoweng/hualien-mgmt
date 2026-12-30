const CACHE='hl-mgmt-v2.57.0';
const FILES=['./','./index.html','./config.js','./core.js','./backend.js','./personas.js','./cal.js','./gcal.js','./athena-say.js','./athena-task.js','./remind.js','./tripclaim.js','./evclaim.js','./mailmind.js','./cert.js','./orgclaim.js','./evdocs.js','./finrep.js','./weekly.js','./propose.js','./decide.js','./yearly.js','./info2.js','./fbauto.js','./alex.js','./video.js','./daily.js','./poster.js','./privacy.html','./min.js','./office-scene.js','./festive.js','./music.js','./relax.js','./office.js','./office.css','./crew.js','./app.js','./toolsync.js','./invite.js','./athena-audit.js','./lib/supabase.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png','./icons/favicon-64.png'];
/* 3D 辦公室的檔案另外存，讓離線也能開；存不到不影響更新 */
const FILES3D=['main','world','people','decor','light','talk','three.office.min'].map(f=>'./office3d/'+f+'.js');
self.addEventListener('install',e=>{const c=caches.open(CACHE);e.waitUntil(c.then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));e.waitUntil(c.then(c=>c.addAll(FILES3D)).catch(()=>{}))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return; // 雲端資料一律直連，不快取
  e.respondWith(fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));
});
