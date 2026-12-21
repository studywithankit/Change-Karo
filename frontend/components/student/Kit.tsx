"use client"
import {useEffect,useRef,useState} from "react"
import {defaultLabels,slot,parseRules,prepare,download,zip,type Rule} from "@/lib/student/jobs"
import {type Result,check,abort} from "@/lib/student/limits"
import {parseRequirements,categories,historical} from "@/lib/student/reader"
import {original,type Edit} from "@/lib/student/image"
import {Adjust,Crop} from "./Adjust"
import {imageInfo} from "@/lib/student/media"
import {type Info} from "@/lib/student/limits"
import {useT,Num,Select,Tick,Preview,Output,Order,UploadBox} from "./shared"
function SlotImage({file,settings,rule,commit}:{file:File;settings:Edit;rule:Rule;commit:(s:Edit)=>void}){
const [info,set]=useState<Info>(),[err,error]=useState("")
useEffect(()=>{let active=true;set(undefined);error("");imageInfo(file).then(i=>{if(active)set(i)}).catch(e=>{if(active)error(e.message)});return()=>{active=false}},[file])
const s={...settings,format:rule.format,width:rule.width,height:rule.height,writeDpi:!!rule.dpi,dpi:rule.dpi||settings.dpi,reduce:rule.reduce,unit:"px"}
const change=(v:Partial<Edit>)=>commit({...s,...v})
return <div className="st-stack">{info&&<><Crop file={file} s={s} set={change} passport={false}/><Adjust kit file={file} info={info} s={s} kind={/sign|हस्ताक्षर/i.test(rule.label)?"signature":"photo"} set={change} error={error}/></>}{err&&<p role="alert">{err}</p>}</div>}
type Entry={settings?:Edit;rule:Rule;file?:File;res?:Result;error?:string}
export function Kit({seed}:{seed?:Rule[]}){
const t=useT()
const [preview,show]=useState(-1);const [rows,update]=useState<Entry[]>(()=>(seed??defaultLabels.map(slot)).map(rule=>({rule})))
const [active,set]=useState(-1),[count,done]=useState(0),[err,error]=useState("")
const task=useRef<AbortController|null>(null)
useEffect(()=>()=>task.current?.abort(),[])
const busy=active!==-1
const change=(i:number,p:Partial<Entry>)=>update(prev=>prev.map((row,n)=>n===i?{...row,res:undefined,error:"",...p}:row))
const edit=(i:number,p:Partial<Rule>)=>change(i,{rule:{...rows[i].rule,...p}})
const total=rows.filter(r=>r.file).length,passed=rows.filter(r=>r.res?.passed).length
async function run(indices:number[]){
error("");done(0);const controller=new AbortController();task.current=controller
for(const i of indices){
if(controller.signal.aborted)break
const {rule,file,settings}=rows[i];if(!file)continue
set(i);change(i,{})
try{
const res=await prepare(file,rule,controller.signal,()=>{},settings)
abort(controller.signal);change(i,{res})
}catch(e){change(i,{error:controller.signal.aborted?"Cancelled":(e as Error).message})}
done(n=>n+1)
}
set(-1)}
const all=rows.map((_,i)=>i)
return <div className="st-stack">
<div className="st-card st-stack"><h2>{t("Application checklist")}</h2>
<p aria-live="polite">{passed} / {total} {t("files match")} · {count} {t("checks completed")}</p>
<progress value={passed} max={total||1} aria-label={t("Requirements met")}/>
<div className="st-row">
{busy?<button onClick={()=>task.current?.abort()}>{t("Cancel")}</button>:<>
<button className="main" disabled={!total} onClick={()=>run(all)}>{t("Prepare all")}</button>
<button disabled={!rows.some(r=>r.error||r.res&&!r.res.passed)} onClick={()=>run(all.filter(i=>rows[i].error||rows[i].res&&!rows[i].res?.passed))}>{t("Retry failed files")}</button>
<button disabled={!passed} onClick={()=>zip(rows.map(r=>({label:r.rule.label,res:r.res}))).catch(e=>error(e.message))}>{t("Download valid ZIP")}</button>
<button onClick={()=>{update(rows.map(({rule})=>({rule})));done(0);error("")}}>{t("Clear all files")}</button></>}</div>
{total>0&&passed===total&&<strong>{t("Your files match the requirements you entered.")}</strong>}
{err&&<p role="alert">{t(err)}</p>}</div>
<fieldset disabled={busy} className="st-stack">
<div className="st-row"><button disabled={rows.length>=100} onClick={()=>update([...rows,{rule:slot("Document "+(rows.length+1),2)}])}>+ {t("Add document")}</button>
<button onClick={()=>download(new Blob([JSON.stringify(rows.map(r=>r.rule),null,2)],{type:"application/json"}),"requirements.json")}>{t("Save settings as JSON")}</button>
<label>{t("Import settings")}<input type="file" accept=".json" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;try{check(f.size<=100000,"Settings file too large.");const next=parseRules(await f.text());if(!total||confirm(t("Replace all current slots?"))){update(next.map(rule=>({rule})));done(0);error("")}}catch{error("Invalid settings file.")}}}/></label></div>
<small>{t("Settings contain labels and limits only. Keep names anonymous.")}</small>
{rows.map(({rule:r,file,res,settings,error:issue},i)=><div key={i} className="st-card st-stack">
<div className="st-slot"><strong>{i+1}. {t(r.label)}</strong><span>{t(active===i?"Processing":issue?"Needs attention":res?res.passed?"Requirements met":"Unable to meet requirements":file?"Ready to process":"Not added")}</span>
<Order first={i===0} last={i===rows.length-1} move={d=>{const a=rows.slice(),[row]=a.splice(i,1);if(d)a.splice(i+d,0,row);update(a);done(0)}}/></div>
<div className="st-fields">
<label>{t("Choose file")}<input key={file?.name||"empty"} type="file" accept="image/*,application/pdf" onChange={e=>change(i,{file:e.target.files?.[0],settings:undefined})}/></label>
<Select label="Format" value={r.format} items={{"":"Choose format",jpg:"JPEG",png:"PNG",webp:"WebP",pdf:"PDF"}} set={format=>edit(i,{format,dpi:format==="webp"?0:r.dpi})}/>
{(["min","max"] as const).map(k=><label key={k}>{t(k==="min"?"Minimum size":"Maximum size")} KB<input inputMode="decimal" value={r[k]} onChange={e=>edit(i,{[k]:e.target.value})}/></label>)}
</div>
<details open={preview===i} onToggle={e=>{if(e.currentTarget.open)show(i);else show(n=>n===i?-1:n)}}><summary>{t("Edit requirements and preview")}</summary>
<label>{t("File label")}<input maxLength={80} value={r.label} onChange={e=>edit(i,{label:e.target.value})}/></label>
{r.format==="pdf"?<Tick label="Strong compression" on={r.strong} set={strong=>edit(i,{strong})}/>:<>
<div className="st-grid">{(["width","height","dpi"] as const).map(k=><Num key={k} label={k==="width"?"Width":k==="height"?"Height":"PPI"} n={r[k]} set={v=>edit(i,{[k]:v})}/>)}</div>
<Tick label="Allow smaller dimensions" on={r.reduce} set={reduce=>edit(i,{reduce})}/></>}
<Tick label="Exclude boundaries" on={r.strict} set={strict=>edit(i,{strict})}/>
{preview===i&&file&&<div className="st-grid">{r.format&&r.format!=="pdf"?<SlotImage file={file} rule={r} settings={settings||original} commit={next=>change(i,{settings:next,rule:{...r,width:next.width,height:next.height,format:next.format,dpi:next.writeDpi?next.dpi:0,reduce:next.reduce}})}/>:<Preview blob={file}/>}{res&&<Preview label="Result" blob={res.blob}/>}</div>}</details>
{file&&<div className="st-row"><button onClick={()=>run([i])}>{t("Prepare file")}</button><button onClick={()=>change(i,{file:undefined})}>{t("Clear file")}</button></div>}
{issue&&<p role="alert">{t(issue)}</p>}{res&&<Output res={res} label={r.label}/>}
</div>)}</fieldset></div>}
export function Reader(){
const t=useT(),[text,write]=useState(""),[progress,report]=useState(""),[busy,set]=useState(false),[seed,start]=useState<Rule[]>(),[exam,choose]=useState("")
const task=useRef<AbortController|null>(null)
useEffect(()=>()=>task.current?.abort(),[])
async function read(file:File){
const ac=new AbortController();task.current=ac;set(true);report("Reading file…")
try{const {readNotice}=await import("@/lib/student/ocr")
const output=await readNotice(file,ac.signal,report);abort(ac.signal);write(output);report("Review OCR carefully. Text is limited to 30,000 characters.")}
catch(e){if(!ac.signal.aborted)report((e as Error).message)}finally{if(task.current===ac)set(false)}}
const items=parseRequirements(text)
if(seed)return <><button onClick={()=>start(undefined)}>{t("Return to instructions")}</button><Kit seed={seed}/></>
return <div className="st-columns">
<div className="st-card st-stack"><h2>{t("Form instructions")}</h2>
{busy?<button onClick={()=>{task.current?.abort();report("Cancelled");set(false)}}>{t("Cancel")}</button>:<UploadBox onFiles={list=>read(list[0])} title="Screenshot or PDF"/>}
<p role="status">{t(progress)}</p>
<label>{t("Paste or correct text")}<textarea disabled={busy} rows={7} maxLength={30000} value={text} onChange={e=>write(e.target.value)} placeholder="Photo 20–50 KB JPG 200 × 230 px…"/></label>
<button disabled={busy} onClick={()=>{write("");report("");choose("")}}>{t("Clear all")}</button>
<Select label="Exam templates" value={exam} items={{"":"Choose a category",...Object.fromEntries(categories.map(c=>[c,c]))}} set={v=>{if(!busy){choose(v);write("")}}}/>
{exam===historical.name?<div className="st-note"><strong>{historical.notification} · {historical.status}</strong><p>{historical.instructions}</p><p>JPG · 30–49 KB · ≥140 × 60 px · ≥100 DPI · 35 × 20 mm</p>
<a href={historical.url} target="_blank" rel="noopener noreferrer">{t("Official notice")} · 13.5.1 · p.18</a><small>{historical.verified} · {t("Recheck by")} {historical.review}</small>
<button onClick={()=>write("Signature JPG 30-49 KB. Minimum 140 by 60 pixels. Scan at least 100 dots per inch. Check the original notice.")}>{t("Copy example limits")}</button></div>:exam&&<small>{t("Blank template. Check your cycle’s official notice.")}</small>}
</div>
<div className="st-card st-stack"><h2>{t("Review requirements")}</h2>
{!items.length&&<p>{t("No requirements found. Enter settings manually or paste a notice.")}</p>}
{items.map((i,n)=><div className="st-note" key={n}><strong>{i.label} · {i.format||"?"}</strong>
<p>{i.min||"?"} – {i.max||"?"} KB · {i.width||"?"} × {i.height||"?"} px · {i.dpi||"?"} PPI</p>
<small>{i.source}</small>{i.warnings.map((w,k)=><small key={k}>⚠ {t(w)}</small>)}</div>)}
<small>{t("Confirm the interpretation and edit each slot before choosing files. No government affiliation or guarantee of acceptance.")}</small>
<button className="main" disabled={busy} onClick={()=>start(items.length?items.map(i=>({...slot(i.label,0),format:i.format||"",width:i.width,height:i.height,dpi:i.dpi,min:i.min,max:i.max,strict:i.strict})):defaultLabels.map(slot))}>{t(items.length?"Confirm and continue":"Enter manually")}</button></div></div>}
