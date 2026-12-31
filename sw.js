// Works offline on site: newest files when there is a connection, saved copies when there is not.
const C='plan-maker-14',F=['./','index.html','style.css','library.js','geometry.js','people.js','tops.js','seated.js','view3d.js','layout.js','draw.js','calc.js','export.js','dwg.js','bluetooth.js','intro.js','device.js','device.webp','app.js','icon.svg','icon-180.png','icon-192.png','manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('plan-maker-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
