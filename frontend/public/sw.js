const isTool=path=>/^\/(?:student-tools(?:\/[a-z-]+)?|(?:resize|compress|increase|change|rotate|convert|crop)-image(?:-in-kb|-size|-dpi)?|jpg-to-png|png-to-jpg|webp-to-jpg)$/.test(path)
const version="ck-shell-v1"
const shell=["/offline.html","/student-tools","/ck-192.png","/ck-512.png","/editor-fonts/inter/normal.woff2"]
self.addEventListener("install",e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(shell))))
self.addEventListener("activate",e=>e.waitUntil((async()=>{
for (const k of await caches.keys())if(k.startsWith("ck-shell-")&&k!==version)await caches.delete(k)
await self.clients.claim()
})()))
self.addEventListener("message",e=>{
if(e.data==="update")self.skipWaiting()
if(Array.isArray(e.data?.warm))e.waitUntil((async()=>{
const cache=await caches.open(version)
const urls=e.data.warm.map(v=>new URL(v,location.origin)).filter(u=>u.origin===location.origin&&!u.search&&(/^\/_next\/static\//.test(u.pathname)||isTool(u.pathname)))
await Promise.allSettled(urls.map(async u=>{if(!await cache.match(u.href,{ignoreVary:true})){
const response=await fetch(u.href)
if(response.ok&&!response.redirected&&!/private|no-store/i.test(response.headers.get("cache-control")||""))await cache.put(u.href,response)
}}))
})())
})
self.addEventListener("fetch",e=>{
const r=e.request,u=new URL(r.url)
if(r.method!=="GET"||u.origin!==location.origin||r.headers.has("range")||r.headers.has("authorization"))return
const page=r.mode==="navigate"
const asset=/^\/(?:_next\/static\/|ocr\/)/.test(u.pathname)||shell.includes(u.pathname)&&u.pathname!=="/student-tools"||u.pathname==="/pdf.worker.min.mjs"
const tool=isTool(u.pathname)
if(!page&&(!asset||u.search&&!/^\?dpl=[\w-]+$/.test(u.search)))return
e.respondWith((async()=>{
const cache=await caches.open(version)
if(!page){const hit=await cache.match(r);if(hit)return hit}
try{
const response=await fetch(r)
if(response.ok&&!response.redirected&&(!page||tool&&!u.search&&response.headers.get("content-type")?.includes("text/html"))&&!/private|no-store/i.test(response.headers.get("cache-control")||""))await cache.put(r,response.clone()).catch(()=>{})
return response
}catch(err){if(!page)throw err
return (tool&&await cache.match(u.pathname,{ignoreVary:true}))||await cache.match("/offline.html")||Response.error()}
})())
})