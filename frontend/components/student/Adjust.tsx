"use client"
import {useState,useRef,type PointerEvent} from "react"
import type {Edit} from "@/lib/student/image"
import {ink,original} from "@/lib/student/image"
import type {Info} from "@/lib/student/limits"
import type {Kind} from "@/lib/student/catalog"
import {Num,Tick,Select,useT,useURL} from "./shared"

export function Crop({file,s,set,passport}:{file:Blob;s:Edit;set:(p:Partial<Edit>,coalesce?:boolean)=>void;passport:boolean}){
const url=useURL(file),t=useT()
const drag=useRef<{s:Edit;dx:number;dy:number;corner:string;started:boolean}|null>(null)
const [brush,mode]=useState("crop")
function move(e:PointerEvent<HTMLDivElement>){
const d=drag.current;if(!d)return
const rect=e.currentTarget.getBoundingClientRect()
const a=(e.clientX-d.dx)/rect.width*100,b=(e.clientY-d.dy)/rect.height*100
const {x,y,w,h}=d.s
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
const r=d.corner,west=r.includes("w"),north=r.includes("n")
if(!r)set({x:clamp(x+a,0,100-w),y:clamp(y+b,0,100-h)},d.started)
else{
const left=west?clamp(x+a,0,x+w-2):x,top=north?clamp(y+b,0,y+h-2):y
set({x:left,y:top,w:west?w+x-left:clamp(w+a,2,100-left),h:north?h+y-top:clamp(h+b,2,100-top)},d.started)}
d.started=true
}
return <><div className="st-crop" onPointerDown={e=>{
const el=e.currentTarget,rect=el.getBoundingClientRect()
if(brush!=="crop"){set({marks:[...s.marks,{x:(e.clientX-rect.left)*100/rect.width,y:(e.clientY-rect.top)*100/rect.height,r:2,restore:brush==="restore"}]});return}
el.setPointerCapture(e.pointerId);drag.current={s,dx:e.clientX,dy:e.clientY,corner:(e.target as HTMLElement).dataset.corner||"",started:false}
}} onPointerMove={move} onLostPointerCapture={()=>drag.current=null} onPointerUp={()=>drag.current=null}>
<img draggable={false} src={url||undefined} alt={t("Original")}/>
<div className="st-region" style={{left:s.x+"%",top:s.y+"%",width:s.w+"%",height:s.h+"%"}}>
{["nw","ne","sw","se"].map(k=><i key={k} data-corner={k} style={{left:k[1]==="w"?0:"100%",top:k[0]==="n"?0:"100%"}}/>)}
{passport&&<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={t("Head, eye and shoulder guides")}><ellipse cx="50" cy="38" rx="27" ry="32"/><path d="M4 38 H96 M0 97 Q50 50 100 97"/></svg>}
</div></div>
<small>{t("Drag inside to move. Use the handles or crop values to resize.")}</small>
{passport&&<Select label="Background brush" items={{crop:"Move crop",erase:"Erase by tapping",restore:"Restore by tapping"}} value={brush} set={mode}/>}</>}
export function Adjust({s,set,info,file,kind,error,kit=false}:{kit?:boolean;s:Edit;set:(p:Partial<Edit>)=>void;info?:Info;file:File;kind:Kind;error:(e:string)=>void}){
const t=useT(),[padding,pad]=useState(4)
function num(key:keyof Edit,label:string,min=0,max=16384,step=1){return <Num key={key} label={label} min={min} max={max} step={step} n={Number((+s[key]).toFixed(3))} set={v=>{
const p:Partial<Edit>={[key]:v}
if(s.lock&&info&&(key==="width"||key==="height")){
let ratio=info.width*s.w/(info.height*s.h);if(Math.abs(s.rotation%180)===90)ratio=1/ratio
if(key==="width")p.height=+((v/ratio).toFixed(s.unit==="px"?0:2));else p.width=+((v*ratio).toFixed(s.unit==="px"?0:2))}
set(p)}}/>}
const tick=(key:keyof Edit,label:string)=><Tick label={label} on={!!s[key]} set={v=>set({[key]:v})}/>
function ratio(r:number){
if(!info)return
const a=info.width/info.height
const w=Math.min(100,r/a*100),h=Math.min(100,a/r*100)
set({x:(100-w)/2,y:(100-h)/2,w,h})}
return <>
{kind==="signature"&&<div className="st-stack"><Num label="Safe padding (%)" n={padding} max={30} set={pad}/><button onClick={async()=>{try{const box=await ink(file,padding);set(box);error("")}catch(e){error((e as Error).message)}}}>{t("Suggest ink crop")}</button><small>{t("Check dots and faint strokes before saving. Whitening may fade marks.")}</small>
<Tick label="Transparent PNG" on={s.transparent} set={transparent=>set({transparent,format:transparent?"png":"jpg"})}/></div>}
{kind==="passport"&&<div className="st-row">{[[35,45],[25,35],[50.8,50.8]].map(([w,h])=><button key={w} onClick={()=>set({width:w,height:h,unit:"mm",fit:"fill",lock:false})}>{w===50.8?"2 × 2 in":w+" × "+h+" mm"}</button>)}<small>{t("Examples only. Check live camera and background rules. Do not change facial features.")}</small></div>}
{kind!=="scan"&&kind!=="print"&&<Select label="Output format" items={{jpg:"JPEG",png:"PNG",webp:"WebP"}} value={s.format} set={format=>set({format,transparent:format==="png"&&s.transparent,writeDpi:format==="webp"?false:s.writeDpi})}/>}
{!kit&&kind!=="scan"&&kind!=="print"&&!s.width&&!s.height&&s.target.mode!=="none"&&<>{s.target.mode!=="minimum"&&tick("reduce","Allow smaller dimensions")}{["minimum","between","around","exact"].includes(s.target.mode)&&tick("grow","Allow larger dimensions")}</>}
<details open={kind==="passport"}><summary>{t("Dimensions and resolution")}</summary>
<div className="st-grid">{num("width","Width",0,16384,.01)}{num("height","Height",0,16384,.01)}
{!kit&&<Select label="Measure in" items={{px:"Pixels",mm:"mm",cm:"cm",in:"Inches"}} value={s.unit} set={unit=>set({unit})}/>}{num("dpi","PPI",1,2400)}</div>
{tick("lock","Lock proportions")}<button onClick={()=>set({width:s.height,height:s.width})}>{t("Swap orientation")}</button>
<Select label="Fit" value={s.fit} items={{inside:"Fit inside",fill:"Fill and crop",pad:"Fit with padding",stretch:"Stretch (distorts)"}} set={fit=>set({fit})}/>
{s.format!=="webp"&&tick("writeDpi","Write PPI metadata")}
<small>{t("Zero means automatic. Pixels control detail. PPI sets print scale. Fixed sizes disable automatic scaling.")}</small></details>
<details><summary>{t("Crop, straighten and flip")}</summary>
<div className="st-row"><button onClick={()=>set({x:0,y:0,w:100,h:100})}>{t("Full image")}</button>{[[1,1],[35,45],[4,3],[3,2]].map(([a,b])=><button key={a} onClick={()=>ratio(a/b)}>{a} ∶ {b}</button>)}</div>
<div className="st-grid">{num("x","Left %",0,100,.01)}{num("y","Top %",0,100,.01)}{num("w","Crop width %",.01,100,.01)}{num("h","Crop height %",.01,100,.01)}</div>
{info&&<div className="st-grid">{(["w","h"] as const).map(k=>{const n=k==="w"?info.width:info.height;return <Num key={k} label={k==="w"?"Crop width px":"Crop height px"} n={Math.round(s[k]*n/100)} max={n} set={v=>set({[k]:100*v/n})}/>})}</div>}
<div className="st-row"><button onClick={()=>set({rotation:(s.rotation-90)%360})}>−90°</button><button onClick={()=>set({rotation:(s.rotation+90)%360})}>+90°</button></div>
{num("rotation","Angle °",-360,360,.1)}{tick("flipX","Flip horizontally")}{tick("flipY","Flip vertically")}</details>
{(kind==="scan"||kind==="signature")&&<details><summary>{t("Perspective corners (%)")}</summary>
{["Top left","Top right","Bottom right","Bottom left"].map((label,i)=><div className="st-grid" key={i}>{["X","Y"].map((axis,j)=><Num key={axis} label={t(label)+" "+axis} n={s.points[2*i+j]} max={100} set={n=>{const points=s.points.slice();points[2*i+j]=n;set({points})}}/>)}</div>)}
<button onClick={()=>set({points:original.points})}>{t("Reset corners")}</button></details>}
<details><summary>{t("Lighting and background")}</summary>
<div className="st-grid">{num("brightness","Brightness",0,200)}{num("contrast","Contrast",0,300)}{num("saturation","Saturation",0,200)}{num("whiten","Reduce shadows",0,100)}</div>
<div className="st-row"><button onClick={()=>set({saturation:100,mono:false})}>{t("Colour")}</button><button onClick={()=>set({saturation:0,mono:false})}>{t("Grayscale")}</button><button onClick={()=>set({mono:true})}>{t("Black and white")}</button></div>
{tick("sharpen","Sharpen")}
<label>{t("JPEG background")}<input type="color" value={s.background} onChange={e=>set({background:e.target.value})}/></label>
{kind==="passport"&&<>{num("remove","Replace top-left colour (tolerance)",0,100)}<small>{t("May also remove similar colours on the subject. Tap to restore or reset.")}</small>
{num("border","Border px",0,100)}<label>{t("Name and date (optional)")}<input value={s.caption} maxLength={80} onChange={e=>set({caption:e.target.value})}/></label></>}</details>
<details open={!!info?.animated}><summary>{t("Advanced image settings")}</summary>
{s.format==="png"?tick("quantize","Reduce colours (may cause banding)"):num("minQuality","Minimum quality %",1,100)}

{info?.animated&&tick("allowFrame","Use one frame and discard animation")}</details>
</>}
