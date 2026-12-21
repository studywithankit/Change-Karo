const {chromium}=require("playwright-core")
const base=process.env.TEST_URL||"http://localhost:3000"
const issues=[]
function check(condition,...what){if(!condition)issues.push(what.join(" "))}
;(async()=>{
const b=await chromium.launch({channel:"chrome"})
try{
const p=await b.newPage()
for(let path of ["/","/tools","/compress-pdf","/student-tools","/student-tools/photo-resizer"]){
const r=await p.goto(base+path);console.log(path,r.status(),(await r.body()).length,await p.evaluate(()=>({dom:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,js:performance.getEntriesByType('resource').filter(x=>x.initiatorType==='script').reduce((a,x)=>a+x.transferSize,0)})))}
const src=async path=>(await fetch(base+path)).text()
const urls=Array.from((await src("/sitemap.xml")).matchAll(/<loc>(.*?)<\/loc>/g),m=>new URL(m[1]))
const paths=new Set(urls.map(u=>u.pathname)),titles=new Set(),descs=new Set(),links=new Set()
let schemas=0
check(paths.size===77&&paths.size===urls.length,"sitemap",paths.size)
const tools=JSON.parse(await src("/tools.json")).tools
check(tools.length===52&&tools.every(t=>paths.has(t.path)&&t.inputs.length&&t.outputs.length&&t.processing&&t.example),"directory")
check((await src("/robots.txt")).includes("Disallow: /api/"),"robots")
check((await src("/llms.txt")).includes("document-checker"),"llms")
for(const u of urls){
const res=await fetch(base+u.pathname)
const d=await p.evaluate(html=>{
const doc=new DOMParser().parseFromString(html,"text/html")
return {title:doc.title,desc:doc.querySelector('meta[name=description]')?.content,canonical:doc.querySelector('link[rel=canonical]')?.getAttribute("href"),h1:doc.querySelectorAll("h1").length,schemas:[...doc.querySelectorAll('script[type="application/ld+json"]')].map(el=>JSON.parse(el.textContent)),links:[...doc.querySelectorAll('a[href^="/"]')].map(el=>el.getAttribute("href").split(/[?#]/)[0])}
},await res.text())
const path=u.pathname
check(res.status===200&&d.h1===1,path,"HTML",res.status,d.h1)
check(!u.search&&!/^\/(api|storage|uploads|jobs)/.test(path),path,"private")
check(d.title&&!titles.has(d.title),path,d.title);titles.add(d.title)
check(d.desc&&!descs.has(d.desc),path,d.desc);descs.add(d.desc)
check(new URL(d.canonical).href===u.href,path,"canonical",d.canonical)
if(tools.some(t=>t.path===path))check(d.schemas.some(s=>s["@type"]==="WebApplication"&&s.url===d.canonical),path,"app schema")
for(const item of d.schemas){schemas++;check(item["@context"]==="https://schema.org"&&item["@type"],path,"JSON-LD")}
d.links.forEach(l=>links.add(l))
}
for(const l of links)if(!paths.has(l))check((await fetch(base+l)).ok,"broken",l)
for(const l of paths)check(links.has(l),"orphan",l)
for(const l of ["/nonexistent-item","/student-tools/missing","/guides/missing","/tools/missing"])check((await fetch(base+l)).status===404,"404",l)
for(const l of ["/tools/merge-pdf","/image-to-pdf","/resize-signature-in-kb","/passport-size-photo-maker","/pdf-tools-for-students","/prepare-documents-for-online-forms",...["20kb","50kb","100kb","200kb"].map(n=>"/compress-image-to-"+n),...["100kb","200kb","500kb","1mb"].map(n=>"/compress-pdf-to-"+n)]){
const r=await fetch(base+l,{redirect:"manual"})
check(r.status===308&&paths.has(new URL(r.headers.get("location"),base).pathname),"redirect",l,r.status)}
const html=await src("/student-tools/photo-resizer?maxKB=80")
check(html.includes('rel="canonical" href="'+urls[0].origin+'/student-tools/photo-resizer"'),"query")
console.log({pages:urls.length,links:links.size,schemas,issues})
if(issues.length)process.exitCode=1
}finally{await b.close()}
})()