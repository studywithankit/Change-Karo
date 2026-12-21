import {abort,check,bounds,matches,distance,result,type Info,type Target} from "./limits"
import {bitmap,context,encode,identify,surface} from "./media"
import type {PDFDocumentProxy} from "pdfjs-dist"

export const pdfOptions={mode:"balanced",quality:75,edge:1600,gray:false,raster:false,consent:false,password:""}
export type Options=typeof pdfOptions
export async function openPdf(blob:Blob,password="",signal?:AbortSignal){
check((await identify(blob)).format==="pdf","Choose a PDF.")
const js=await import("pdfjs-dist")
js.GlobalWorkerOptions.workerSrc="/pdf.worker.min.mjs"
const task=js.getDocument({data:await blob.arrayBuffer(),password,isEvalSupported:false,enableXfa:false,maxImageSize:24000000,stopAtErrors:true})
const stop=()=>{void task.destroy()}
signal?.addEventListener("abort",stop,{once:true})
try{
const doc=await task.promise
check(doc.numPages>0&&doc.numPages<=150,"Use a PDF with 1–150 pages. Split a larger file first.")
return doc
}catch(e){stop();if((e as Error).name==="PasswordException")throw Error("Password protected. Enter your authorised password to inspect the document.");throw Error("Cannot open this PDF. Check the file and the 150-page limit.")}
finally{signal?.removeEventListener("abort",stop)}
}
export async function pageImage(doc:PDFDocumentProxy,n:number,edge=800,quality=.86,gray=false,signal?:AbortSignal){
const page=await doc.getPage(n),base=page.getViewport({scale:1})
const viewport=page.getViewport({scale:Math.min(4,edge/Math.max(base.width,base.height))})
const c=document.createElement("canvas");c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height)
const ctx=c.getContext("2d")!
const task=page.render({canvasContext:ctx,viewport})
const stop=()=>task.cancel()
signal?.addEventListener("abort",stop,{once:true})
try{await task.promise
if(gray){ctx.filter="grayscale(1)";ctx.drawImage(c,0,0)}
return await encode(c,"jpg",quality)
}finally{signal?.removeEventListener("abort",stop);c.width=1;page.cleanup()}
}
export async function pdfInfo(doc:PDFDocumentProxy,bytes:number,signal:AbortSignal){
const features:string[]=[],sizes:string[]=[],text:string[]=[]
const meta=await doc.getMetadata()
if((meta.info as {EncryptFilterName?:string}).EncryptFilterName)features.push("Encrypted")
const forms=Object.values(await doc.getFieldObjects()??{}).flat() as {type?:string}[]
if(forms.length)features.push("Forms "+forms.length)
if(forms.some(a=>a.type==="signature"))features.push("Signature field")
if((await doc.getOutline())?.length)features.push("Bookmarks")
if(Object.keys(await doc.getAttachments()??{}).length)features.push("Attachments")
let annotations=0,images=0
const {OPS}=await import("pdfjs-dist")
for(let n=1;n<=doc.numPages;n++){
abort(signal)
const p=await doc.getPage(n),vp=p.getViewport({scale:1})
sizes.push(vp.width.toFixed(2)+"×"+vp.height.toFixed(2))
const ann=await p.getAnnotations();annotations+=ann.length
if(ann.some(a=>a.fieldType==="Sig")&&!features.includes("Signature field"))features.push("Signature field")
text.push((await p.getTextContent()).items.map(i=>"str"in i?i.str:"").join(""))
if(n===1||n===doc.numPages){
const ops=await p.getOperatorList()
images+=ops.fnArray.filter(i=>[OPS.paintImageXObject,OPS.paintInlineImageXObject].includes(i)).length
if(await p.getStructTree()&&!features.includes("Tagged"))features.push("Tagged")
await pageImage(doc,n,420,.85,false,signal)}
p.cleanup()
}
if(annotations)features.push("Annotations / links "+annotations)
features.push("Text pages "+text.filter(t=>t.trim()).length,images?"Images on sampled pages":"No images detected in sample")
if(!text.some(t=>t.trim())&&images)features.push("Likely scan")
const [width,height]=sizes[0].split("×").map(Number)
const info:Info={width,height,bytes,format:"pdf",pages:doc.numPages,features}
return {info,text,sizes,features}
}
async function optimize(file:Blob,quality:number,o:Options,signal:AbortSignal){
const {PDFDocument,PDFName,PDFRawStream,PDFNumber}=await import("pdf-lib")
const doc=await PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false,throwOnInvalidObject:true})
let changed=0
if(quality)for(const [ref,obj] of doc.context.enumerateIndirectObjects()){
abort(signal)
if(!(obj instanceof PDFRawStream))continue
const key=(n:string)=>obj.dict.get(PDFName.of(n))?.toString()
if(key("Subtype")!=="/Image"||key("Filter")!=="/DCTDecode"||key("ColorSpace")!=="/DeviceRGB"||key("BitsPerComponent")!=="8"||["Mask","SMask","Decode","DecodeParms","F","Alternates"].some(key))continue
const data=obj.getContents()
try{
const source=new Blob([new Uint8Array(data)],{type:"image/jpeg"})
// Skip JPEG streams carrying their own orientation metadata.
if(new TextDecoder("latin1").decode(data.slice(0,65536)).includes("Exif"))continue
const image=await bitmap(source)
const k=Math.min(1,o.edge/Math.max(image.width,image.height))
const c=surface(Math.max(1,Math.round(image.width*k)),Math.max(1,Math.round(image.height*k)))
const ctx=context(c);if(o.gray)ctx.filter="grayscale(1)"
ctx.drawImage(image,0,0,c.width,c.height);image.close()
const smaller=await encode(c,"jpg",quality/100)
if(smaller.size<data.length){
const dict=obj.dict.clone()
for(const [n,v] of [["Width",c.width],["Height",c.height],["Length",smaller.size]] as const)dict.set(PDFName.of(n),PDFNumber.of(v))
doc.context.assign(ref,PDFRawStream.of(dict,new Uint8Array(await smaller.arrayBuffer())));changed++
}c.width=1
}catch{continue}
}
return {blob:new Blob([new Uint8Array(await doc.save({useObjectStreams:true,updateFieldAppearances:false}))],{type:"application/pdf"}),details:`Object streams · ${changed} JPEG images reduced`}
}
async function raster(doc:PDFDocumentProxy,q:number,o:Options,signal:AbortSignal){
const {PDFDocument}=await import("pdf-lib"),out=await PDFDocument.create()
for(let n=1;n<=doc.numPages;n++){
abort(signal)
const {width,height}=(await doc.getPage(n)).getViewport({scale:1})
const jpg=await pageImage(doc,n,o.edge,q/100,o.gray,signal)
const embedded=await out.embedJpg(await jpg.arrayBuffer());out.addPage([width,height]).drawImage(embedded,{x:0,y:0,width,height})
}
return {blob:new Blob([new Uint8Array(await out.save())],{type:"application/pdf"}),details:`Image-only pages · ${q}% JPEG`}
}
export async function processPdf(file:Blob,t:Target,o:Options,signal:AbortSignal,progress:(n:number)=>void){
const b=bounds(t)
check(o.edge>=240&&o.edge<=4000&&o.quality>=10&&o.quality<=100,"Choose a page or image edge of 240–4000 px and quality 10–100.")
const doc=await openPdf(file,o.password,signal)
try{
const src=await pdfInfo(doc,file.size,signal),input=src.info
const warnings:string[]=[]
const sample=new TextDecoder("latin1").decode(await file.arrayBuffer())
const signed=src.features.includes("Signature field")||/\/ByteRange\s*\[/.test(sample)
const protectedFile=src.features.includes("Encrypted")||!!(await doc.getPermissions())||/\/Encrypt\b/.test(sample)
if(signed)warnings.push("A signature may be invalidated by changes. Only the original is offered.")
if(protectedFile)warnings.push("Encrypted or restricted file. Inspection and original download only.")
if(/\/(FlateDecode|DCTDecode|JPXDecode)\b/.test(sample))warnings.push("Some streams are already compressed.")
let best=result(file,input,input,t,true,"Original bytes",warnings)
if(signed||protectedFile||best.passed&&!o.raster)return best
check(!o.raster||o.consent,"Confirm the loss of searchable text, links, forms, tags, annotations, attachments and bookmarks first.")
// A PDF target is measured in bytes. Three trial qualities were insufficient for
// image-heavy scans, which could leave a 246 KB result for a 200 KB limit. Keep
// the search bounded, but cover the lower qualities before reporting a miss.
const qs=o.mode==="preserve"?[0]:o.mode==="custom"?[0,o.quality]:o.mode==="strong"?[0,80,68,56,46,38,30,24,20,16,12,10]:[0,88,78,68,58,50,42,34,28,22,16]
let count=0
for(const q of o.raster?(o.mode==="custom"?[o.quality]:[90,72,50,32]):qs){
abort(signal)
try{
const {blob,details}=o.raster?await raster(doc,q,o,signal):await optimize(file,q,o,signal)
progress(++count)
if(distance(blob.size,b)>=distance(best.blob.size,b)&&!(o.raster&&best.preserved&&matches(blob.size,b)))continue
const candidate=await openPdf(blob,"",signal)
try{
const dst=await pdfInfo(candidate,blob.size,signal)
check(dst.sizes.join()===src.sizes.join(),"Page size mismatch.")
if(!o.raster)check(JSON.stringify(src.text)===JSON.stringify(dst.text)&&src.features.join()===dst.features.join(),"Structure changed.")
best=result(blob,input,dst.info,t,false,details,[...warnings,o.raster?"Image only. Original interactive features are lost.":"Inspect fine details and links before submitting."],[["Page count and dimensions",true],["Sample render",true]])
if(best.passed)break
}finally{await candidate.destroy()}
}catch{abort(signal);warnings.push("Skipped a candidate that could not be safely verified.")}
}
if(!best.passed)best.warnings.push("Best verified attempt shown. Try stronger compression, grayscale or splitting. Fixed content may exceed this limit.")
return best
}finally{await doc.destroy()}
}
