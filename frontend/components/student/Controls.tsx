import {useT,Num,Tick,Select} from "./shared"
import type {Options} from "@/lib/student/pdf"
import {paper} from "@/lib/student/jobs"
import type {Info} from "@/lib/student/limits"
export const options:Options={mode:"balanced",quality:75,edge:1600,gray:false,raster:false,consent:false,password:""}
export function PdfFields({o,set}:{o:Options;set:(p:Partial<Options>)=>void}){
const t=useT()
return <><Select label="Compression" value={o.mode} set={mode=>set({mode})} items={{preserve:"Preserve images",balanced:"Balanced",strong:"Strong",custom:"Custom"}}/>
<details open={o.mode==="custom"}><summary>{t("Advanced PDF settings")}</summary>
<Num label="Longest edge (px)" n={o.edge} min={240} max={4000} set={edge=>set({edge})}/>
{o.mode==="custom"&&<Num label="Quality %" n={o.quality} min={10} max={100} set={quality=>set({quality})}/>}
<Tick label="Make image-only pages" on={o.raster} set={raster=>set({raster,consent:false,gray:false})}/>
{o.raster&&<><Tick label="Grayscale" on={o.gray} set={gray=>set({gray})}/><Tick label="I accept losing searchable text, forms, signatures, accessibility tags, links, annotations, attachments and bookmarks." on={o.consent} set={consent=>set({consent})}/></>}</details>
<small>{t("Keep a backup. Signed or restricted PDFs may only be inspected. Check every page before use.")}</small></>}
export const spec={format:"",width:0,height:0,ratio:0,dpi:0,pages:0,opaque:false}
export function verify(i:Info,file:File,s:typeof spec){
const ext=file.name.split(".").pop()?.toLowerCase().replace(/^jpeg$/,"jpg").replace(/^heif$/,"heic")
const checks:[string,boolean][]=[["Readable",true],["File extension",ext===i.format],["Format",!s.format||s.format===i.format]]
if(i.pages){if(s.pages)checks.push(["Pages",i.pages===s.pages])}
else {
if(s.width)checks.push(["Width",i.width===s.width])
if(s.height)checks.push(["Height",i.height===s.height])
if(s.ratio)checks.push(["Aspect ratio",Math.abs(i.width/i.height-s.ratio)<.001])
if(s.dpi)checks.push(["Resolution",i.dpi===s.dpi])
if(s.opaque)checks.push(["Opaque",i.alpha===false])}
return checks}
export function CheckFields({v,set,pdf}:{v:typeof spec;set:(p:Partial<typeof spec>)=>void;pdf:boolean}){
const t=useT()
return <><Select label="Required format" value={v.format} set={format=>set({format})} items={{"":"Any",jpg:"JPEG",png:"PNG",webp:"WebP",pdf:"PDF"}}/>
<small>{t("Optional exact values. Leave blank to skip.")}</small>
{pdf?<Num label="Pages" n={v.pages} set={pages=>set({pages})}/>:<div className="st-grid">
<Num label="Width" n={v.width} set={width=>set({width})}/><Num label="Height" n={v.height} set={height=>set({height})}/>
<Num label="Width ÷ height" n={v.ratio} step={.001} set={ratio=>set({ratio})}/><Num label="PPI" n={v.dpi} set={dpi=>set({dpi})}/>
<Tick label="Opaque only" on={v.opaque} set={opaque=>set({opaque})}/></div>}</>}
export function SheetFields({v,set}:{v:typeof paper;set:(p:Partial<typeof paper>)=>void}){
const t=useT()
return <><h2>{t("Print layout")} · mm</h2>
<div className="st-row">{([["A4",210,297],["A5",148,210],["4 × 6",101.6,152.4],["5 × 7",127,177.8],["Letter",215.9,279.4]] as const).map(([l,width,height])=><button key={l} onClick={()=>set({width,height})}>{l}</button>)}</div>
<div className="st-grid">{(["width","height","photoW","photoH","margin","gapX","gapY","copies"] as const).map((k,i)=><Num key={k} n={v[k]} label={["Paper width","Paper height","Photo width","Photo height","Margins","Column gap","Row gap","Copies"][i]} step={i===7?1:.1} set={n=>set({[k]:n})}/>)}</div>
<Tick label="Landscape" on={v.landscape} set={landscape=>set({landscape})}/><Tick label="Cutting lines" on={v.lines} set={lines=>set({lines})}/><Tick label="Solid borders" on={v.border} set={border=>set({border})}/>
<small>{t("Photos are cropped to fill. Open the PDF and print at actual size with scaling disabled.")}</small></>}