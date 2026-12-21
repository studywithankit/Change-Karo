import {abort,check} from "./limits"
import {identify,imageInfo} from "./media"
export async function readNotice(file:File,signal:AbortSignal,progress:(msg:string)=>void){
const parts:string[]=[]
let worker:import("tesseract.js").Worker|undefined
const stop=()=>{void worker?.terminate()}
signal.addEventListener("abort",stop,{once:true})
async function recognise(blob:Blob){
abort(signal)
if(!worker){
progress("Loading local OCR")
const {createWorker}=await import("tesseract.js")
worker=await createWorker(["eng","hin"],1,{workerPath:"/ocr/worker.min.js",corePath:"/ocr/tesseract-core-lstm.wasm.js",langPath:location.origin+"/ocr",cacheMethod:"none",workerBlobURL:false,logger:m=>{if(!signal.aborted)progress(m.status+" "+Math.round(m.progress*100)+"%")}})
}
if(signal.aborted)stop();abort(signal)
const res=await worker.recognize(blob)
return res.data.text
}
const cancelled=new Promise<never>((_,reject)=>signal.addEventListener("abort",()=>reject(new DOMException("Cancelled","AbortError")),{once:true}))
const read=(blob:Blob)=>Promise.race([recognise(blob),cancelled])
cancelled.catch(()=>{})
try{
if((await identify(file)).format==="pdf"){
const {openPdf,pageImage}=await import("./pdf")
const doc=await openPdf(file,"",signal)
try{for(let i=1;i<=doc.numPages;i++){
abort(signal);progress(i+" / "+doc.numPages)
const p=await doc.getPage(i)
const text=(await p.getTextContent()).items.map(item=>"str"in item?item.str:"").join(" ").trim()
parts.push(text||await read(await pageImage(doc,i,1800,.95,false,signal)))
p.cleanup()
if(parts.join("").length>=30000)break
}}finally{await doc.destroy()}
}else{await imageInfo(file);parts.push(await read(file))}
check(parts.join("").trim(),"No readable text. Paste the instructions manually.")
return parts.join("\n").slice(0,30000)
}finally{stop();signal.removeEventListener("abort",stop)}
}