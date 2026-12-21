const {chromium,firefox,webkit}=require("playwright-core"),fs=require("node:fs"),base=process.env.TEST_URL||"http://localhost:3000"
;(async()=>{
console.log("local binaries",...[firefox,webkit].map(b=>fs.existsSync(b.executablePath())))
const b=await chromium.launch({channel:"chrome"}),p=await b.newPage({reducedMotion:"reduce",hasTouch:true})
const axe=fs.readFileSync(require.resolve("axe-core/axe.min.js"),"utf8")
const issues=[],seen=new Set()
let checks=0
try{
const slugs=["","photo-resizer","signature-resizer","pdf-size-controller","document-checker","application-kit","document-scanner","photo-print-sheet","passport-photo-maker","requirement-reader"]
for(const slug of slugs){
await p.goto(base+"/student-tools"+(slug?"/"+slug:""))
await p.waitForTimeout(170)
await p.evaluate(()=>document.fonts.ready)
for(const width of [320,360,375,390,412,480,768,1024,1280,1366,1440,1920]){
await p.setViewportSize({width,height:width===768?390:860})
const diff=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
if(diff>0)issues.push([slug,width,diff]);checks++}
await p.setViewportSize({width:390,height:844})
await p.evaluate(axe)
const list=await p.evaluate(async()=> (await axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21aa","wcag22aa"]}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target[0]),v.nodes[0].failureSummary]))
for(const [id,targets,details] of list){if(!seen.has(id))console.log(id,details);seen.add(id);issues.push([slug,id,targets.slice(0,3)])}
if(slug==="photo-resizer"){
await p.screenshot({path:"../.tools/photo.png"})
await p.setViewportSize({width:1366,height:800});await p.screenshot({path:"../.tools/desktop.png"})
await p.keyboard.press("Tab")
console.log("keyboard",await p.evaluate(()=>document.activeElement.outerHTML.slice(0,100)))}
}
console.log({checks,axe:slugs.length,issues:JSON.stringify(issues).slice(0,1300)})
if(issues.length)process.exitCode=1
}finally{await b.close()}
})()