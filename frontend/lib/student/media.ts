import {check,guard,pixelLimit,type Info} from "./limits"

export async function identify(blob:Blob){
check(blob.size>0&&blob.size<=100e6,"Empty file or larger than the 100 MB browser limit.")
const b=new Uint8Array(await blob.slice(0,1048576).arrayBuffer()),v=new DataView(b.buffer)
const str=(a:number,l:number)=>String.fromCharCode(...b.subarray(a,a+l))
let format="",dpi:number|undefined,animated=false
if(str(0,5)==="%PDF-")return {format:"pdf",dpi,animated}
check(blob.size<=40e6&&b.length>=24,"Empty or truncated image, or larger than 40 MB.")
if(str(0,8)==="\x89PNG\r\n\x1a\n"){
format="png";guard(v.getUint32(16),v.getUint32(20))
for(let i=8;i+17<b.length;i+=12+v.getUint32(i)){
const tag=str(i+4,4)
if(tag==="acTL")animated=true
if(tag==="pHYs"&&b[i+16]===1)dpi=Math.round(v.getUint32(i+8)*.0254)
if(tag==="IDAT")break
}
}else if(v.getUint16(0)===0xffd8){
format="jpg";let found=false
for(let i=2;i+10<b.length&&b[i]===255;){
if(b[i+1]===255){i++;continue}
const tag=b[i+1],len=v.getUint16(i+2)
if(tag===224&&str(i+4,4)==="JFIF"&&b[i+11])dpi=Math.round(v.getUint16(i+12)*(b[i+11]===2?2.54:1))
if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(tag)){guard(v.getUint16(i+7),v.getUint16(i+5));found=true;break}
if(!len)break;i+=len+2
}check(found,"Cannot verify JPEG dimensions.")
}else if(str(0,4)==="RIFF"&&str(8,4)==="WEBP"){
format="webp"
if(str(12,4)==="VP8X"){animated=!!(b[20]&2);guard((v.getUint32(24,true)&0xffffff)+1,(v.getUint32(27,true)&0xffffff)+1)}
else if(str(12,4)==="VP8L"){const n=v.getUint32(21,true);guard((n&16383)+1,((n>>>14)&16383)+1)}
else guard(v.getUint16(26,true)&16383,v.getUint16(28,true)&16383)
}else if(str(0,2)==="BM"){format="bmp";guard(v.getUint32(18,true),Math.abs(v.getInt32(22,true)))}
else if(str(4,4)==="ftyp"&&/^(avif|avis|heic|heif|mif1|heix)$/.test(str(8,4))){
format=str(8,4).startsWith("av")?"avif":"heic";animated=str(8,4)==="avis"
let found=false
for(let i=8;i+16<=b.length;i++)if(b[i]===105&&str(i,4)==="ispe"){guard(v.getUint32(i+8),v.getUint32(i+12));found=true}
check(found,"Cannot verify this image's dimensions.")
}
check(format,"Unsupported content. Choose a real JPEG, PNG, WebP, BMP, AVIF, HEIC image or PDF.")
return {format,dpi,animated}
}

export type Surface=OffscreenCanvas|HTMLCanvasElement
export function surface(w:number,h:number):Surface{
guard(w,h)
if(typeof OffscreenCanvas!=="undefined")return new OffscreenCanvas(w,h)
const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;return canvas
}
export function context(canvas:Surface){const c=canvas.getContext("2d") as CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D|null;check(c,"Canvas unavailable. Try a smaller image.");return c}
export async function encode(canvas:Surface,format:string,quality:number){
const type=format==="jpg"?"image/jpeg":"image/"+format
const blob="convertToBlob" in canvas?await canvas.convertToBlob({type,quality}):await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Encoding failed")),type,quality))
check(blob.type===type,"This browser cannot encode that format.");return blob
}
export async function bitmap(blob:Blob){
const meta=await identify(blob)
check(meta.format!=="pdf","Choose an image for this tool.")
const image=await createImageBitmap(blob,{imageOrientation:"from-image"}).catch(()=>{throw Error("Cannot decode this image. Try saving it as JPEG or PNG first.")})
try{guard(image.width,image.height)}catch(e){image.close();throw e}
return image
}
export async function imageInfo(blob:Blob):Promise<Info>{
const meta=await identify(blob),img=await bitmap(blob)
const {width,height}=img
let alpha=false
if(meta.format!=="jpg"){
const stripe=surface(width,Math.min(128,height)),c=context(stripe)
for(let y=0;y<height&&!alpha;y+=128){
const n=Math.min(128,height-y)
c.clearRect(0,0,width,n);c.drawImage(img,0,-y)
const d=c.getImageData(0,0,width,n).data
for(let i=3;i<d.length;i+=4)if(d[i]<255){alpha=true;break}
}stripe.width=1
}
img.close()
return {...meta,width,height,alpha,bytes:blob.size}
}
export async function setDpi(blob:Blob,dpi:number){
if(!dpi)return blob
check(Number.isInteger(dpi)&&dpi>=1&&dpi<=2400,"Choose 1–2400 pixels per inch.")
const bytes=new Uint8Array(await blob.arrayBuffer())
if(blob.type==="image/jpeg"){
const jfif=String.fromCharCode(...bytes.slice(6,10))==="JFIF"
const segment=jfif?bytes:new Uint8Array([255,216,255,224,0,16,74,70,73,70,0,1,1,1,0,0,0,0,0,0])
segment[13]=1
const v=new DataView(segment.buffer)
v.setUint16(14,dpi);v.setUint16(16,dpi)
return new Blob(jfif?[bytes]:[segment,bytes.slice(2)],{type:blob.type})
}
check(blob.type==="image/png","For resolution metadata choose JPEG or PNG.")
const chunk=new Uint8Array(21),view=new DataView(chunk.buffer)
view.setUint32(0,9);chunk.set([112,72,89,115],4)
for(const at of [8,12])view.setUint32(at,Math.round(dpi/.0254))
chunk[16]=1
let crc=-1
for(const byte of chunk.slice(4,17)){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
view.setUint32(17,~crc)
const parts:BlobPart[]=[bytes.slice(0,33),chunk]
for(let i=33;i<bytes.length;){const end=i+12+new DataView(bytes.buffer).getUint32(i)
if(String.fromCharCode(...bytes.slice(i+4,i+8))!=="pHYs")parts.push(bytes.slice(i,end));i=end}
return new Blob(parts,{type:blob.type})
}
export const maxPixels=pixelLimit
