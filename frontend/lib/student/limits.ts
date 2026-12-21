export type Mode="under"|"atMost"|"between"|"minimum"|"around"|"exact"|"none"
export type Target={mode:Mode;min:string;max:string;unit:"B"|"KB"|"MB";binary:boolean;margin:number;strict:boolean}
export const target:Target={mode:"under",min:"",max:"50",unit:"KB",binary:false,margin:0,strict:false}
export type Bounds={lo:number;hi:number;ideal?:number}
export type Phase="Idle"|"Validating"|"Processing"|"PreviewReady"|"Passed"|"OutsideTarget"|"Cancelled"|"Failed"
export function check(ok:unknown,msg:string):asserts ok{if(!ok)throw new Error(msg)}
export function bounds(t:Target):Bounds{
const base=t.binary?1024:1000
const factor={B:1,KB:base,MB:base**2}[t.unit]
function bytes(s:string){
check(typeof s==="string" && /^\d{1,12}(\.\d{1,6})?$/.test(s),"Enter a positive size with up to six decimal places.")
const n=Number(s)*factor
check(n>=1&&n<=1e12,"Size must be between 1 byte and 1 TB.")
return Number(n.toFixed(6))
}
let lo=1,hi=Infinity,ideal
if(t.mode==="minimum"||t.mode==="between"){
const x=bytes(t.min);lo=t.strict?Math.floor(x)+1:Math.ceil(x)}
if(t.mode!=="minimum"&&t.mode!=="none"){
const x=bytes(t.max)
hi=t.mode==="under"||(t.mode==="between"&&t.strict)?Math.ceil(x)-1:Math.floor(x)
if(t.mode==="exact"||t.mode==="around"){ideal=x;const tolerance=t.mode==="around"?x*.05:0;lo=Math.ceil(x-tolerance);hi=Math.floor(x+tolerance)}
}
check(["under","atMost","minimum","between","none","around","exact"].includes(t.mode)&&lo<=hi&&Number.isInteger(t.margin)&&t.margin>=0,"No valid byte range. Check minimum, maximum and margin.")
if(!ideal&&Number.isFinite(hi)) hi=Math.max(lo,hi-t.margin)
return {lo,hi,ideal}}
export function matches(n:number,b:Bounds){return Number.isSafeInteger(n)&&n>=b.lo&&n<=b.hi}
export function distance(n:number,b:Bounds){return Math.max(b.lo-n,n-b.hi,0)}
export function pixels(n:number,unit:string,dpi:number){check(Number.isFinite(n)&&n>=0&&dpi>=1&&dpi<=2400,"Check dimensions and resolution.");const size=Math.round(unit==="px"?n:n*dpi/(unit==="mm"?25.4:unit==="cm"?2.54:1));check(!n||size>0,"Dimension is less than a pixel.");return size}
export function pixelLimit(){return typeof navigator!=="undefined"&&((navigator as Navigator & {deviceMemory?:number}).deviceMemory??4)<=2?8e6:24e6}
export function guard(w:number,h:number){check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&Math.max(w,h)<=16384&&w*h<=pixelLimit(),"Invalid image dimensions or too many pixels for this device. Try a smaller source.")}
export function abort(s:AbortSignal){if(s.aborted)throw new DOMException("Cancelled","AbortError")}
export function safeName(label:string,ext:string,used=new Set<string>()){
let stem=label.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}_-]+/gu,"-").replace(/^[-_]+|[-_]+$/g,"").slice(0,70)||"document"
if(/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(stem))stem="file-"+stem
let name=stem+"."+ext
for(let i=2;used.has(name.toLowerCase());i++)name=stem+"-"+i+"."+ext
used.add(name.toLowerCase());return name
}
export function deepTarget(q:URLSearchParams,initial:Target){
const min=q.get("minKB"),max=q.get("maxKB")
if(min===null&&max===null)return initial
check(min!==""&&max!==""&&q.getAll("minKB").length<2&&q.getAll("maxKB").length<2,"Invalid link settings.")
const t:Target={...target,mode:min?(max?"between":"minimum"):"under",min:min||"",max:max||""}
bounds(t);return t
}
export function size(n:number){return n.toLocaleString("en-IN")+" B · "+(n/1000).toFixed(2)+" KB"}
export type Info={format:string;width:number;height:number;bytes:number;dpi?:number;alpha?:boolean;pages?:number;features?:string[];animated?:boolean}
export type Result={blob:Blob;input:Info;output:Info;target:Target;passed:boolean;preserved:boolean;warnings:string[];checks:[string,boolean][];details:string}
export function result(blob:Blob,input:Info,output:Info,t:Target,preserved:boolean,details:string,warnings:string[]=[],checks:[string,boolean][]=[]):Result{
warnings=warnings.slice();const pass=matches(blob.size,bounds(t))
checks=[["File size",pass],...checks]
if(!pass)warnings.push(blob.size<bounds(t).lo?"Below minimum. Use a higher quality source or allow larger dimensions.":output.pages?"Above maximum. Try Strong or check whether splitting is allowed.":"Above maximum. Allow smaller dimensions, use JPEG or choose stronger compression.")
return {blob,input,output,target:t,passed:checks.every(c=>c[1]),checks,preserved,details,warnings}}
