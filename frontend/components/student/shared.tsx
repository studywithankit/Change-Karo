"use client"
import {createContext,useContext,useEffect,useState,useRef} from "react"
import {Camera,Upload,Download,CheckCircle2,AlertTriangle,ArrowUp,ArrowDown,Trash2} from "lucide-react"
import {type Info,type Result,type Target,type Mode,size,safeName,bounds} from "@/lib/student/limits"
import {download} from "@/lib/student/jobs"
import {identify,imageInfo} from "@/lib/student/media"
export const Locale=createContext((key:string)=>key)
export const useT=()=>useContext(Locale)
export function Num({label,n,set,min=0,max=16384,step=1}:{label:string;n:number;set:(v:number)=>void;min?:number;max?:number;step?:number}){
const t=useT()
return <label>{t(label)}<input aria-label={t(label)} type="number" min={min} max={max} step={step} value={n||n===0&&min<0?n:""} placeholder="0" onChange={e=>set(Number(e.target.value))}/></label>}
export function Select({label,value,set,items}:{label:string;value:string;set:(s:string)=>void;items:Record<string,string>}){
const t=useT();return <label>{t(label)}<select aria-label={t(label)} value={value} onChange={e=>set(e.target.value)}>{Object.entries(items).map(([k,v])=><option key={k} value={k}>{t(v)}</option>)}</select></label>}
export function Tick({label,on,set}:{label:string;on:boolean;set:(v:boolean)=>void}){
const t=useT();return <label className="st-tick"><input type="checkbox" checked={on} onChange={e=>set(e.target.checked)}/>{t(label)}</label>}
export function UploadBox({onFiles,multiple=false,images=false,pdf=false,title="Choose file"}:{onFiles:(files:File[])=>void;multiple?:boolean;images?:boolean;pdf?:boolean;title?:string}){
const t=useT(),input=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null)
const send=(files:FileList|null)=>{if(files?.length)onFiles(Array.from(files).slice(0,multiple?undefined:1))}
useEffect(()=>{const paste=(e:ClipboardEvent)=>{if(!(e.target as Element)?.matches("input,textarea"))send(e.clipboardData?.files??null)};window.addEventListener("paste",paste);return()=>window.removeEventListener("paste",paste)})
const [active,drag]=useState(false)
return <div className={"st-upload"+(active?" active":"")} onDragOver={e=>{e.preventDefault();drag(true)}} onDragLeave={()=>drag(false)} onDrop={e=>{e.preventDefault();drag(false);send(e.dataTransfer.files)}}>
<input ref={input} type="file" hidden multiple={multiple} accept={pdf?"application/pdf":images?"image/*":"image/*,application/pdf"} onChange={e=>{send(e.target.files);e.target.value=""}}/>
<button className="main" onClick={()=>input.current?.click()}><Upload size={18}/>{t(title)}</button>
{!pdf&&<><input hidden type="file" ref={camera} accept="image/*" capture="environment" onChange={e=>{send(e.target.files);e.target.value=""}}/><button onClick={()=>camera.current?.click()}><Camera size={18}/>{t("Camera")}</button></>}
<small>{t("Or drop a file here or paste it")}</small></div>}
export function TargetFields({value:v,set,pdf=false}:{value:Target;set:(v:Target)=>void;pdf?:boolean}){
const t=useT()
const update=(p:Partial<Target>)=>set({...v,...p})
const presets=(arr:number[])=><div className="st-row">{arr.map(n=><button key={n} aria-pressed={v.unit==="KB"&&v.max===String(n)&&v.mode==="under"} onClick={()=>update({max:String(n),unit:"KB",mode:"under"})}>{n>=1000?n/1000+" MB":n+" KB"}</button>)}</div>
let message=""
try{const b=bounds(v);message=b.hi===Infinity?"≥ "+b.lo+" B":b.lo+" – "+b.hi+" B"}catch(e){message=(e as Error).message}
return <div className="st-stack">
<h2>{t("Required file size")}</h2>
{presets(pdf?[100,200,500,1000]:[20,50,100,200])}
<details><summary>{t("More sizes")}</summary>{presets(pdf?[300,2000]:[10,15,25,30,40,60,80,150,250,300,500,1000,2000,5000])}</details>
<div className="st-grid">
<Select label="Limit" value={v.mode} items={{under:"Under",atMost:"At most",between:"Between",minimum:"At least",around:"About ±5%",exact:"Exact",none:"No size limit"}} set={mode=>update({mode:mode as Mode})}/>
{v.mode!=="none"&&<Select label="Units" value={v.unit} set={u=>update({unit:u as Target["unit"]})} items={{B:"Bytes",KB:v.binary?"KiB":"KB",MB:v.binary?"MiB":"MB"}}/>}
{(["min","max"] as const).map(k=>(k==="min"?["between","minimum"].includes(v.mode):!["none","minimum"].includes(v.mode))&&<label key={k}>{t(k==="min"?"Minimum size":["around","exact"].includes(v.mode)?"Target size":"Maximum size")}<input type="text" inputMode="decimal" value={v[k]} onChange={e=>update({[k]:e.target.value})}/></label>)}
</div>
{v.mode!=="none"&&<><small>{t(message)} · 1 {v.binary?"KiB = 1024":"KB = 1000"} {t("bytes")}</small>
<details><summary>{t("Advanced limits")}</summary>
<Tick label="Use 1024 bytes per unit" on={v.binary} set={binary=>update({binary})}/>
{["minimum","between"].includes(v.mode)&&<Tick label="Exclude boundaries" on={v.strict} set={strict=>update({strict})}/>}
{["under","atMost","between"].includes(v.mode)&&<Num label="Safety margin (bytes)" n={v.margin} max={1e9} set={margin=>update({margin})}/>}
</details></>}</div>}
export function Facts({info:i}:{info:Info}){
const t=useT()
return <div className="st-facts"><strong>{i.format.toUpperCase()} · {size(i.bytes)}</strong><small>{i.width} × {i.height} {i.pages?`pt · ${i.pages} ${t("pages")}`:`px · ${i.dpi?i.dpi+" PPI":t("PPI unknown")} · ${t(i.alpha?"Transparent":"Opaque")}`}</small>{i.features?.map(f=><small key={f}>{t(f)}</small>)}</div>}
export function useURL(blob?:Blob){
const [url,set]=useState("")
useEffect(()=>{if(!blob){set("");return}const u=URL.createObjectURL(blob);set(u);return()=>URL.revokeObjectURL(u)},[blob])
return url}
export function Preview({blob,password="",label="Original",page=1}:{blob?:Blob;password?:string;label?:string;page?:number}){
const t=useT()
const [display,set]=useState<Blob>(),[err,error]=useState("")
const url=useURL(display)
useEffect(()=>{
const ac=new AbortController()
set(undefined);error("")
if(blob)void(async()=>{
const kind=await identify(blob)
if(kind.format==="pdf"){const {openPdf,pageImage}=await import("@/lib/student/pdf");const doc=await openPdf(blob,password,ac.signal)
try{const img=await pageImage(doc,Math.min(page,doc.numPages),1200,.93,false,ac.signal);if(!ac.signal.aborted)set(img)}finally{await doc.destroy()}}
else{await imageInfo(blob);if(!ac.signal.aborted)set(blob)}
})().catch(e=>{if(!ac.signal.aborted)error(e.message)})
return()=>ac.abort()
},[blob,password,page])
return <figure><figcaption>{t(label)}</figcaption>{url?<img src={url} alt={t(label)} />:<small>{t(err||"Reading file…")}</small>}</figure>}
export function Output({res,label="prepared",checker=false}:{res:Result;label?:string;checker?:boolean}){
const t=useT()
const requirement=res.target.mode==="under"?`${t("Under")} ${res.target.max} ${res.target.unit}`:res.target.mode==="atMost"?`${t("At most")} ${res.target.max} ${res.target.unit}`:res.target.mode==="between"?`${res.target.min}–${res.target.max} ${res.target.unit}`:res.target.mode==="minimum"?`${t("At least")} ${res.target.min} ${res.target.unit}`:t("No size limit")
return <div className={"st-stack st-out "+(res.passed?"pass":"warn")} role="status">
<h3>{res.passed?<CheckCircle2 size={20}/>:<AlertTriangle size={20}/>}{t(res.passed?"Requirements met":"Needs attention")}</h3>
<Facts info={res.output}/>
<div className="st-result-size"><strong>{t("Required")}: {requirement}</strong><strong>{t("Actual")}: {size(res.blob.size)}</strong></div>
<small>{t(res.details)}</small>
{res.checks.map(([key,ok])=><span key={key}>{ok?"✓":"✗"} {t(key)} · {t(ok?"Passed":"Needs correction")}</span>)}
{res.warnings.map((w,i)=><small key={i}>{t(w)}</small>)}
{!checker&&<button className={res.passed?"main":""} aria-label={t(res.preserved?"Download original":res.passed?"Download file":"Download best attempt")+" · "+size(res.blob.size)} onClick={()=>download(res.blob,safeName(label,res.output.format))}><Download size={17}/>{t(res.preserved?"Download original":res.passed?"Download file":"Download best attempt")} · {size(res.blob.size)}</button>}
</div>}
export function Order({move,first,last}:{move:(n:number)=>void;first:boolean;last:boolean}){
const t=useT()
return <div className="st-row">{[[-1,ArrowUp,"Move up"],[1,ArrowDown,"Move down"],[0,Trash2,"Remove"]].map(([n,I,label])=>{const Icon=I as typeof ArrowUp;return <button key={String(label)} aria-label={t(String(label))} disabled={n===-1?first:n===1?last:false} onClick={()=>move(Number(n))}><Icon size={16}/></button>})}</div>}
