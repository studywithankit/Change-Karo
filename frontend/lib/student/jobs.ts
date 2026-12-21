import {abort,check,safeName,type Result,type Target,target} from "./limits"
import {original,processImage,type Edit} from "./image"
import {identify,imageInfo} from "./media"
import type {Options} from "./pdf"
export function imageJob(file:Blob,edit:Edit,s:AbortSignal,progress:(n:number)=>void):Promise<Result>{
abort(s)
if(typeof OffscreenCanvas==="undefined"||typeof Worker==="undefined")return processImage(file,edit,s,progress)
return new Promise((resolve,reject)=>{
const worker=new Worker(new URL("./image.worker.ts",import.meta.url))
const stop=()=>{worker.terminate();s.removeEventListener("abort",cancel)}
const cancel=()=>{stop();reject(new DOMException("Cancelled","AbortError"))}
s.addEventListener("abort",cancel,{once:true})
worker.onmessage=({data})=>{if(data.n){progress(data.n);return}stop();if(data.error)reject(Error(data.error));else resolve(data.output)}
worker.onerror=()=>{stop();reject(Error("Image worker unavailable. Try a smaller file or reload."))}
worker.onmessageerror=()=>{stop();reject(Error("Cannot read the worker result. Try a smaller file."))}
try{worker.postMessage({file,edit})}catch(e){stop();reject(e)}
})}
export const defaultLabels=["Photograph","Signature","Class 10 certificate","Class 12 certificate","Graduation certificate","ITI certificate","Category certificate","Income certificate","Domicile certificate","Identity document","Additional document"]
export function slot(label:string,index:number){
return {label,format:index<2?"jpg":"pdf",min:"",max:"",width:0,height:0,strong:false,reduce:false,dpi:0,strict:false}
}
export type Rule=ReturnType<typeof slot>
export function parseRules(json:string):Rule[]{
check(json.length<=100000,"Settings file too large.")
const items=JSON.parse(json)
check(Array.isArray(items)&&items.length>0&&items.length<=100,"Choose a valid list of settings.")
return items.map(item=>{
const rule=slot("",0)
check(item&&typeof item.label==="string"&&item.label.length<=80&&["jpg","png","webp","pdf"].includes(item.format),"Check label and output format.")
for(const key of Object.keys(rule) as (keyof Rule)[]){
const v=item[key]
check(typeof v===typeof rule[key]&&(typeof v!=="number"||Number.isInteger(v)&&v>=0&&v<=16384)&&(typeof v!=="string"||v.length<=80),"Invalid settings file.")
Object.assign(rule,{[key]:v})
}
return rule
})
}
export function range(r:Rule):Target{return {...target,mode:r.min?r.max?"between":"minimum":r.max?r.strict?"under":"atMost":"none",min:r.min,max:r.max,strict:r.strict}}
export async function prepare(file:File,rule:Rule,signal:AbortSignal,progress:(n:number)=>void,settings:Edit=original){
check(rule.format,"Choose an output format first.")
const type=(await identify(file)).format
if(type==="pdf"||rule.format==="pdf"){
check(rule.format==="pdf","Select PDF for PDF input.")
const {pdfOptions,processPdf}=await import("./pdf")
const source=type==="pdf"?file:await scan([file],[original],signal,progress)
return processPdf(source,range(rule),{...pdfOptions,mode:rule.strong?"strong":"balanced"},signal,progress)
}
return imageJob(file,{...settings,unit:"px",format:rule.format,width:rule.width,height:rule.height,reduce:rule.reduce,dpi:rule.dpi||300,writeDpi:!!rule.dpi,target:range(rule)},signal,progress)
}
export function download(blob:Blob,name:string){
const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click()
setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
export async function zip(items:{label:string;res?:Result}[]){
check(items.reduce((sum,r)=>sum+(r.res?.passed?r.res.blob.size:0),0)<=150e6,"For large sets download individual files instead.")
const {zipSync}=await import("fflate"),files:Record<string,Uint8Array>={},used=new Set<string>()
for(const {label,res} of items)if(res?.passed)files[safeName(label,res.output.format,used)]=new Uint8Array(await res.blob.arrayBuffer())
check(used.size,"No verified files to download.")
download(new Blob([new Uint8Array(zipSync(files,{level:0}))],{type:"application/zip"}),"application-kit.zip")
}
export async function scan(files:File[],edits:Edit[],signal:AbortSignal,progress:(n:number)=>void){
const {PDFDocument}=await import("pdf-lib")
const pdf=await PDFDocument.create()
for(let i=0;i<files.length;i++){
abort(signal)
const e=edits[i],res=await imageJob(files[i],{...e,format:"jpg",writeDpi:false,target:{...target,mode:"none"}},signal,()=>{})
const img=await pdf.embedJpg(await res.blob.arrayBuffer())
const scale=72/e.dpi,width=img.width*scale,height=img.height*scale
check(width<=14400&&height<=14400,"Increase PPI to fit the PDF page limit.")
pdf.addPage([width,height]).drawImage(img,{x:0,y:0,width,height});progress(i+1)
}
return new Blob([new Uint8Array(await pdf.save())],{type:"application/pdf"})
}
export const paper={width:210,height:297,photoW:35,photoH:45,margin:10,gapX:3,gapY:3,copies:8,landscape:false,lines:true,border:false}
export async function sheet(file:File,s:Edit,p:typeof paper,signal:AbortSignal){
const {PDFDocument,rgb}=await import("pdf-lib")
const [W,H]=p.landscape?[p.height,p.width]:[p.width,p.height]
const {photoW:w,photoH:h,margin:m,gapX:dx,gapY:dy}=p
check(Math.min(W,H,w,h)>0&&Math.max(W,H)<=1000&&Math.min(m,dx,dy)>=0&&p.copies>0&&p.copies<=500&&Number.isInteger(p.copies),"Check paper, margins and copy count.")
const cols=Math.floor((W-2*m+dx)/(w+dx)),rows=Math.floor((H-2*m+dy)/(h+dy))
check(cols>=1&&rows>=1&&p.copies<=cols*rows,"Copies do not fit this sheet. Reduce copies, margins or photo size.")
const jpg=await imageJob(file,{...s,format:"jpg",unit:"mm",width:w,height:h,fit:"fill",target:{...target,mode:"none"}},signal,()=>{})
const doc=await PDFDocument.create(),k=72/25.4,page=doc.addPage([W*k,H*k]),image=await doc.embedJpg(await jpg.blob.arrayBuffer())
for(let i=0;i<p.copies;i++){
const x=(m+(i%cols)*(w+dx))*k,y=(H-m-h-Math.floor(i/cols)*(h+dy))*k
const box={x,y,width:w*k,height:h*k}
page.drawImage(image,box)
if(p.lines||p.border)page.drawRectangle({...box,borderWidth:p.border?.9:.45,borderColor:p.border?rgb(0,0,0):rgb(.46,.46,.46),borderDashArray:p.border?undefined:[3,2]})
}
return new Blob([new Uint8Array(await doc.save())],{type:"application/pdf"})
}