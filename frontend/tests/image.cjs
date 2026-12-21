const {chromium}=require("playwright-core"),ts=require("typescript"),fs=require("fs")
;(async()=>{
const browser=await chromium.launch({channel:"chrome"})
try{
const p=await browser.newPage()
const modules=["limits","media","image"].map(name=>[name,ts.transpileModule(fs.readFileSync("lib/student/"+name+".ts","utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText])
const log=await p.evaluate(async modules=>{
const lib={}
for(const [name,code] of modules)new Function("exports","require",code)(lib["./"+name]={},key=>lib[key])
const {processImage,ink,original}=lib["./image"],{encode,surface,context,imageInfo}=lib["./media"]
const tests=[]
function verify(name,b){if(!b)throw Error(name);tests.push(name)}
const run=(f,over={},t={},signal=new AbortController().signal)=>processImage(f,{...original,...over,target:{...original.target,...t}},signal,()=>{})
const c=surface(1600,1200),ctx=context(c),frame=ctx.createImageData(c.width,c.height)
let seed=777
for(let i=0;i<frame.data.length;i++){seed=(1664525*seed+1013904223)>>>0;frame.data[i]=seed>>>24}
ctx.putImageData(frame,0,0)
const src=await encode(c,"png",1)
verify("5 MB+ under 50 KB",src.size>5e6&&(await run(src,{reduce:true})).passed)
const a=await run(src,{width:560,height:480,fit:"fill"},{mode:"around",max:"200"})
verify("medium range",(await run(a.blob,{reduce:true},{mode:"between",min:"20",max:"50"})).passed)
const small=await run(a.blob,{width:120,height:120},{mode:"around",max:"8"})
const big=await run(small.blob,{grow:true},{mode:"between",min:"10",max:"20"})
verify("increase from "+small.blob.size+" bytes",big.passed)
const r=await run(src,{width:200,height:230,writeDpi:true},{mode:"atMost",max:"1",unit:"B"})
verify("fixed pixels and impossible size",!r.passed&&r.output.width===200&&r.output.height===230&&r.output.dpi===300)
const png=await run(src,{format:"png",width:120,writeDpi:true},{mode:"none"})
verify("PNG alpha and resolution",png.output.alpha&&png.output.dpi===300)
for(const f of [new Blob(["<svg/>"]),new Blob([new Uint8Array([255,216,...new Array(60).fill(0)])])])verify("invalid file",await imageInfo(f).then(()=>false,()=>true))
const ac=new AbortController();ac.abort()
verify("cancellation",await run(r.blob,{}, {},ac.signal).then(()=>false,()=>true))
const sig=surface(500,200),pen=context(sig);pen.fillStyle="white";pen.fillRect(0,0,500,200)
verify("uncertain blank",await ink(await encode(sig,"png",1),2).then(()=>false,()=>true))
pen.fillStyle="#000099";pen.fillRect(120,90,220,1);pen.fillStyle="#bbb";pen.fillRect(95,70,2,2)
const mark=await encode(sig,"png",1),crop=await ink(mark,3)
verify("blue line and faint dot",crop.x<19&&crop.y<35&&crop.x+crop.w>68)
const out=await run(mark,{...crop,format:"png",transparent:true,rotation:90})
verify("transparent signature",out.output.alpha&&out.output.width<out.output.height)
verify("portrait", (await run(mark,{width:35,height:45,unit:"mm",dpi:300,fit:"fill",caption:"Test",border:1})).output.width===413)
const orient=new Uint8Array([255,225,0,34,69,120,105,102,0,0,77,77,0,42,0,0,0,8,0,1,1,18,0,3,0,0,0,1,0,6,0,0,0,0,0,0])
const rotated=new Blob([r.blob.slice(0,2),orient,r.blob.slice(2)],{type:"image/jpeg"})
const auto=await run(rotated,{}, {mode:"none"})
verify("EXIF rotates once",auto.output.width===230&&auto.output.height===200)
const bad=new Uint8Array(await png.blob.arrayBuffer());new DataView(bad.buffer).setUint32(16,500000)
verify("oversized header",await imageInfo(new Blob([bad])).then(()=>false,()=>true))
const shaded=pen.createLinearGradient(0,0,500,0);shaded.addColorStop(0,"#aaa");shaded.addColorStop(1,"white");pen.fillStyle=shaded;pen.fillRect(0,0,500,200);pen.fillStyle="black";pen.fillRect(51,110,200,2)
const noisy=await encode(sig,"png",1)
verify("shadow edge triggers manual fallback",await ink(noisy,2).then(()=>false,()=>true))
verify("already within limit", (await run(mark,{}, {mode:"atMost",max:"200"})).passed)
return tests
},modules);console.log(log.length,"passed",log)
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})