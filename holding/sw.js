// فایل‌های برنامه پس از بار اول روی گوشی می‌مانند تا سریع باز شود
const NAME='holding-b3732f0463a7',ENGINE='holding-engine-0.29.0'
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('holding-')&&n!==NAME&&n!==ENGINE).map(n=>caches.delete(n)))).then(()=>clients.claim())))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET')return
 if(u.href.startsWith('https://cdn.jsdelivr.net/pyodide/'))e.respondWith(caches.open(ENGINE).then(async c=>await c.match(u.href)||fetch(u.href).then(r=>{if(r.ok)c.put(u.href,r.clone());return r})))
 else if(u.href.startsWith(registration.scope))e.respondWith(caches.open(NAME).then(c=>fetch(u.href,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(u.origin+u.pathname,r.clone());return r}).catch(()=>c.match(u.origin+u.pathname).then(r=>r||Response.error()))))
})
