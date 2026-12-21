"use client"
import {useEffect,useRef,useState} from "react"
import {ShieldCheck} from "lucide-react"
import {original,renderImage,type Edit} from "@/lib/student/image"
import {type Info,type Result,type Target,target,result,abort,check,bounds,deepTarget} from "@/lib/student/limits"
import {encode,identify,imageInfo} from "@/lib/student/media"
import {imageJob,paper,sheet,scan,zip} from "@/lib/student/jobs"
import {type ToolDef,type Kind} from "@/lib/student/catalog"
import {Locale,useT,UploadBox,Preview,Order,Output,Facts,Num,TargetFields} from "./shared"
import {Crop,Adjust} from "./Adjust"
import {CheckFields,PdfFields,SheetFields,verify,spec,options} from "./Controls"
import dynamic from "next/dynamic"
const Kit=dynamic(()=>import("./Kit").then(m=>m.Kit))
const Reader=dynamic(()=>import("./Kit").then(m=>m.Reader))
import {Offline} from "./Offline"
import {useLanguage} from "./Language"

function initial(d:ToolDef):Edit{
const s={...original,target:{...target},reduce:false}
if(d.kind==="signature")s.target={...target,mode:"between",min:"10",max:"20"}
else if(d.kind==="pdf")s.target.max="200"
else if(d.kind==="passport")Object.assign(s,{unit:"mm",width:35,height:45,writeDpi:true,fit:"fill",lock:false})
else if(d.path==="/increase-image-size")Object.assign(s,{grow:true,target:{...target,mode:"minimum",min:"20"}})
else if(d.kind!=="photo"||!d.path.match(/compress|resizer|in-kb/))s.target.mode="none"
if(d.path==="/jpg-to-png")s.format="png"
if(d.path==="/change-image-dpi")s.writeDpi=true
return s}
async function inspect(file:Blob,password:string,signal:AbortSignal){
if((await identify(file)).format!=="pdf")return imageInfo(file)
const {openPdf,pdfInfo}=await import("@/lib/student/pdf")
const doc=await openPdf(file,password,signal)
try{return (await pdfInfo(doc,file.size,signal)).info}finally{await doc.destroy()}}
type Entry={file:File;s:Edit;past:Edit[];future:Edit[]}
type Finished={label:string;res?:Result;error?:string}
export function Workspace({tool}:{tool:ToolDef}){
const {lang,t,toggle}=useLanguage()
const [key,reset]=useState(0)
return <Locale.Provider value={t}><Offline compact/><section lang={lang} className="st-stack">
<div className="st-slot"><h1>{lang==="hi"?tool.hi:tool.name}</h1>{toggle}</div>
<div className="st-slot st-privacy"><span><ShieldCheck size={20}/>{t("Files stay on this device. No account needed.")}</span><button onClick={()=>reset(key+1)}>{t("Start over")}</button></div>
<div key={key}>{tool.kind==="reader"?<Reader/>:tool.kind==="kit"?<Kit/>:<Bench tool={tool}/>}</div></section></Locale.Provider>}
function Bench({tool}:{tool:ToolDef}){
const t=useT()
const [kind,switchTo]=useState<Kind>(tool.kind),[blank,preset]=useState(()=>initial(tool))
const [rows,update]=useState<Entry[]>([]),[index,select]=useState(0),[info,describe]=useState<Info>()
const [link,share]=useState("");const [err,error]=useState(""),[status,report]=useState(""),[done,finish]=useState<Finished[]>([]),[busy,wait]=useState(false)
const [o,optionsSet]=useState(options),[v,requirements]=useState(spec),[p,layout]=useState(paper)
const [live,preview]=useState<Blob>(),[warning,warn]=useState(""),[page,turn]=useState(1),[zoom,scale]=useState(100),[password,enter]=useState("")
const task=useRef<AbortController|null>(null),output=useRef<HTMLDivElement>(null)
const row=rows[index],file=row?.file,s=row?.s??blank
const isPDF=kind==="pdf",checker=kind==="check",printing=kind==="print",scanner=kind==="scan",multi=!isPDF&&!checker&&!printing
const image=!checker&&!isPDF,combined=scanner||printing
const res=done[combined?0:index]?.res
useEffect(()=>{
try{const entry=initial(tool);preset({...entry,target:deepTarget(new URLSearchParams(location.search),entry.target)})}catch{error("Invalid link settings. Check the limits.")}
return()=>task.current?.abort()
},[])
useEffect(()=>{
const ac=new AbortController()
describe(undefined);turn(1)
if(file){report("Reading file…")
void(async()=>{
const type=(await identify(file)).format
check(checker||(isPDF?type==="pdf":type!=="pdf"),isPDF?"Choose a PDF.":"Choose an image.")
const i=await inspect(file,o.password,ac.signal);abort(ac.signal)
describe(i);report("");error("")
})().catch(e=>{if(!ac.signal.aborted){report("");error(e.message)}})}
return()=>ac.abort()
},[file,o.password,kind])
useEffect(()=>{
let off=false
preview(undefined);warn("")
if(!image||!file||!info||busy||res)return
const id=setTimeout(async()=>{try{
const canvas=await renderImage(file,printing?{...s,unit:"mm",width:p.photoW,height:p.photoH,fit:"fill"}:s,true)
const img=await encode(canvas,"png",.9);canvas.width=1;if(!off)preview(img)
}catch(e){if(!off)warn((e as Error).message)}},240)
return()=>{off=true;clearTimeout(id)}
},[s,file,image,info,p,printing,busy,res])
function clear(){share("");task.current?.abort();finish([]);error("");report("");wait(false)}
function focus(n:number){select(n);error("");share("");turn(1)}
function add(files:File[]){
clear()
const prev=multi?rows:[]
if([...prev.map(r=>r.file),...files].reduce((n,f)=>n+f.size,0)>150e6){error("Choose a smaller batch under 150 MB.");return}
update([...prev,...files.map(file=>({file,s:scanner?{...blank,target:s.target}:s,past:[],future:[]}))]);focus(prev.length);optionsSet({...o,password:""});enter("")}
function replace(entry:Entry){clear();if(scanner)entry.s={...entry.s,target:s.target};update(rows.map((r,i)=>i===index?entry:r))}
function edit(patch:Partial<Edit>,coalesce=false){
if(row&&scanner&&patch.target){update(rows.map(r=>({...r,s:{...r.s,target:patch.target!}})));clear();return}
if(!row){preset({...s,...patch});clear();return}
replace({...row,s:{...s,...patch},past:coalesce?row.past:[...row.past.slice(-39),s],future:[]})}
function move(i:number,d:number){
clear();const a=rows.slice(),[r]=a.splice(i,1);if(d)a.splice(i+d,0,r);update(a);focus(Math.max(0,Math.min(i+d,a.length-1)))}
async function run(){
clear()
const ac=new AbortController(),signal=ac.signal;task.current=ac
wait(true)
const list:Finished[]=[]
try{
const progress=(n:number)=>{if(!signal.aborted)report(t("Processing")+" · "+n)}
bounds(s.target);report("Processing")
if(checker&&info){
const checks=verify(info,file,v)
list.push({label:"checked",res:result(file,info,info,s.target,true,"Original bytes",[],checks)})
}else if(isPDF||combined){
const src=printing?await sheet(file,s,p,signal):scanner?await scan(rows.map(r=>r.file),rows.map(r=>r.s),signal,progress):file
abort(signal)
const {processPdf}=await import("@/lib/student/pdf")
const out=await processPdf(src,s.target,o,signal,progress)
list.push({label:printing?"print-sheet":scanner?"scan":"document",res:combined?{...out,preserved:false}:out})
}else for(const [i,r] of rows.entries()){
abort(signal)
const label=kind+"-"+(i+1)
try{list.push({label,res:await imageJob(r.file,r.s,signal,n=>report(t("Processing")+" "+(i+1)+"/"+rows.length+" · "+n))})}
catch(e){abort(signal);list.push({label,error:(e as Error).message})}}
abort(signal);finish(list);report("");setTimeout(()=>output.current?.focus(),30)
}catch(e){if(!signal.aborted){error((e as Error).message);report("")}}
finally{if(!signal.aborted)wait(false)}}
const pages=res?.output.pages||info?.pages||1
const canFix=info&&(info.pages?(!v.format||v.format==="pdf"):["","jpg","png","webp","pdf"].includes(v.format))
return <div className="st-stack">
{!busy&&<UploadBox multiple={multi} images={image} pdf={isPDF} title={file?multi?"Add images":"Replace file":kind==="photo"?"Choose photo":kind==="signature"?"Choose signature":isPDF?"Choose PDF":"Choose file"} onFiles={add}/>}
{(isPDF||checker)&&file&&<details open={err.startsWith("Password")}><summary>{t("Password protected PDF")}</summary>
<div className="st-row"><label>{t("Password")}<input type="password" value={password} autoComplete="off" onChange={e=>enter(e.target.value)}/></label>
<button disabled={busy} onClick={()=>{clear();optionsSet({...o,password})}}>{t("Open PDF")}</button></div></details>}
{multi&&rows.length>0&&<fieldset disabled={busy} className="st-stack">{rows.map((r,i)=><div key={i} className="st-slot"><button aria-pressed={index===i} onClick={()=>focus(i)}>{i+1}. {r.file.name} {done[i]?.res?.passed?"✓":done[i]?"!":""}</button><Order first={!i} last={i===rows.length-1} move={d=>move(i,d)}/></div>)}
{!scanner&&rows.length>1&&<button onClick={()=>{clear();update(rows.map(r=>({...r,s,past:[...r.past.slice(-39),r.s],future:[]})))}}>{t("Apply these settings to all")}</button>}</fieldset>}
{err&&<p role="alert">{t(err)}</p>}
<div className="st-columns">
<div className="st-card st-stack">
<fieldset className="st-stack" disabled={busy}>
{printing?<SheetFields v={p} set={patch=>{clear();layout({...p,...patch})}}/>:<TargetFields value={s.target} set={(target:Target)=>edit({target})} pdf={isPDF||scanner||!!info?.pages}/>}
{!printing&&s.target.unit==="KB"&&!s.target.binary&&!s.target.margin&&!s.target.strict&&["under","between","minimum"].includes(s.target.mode)&&<details><summary>{t("Share size settings")}</summary><button onClick={()=>{try{bounds(s.target);const url=new URL(location.pathname,location.origin);if(s.target.mode!=="under")url.searchParams.set("minKB",s.target.min);if(s.target.mode!=="minimum")url.searchParams.set("maxKB",s.target.max);share(url.href)}catch(e){error((e as Error).message)}}}>{t("Create link")}</button>{link&&<label>{t("Size limits only")}<input readOnly value={link} onFocus={e=>e.target.select()}/></label>}</details>}
{isPDF&&<PdfFields o={o} set={patch=>{clear();optionsSet({...o,...patch})}}/>}
{checker&&<CheckFields v={v} pdf={!!info?.pages} set={patch=>{clear();requirements({...v,...patch})}}/>}
{image&&file&&info&&<Adjust file={file} s={s} info={info} set={edit} kind={kind} error={error}/>}
{scanner&&<small>{t("Image adjustments apply to this page. The selected size limit applies to the complete PDF.")}</small>}
</fieldset>
{status&&<p role="status">{t(status)}</p>}
{busy?<button onClick={()=>{clear();report("Cancelled")}}>{t("Cancel")}</button>:<button className="main" disabled={!info} onClick={run}>{t(checker?"Check my file":combined?"Create PDF":rows.length>1?"Prepare all":"Make my file ready")}</button>}
</div>
<div className="st-card st-stack">
<h2>{t("Preview")}</h2>
{!file&&<p>{t("Choose a file to see its actual format and size.")}</p>}
{info&&file&&<><Facts info={info}/>
{image&&<fieldset disabled={busy} className="st-row">
<button disabled={!row.past.length} onClick={()=>replace({...row,past:row.past.slice(0,-1),s:row.past.at(-1)!,future:[s,...row.future]})}>{t("Undo")}</button>
<button disabled={!row.future.length} onClick={()=>replace({...row,s:row.future[0],future:row.future.slice(1),past:[...row.past,s]})}>{t("Redo")}</button>
<button onClick={()=>edit(blank)}>{t("Reset edits")}</button></fieldset>}
{pages>1&&<Num label="Page" n={page} min={1} max={pages} set={n=>turn(Math.max(1,Math.min(pages,Math.floor(n))))}/>}
<label>{t("Zoom")} {zoom}%<input type="range" min={50} max={300} step={10} value={zoom} onChange={e=>scale(Number(e.target.value))}/></label>
<div className="st-scroll" tabIndex={0} aria-label={t("Preview")} role="region"><div style={{width:zoom+"%"}} className="st-stack">
{image&&!busy?<Crop file={file} s={s} set={edit} passport={kind==="passport"}/>:<Preview blob={file} page={page} password={o.password}/>}
{!checker&&(res||live)&&<Preview label={res?"Result":"Draft"} blob={res?.blob??live} page={page} password={o.password}/>}</div></div>
{warning&&<p role="alert">{t(warning)}</p>}</>}
<div className="st-stack" tabIndex={-1} ref={output}>
{!busy&&info&&(err||done.some(item=>item.error))&&<button onClick={run}>{t("Retry processing")}</button>}
{done[index]?.error&&<p role="alert">{t(done[index].error!)}</p>}
{res&&<><Output res={res} label={done[combined?0:index].label} checker={checker}/>
{isPDF&&!res.passed&&<div className="st-row"><a href="/split-pdf">{t("Split PDF")}</a><a href="/remove-pages">{t("Remove pages (server)")}</a></div>}
{checker&&canFix&&<button onClick={()=>{edit({format:v.format||"jpg",width:v.width,height:v.height,writeDpi:!!v.dpi,dpi:v.dpi||300,lock:false});switchTo(info?.pages?"pdf":v.format==="pdf"?"scan":"photo")}}>{t("Fix this problem")}</button>}
{printing&&<a href="#print" onClick={e=>{e.preventDefault();const url=URL.createObjectURL(res.blob);window.open(url,"_blank","noopener,noreferrer");setTimeout(()=>URL.revokeObjectURL(url),60000)}}>{t("Open print PDF")}</a>}</>}
{done.length>1&&<button disabled={!done.some(r=>r.res?.passed)} onClick={()=>zip(done).catch(e=>error(e.message))}>{t("Download valid ZIP")}</button>}
</div></div></div></div>}