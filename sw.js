/* Only cache the generic offline notice; private data, maps and AR stay network-only. */
const CACHE="shibakore-offline-v1";
const OFFLINE=new URL("offline.html",self.registration.scope).href;
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.add(OFFLINE))));
self.addEventListener("activate",e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("shibakore-offline-")&&k!==CACHE).map(k=>caches.delete(k))))
));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||e.request.mode!=="navigate"||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
  e.respondWith(fetch(e.request).catch(async()=>await caches.match(OFFLINE)||new Response("オフラインです。通信を確認して再読み込みしてください。",{headers:{"Content-Type":"text/plain;charset=utf-8"}})));
});
