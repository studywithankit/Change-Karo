"use client"
import {useEffect,useRef,useState} from "react"
import type {PDFDocumentProxy} from "pdfjs-dist"
import {useRouter} from "next/navigation"
import {useFileStore} from "./FileStore"
import {clamp,detect,full,pdfBox,selectPages,valid,type Rect} from "./geometry"
import ThemeToggle from "./ThemeToggle"
import "./crop.css"

type Doc=PDFDocumentProxy
type Maps=Record<number,Rect>
const viewOf=async(doc:Doc,i:number)=>(await doc.getPage(i+1)).getViewport({scale:1})
async function render(doc:Doc,i:number,size:number){
 const page=await doc.getPage(i+1), base=page.getViewport({scale:1})
 const viewport=page.getViewport({scale:Math.min(size/base.width,4000/base.height)})
 const c=document.createElement("canvas")
 c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height)
 const ctx=c.getContext("2d")!
 await page.render({canvasContext:ctx,viewport}).promise
 return {c,ctx,base,viewport}
}
function PageImage({doc,i,size,rect=full}:{doc:Doc;i:number;size:number;rect?:Rect}){
 const ref=useRef<HTMLCanvasElement>(null),[ratio,setRatio]=useState(0)
 useEffect(()=>{
 let live=true
 const el=ref.current!
 el.width=120;el.height=155
 const obs=new IntersectionObserver(entries=>{
 if(!entries.some(e=>e.isIntersecting))return
 obs.disconnect()
 render(doc,i,size).then(({c})=>{
 if(!live)return
 setRatio(c.width/c.height);el.width=c.width;el.height=c.height;el.getContext("2d")!.drawImage(c,0,0)
 }).catch(()=>{if(live)el.getContext("2d")?.fillText("Preview unavailable",4,24)})
 })
 obs.observe(el)
 return ()=>{live=false;obs.disconnect()}
 },[doc,i,size])
 const [x,y,r,b]=rect
 return <div style={{overflow:"hidden",aspectRatio:ratio?String(ratio*(r-x)/(b-y)):undefined}}><canvas ref={ref} style={{width:100/(r-x)+"%",maxWidth:"none",display:"block",marginLeft:-100*x/(r-x)+"%",clipPath:"inset("+y*100+"% 0 "+(1-b)*100+"% 0)",transform:"translateY("+(-y*100)+"%)"}}/></div>
}
export default function CropWorkspace(){
 const [doc,setDoc]=useState<Doc>(),[src,setSrc]=useState<File>(),[i,setI]=useState(0)
 const [dims,setDims]=useState([612,792]),[zoom,setZoom]=useState(1),[guides,setGuides]=useState(true)
 const [history,setHistory]=useState<Maps[]>([{}]),[pos,setPos]=useState(0)
 const map=history[pos],box=map[i]||full,[l,t,r,b]=box
 const [scope,setScope]=useState("Current"),[range,setRange]=useState(""),[unit,setUnit]=useState("mm")
 const [busy,setBusy]=useState(""),[msg,setMsg]=useState(""),[panel,setPanel]=useState(false)
 const [pad,setPad]=useState(3),[threshold,setThreshold]=useState(230),[mirror,setMirror]=useState(false)
 const [mode,setMode]=useState("Basic"),[snap,setSnap]=useState(true),[compare,setCompare]=useState("Edit")
 const [fit,setFit]=useState(600),[fixed,setFixed]=useState(false),[hand,setHand]=useState(false)
 const cancel=useRef(false),stage=useRef<HTMLDivElement>(null),paper=useRef<HTMLDivElement>(null)
 const {setEditorFile}=useFileStore(),router=useRouter()
 const [W,H]=dims, mm=25.4/72, factor=unit==="mm"?mm:unit==="cm"?mm/10:unit==="in"?1/72:1
 const X=unit==="%"?100:W*factor,Y=unit==="%"?100:H*factor
 const label=(n:number)=>Number(n.toFixed(2))
 function commit(next:Maps){
 const list=[...history.slice(0,pos+1),next].slice(-60)
 setHistory(list);setPos(list.length-1);setMsg("")
 }
 function change(a:Rect){
 if(!valid(a)){setMsg("Keep the selection inside the page with positive width and height.");return}
 commit({...map,[i]:a})
 }
 useEffect(()=>()=>{void doc?.destroy()},[doc])
 useEffect(()=>{
 if(!doc)return
 let live=true
 viewOf(doc,i).then(v=>{if(live)setDims([v.width,v.height])}).catch(()=>setMsg("Cannot read this page."))
 const area=stage.current!
 const obs=new ResizeObserver(()=>setFit(Math.min(area.clientWidth-44,(area.clientHeight-48)*W/H)))
 obs.observe(area)
 return ()=>{live=false;obs.disconnect()}
 },[doc,i,W,H])
 async function run(fn:()=>Promise<void>){
 setMsg("");cancel.current=false;setBusy("Preparing…")
 try{await fn()}catch(e){setMsg(e instanceof Error?e.message:"Could not process PDF.")}
 finally{setBusy("")}
 }
 function open(file?:File){
 if(!file)return
 void run(async()=>{
 if(file.size>Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB||512)*1048576)throw Error("File exceeds the configured size limit.")
 const pdf=await import("pdfjs-dist")
 pdf.GlobalWorkerOptions.workerSrc="/pdf.worker.min.mjs"
 const d=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
 setSrc(file);setDoc(d);setI(0);setHistory([{}]);setPos(0);setScope("Current");setCompare("Edit");setZoom(1);setMirror(false);setFixed(false);setRange("");setDraw(false);setHand(false)
 })
 }
 function batch(auto:boolean){
 void run(async()=>{
 const pages=selectPages(scope,range,i,doc!.numPages),next={...map}
 let skipped=0
 for(const [index,n] of pages.entries()){
 setBusy("Page "+(index+1)+" of "+pages.length)
 if(index%5===0)await new Promise(resolve=>setTimeout(resolve,0))
 if(cancel.current)throw Error("Canceled. Previous selections retained.")
 let a:Rect=[...box]
 if(auto){
 const {c,ctx,viewport}=await render(doc!,n,900)
 const found=detect(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,threshold,pad/mm*viewport.scale)
 c.width=0
 if(!found){skipped++;continue}
 a=found
 }else{
 if(fixed){
 const v=await viewOf(doc!,n)
 a=[l*W/v.width,t*H/v.height,1-(1-r)*W/v.width,1-(1-b)*H/v.height]
 }
 if(mirror&&n%2!==i%2)a=[1-a[2],a[1],1-a[0],a[3]]
 }
 if(!valid(a))throw Error("Margins do not fit page "+(n+1))
 next[n]=a
 }
 if(cancel.current)throw Error("Canceled")
 commit(next);setMsg("Updated "+(pages.length-skipped)+" pages. Skipped "+skipped+". Review before exporting.");setPanel(false)
 })
 }
 function output(editor:boolean){
 void run(async()=>{
 const {PDFDocument}=await import("pdf-lib")
 const pdf=await PDFDocument.load(await src!.arrayBuffer())
 for(const [key,a] of Object.entries(map)){
 if(!valid(a))throw Error("Invalid crop on page "+(+key+1))
 pdf.getPage(+key).setCropBox(...pdfBox(a,await viewOf(doc!,+key)))
 }
 const data=await pdf.save()
 if(cancel.current)return
 const file=new File([new Uint8Array(data)],src!.name.replace(/\.pdf$/i,"")+"-cropped.pdf",{type:"application/pdf"})
 if(editor){setEditorFile(file);router.push("/pdf-editor");return}
 const url=URL.createObjectURL(file),link=document.createElement("a")
 link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
 setMsg("Exported "+label(file.size/1024)+" KB. Original preserved.")
 })
 }
 const drag=useRef<{key:string;x:number;y:number;a:Rect;left:number;top:number}|null>(null)
 const points=useRef(new Map<number,[number,number]>())
 const [draw,setDraw]=useState(false)
 const [draft,setDraft]=useState<Rect>()
 const active=draft||box
 function distance(){
 const [a,b]=Array.from(points.current.values())
 return a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):0
 }
 function move(e:React.PointerEvent<HTMLDivElement>){
 if(!points.current.has(e.pointerId))return
 const old=distance();points.current.set(e.pointerId,[e.clientX,e.clientY])
 if(old){setZoom(clamp(zoom*distance()/old,.25,8));return}
 const d=drag.current
 if(!d)return
 const el=paper.current!.getBoundingClientRect(),dx=(e.clientX-d.x)/el.width,dy=(e.clientY-d.y)/el.height
 if(d.key==="pan"){stage.current!.scrollTo(d.left-dx*el.width,d.top-dy*el.height);return}
 const [x,y,u,v]=d.a,k=d.key
 const align=(p:number)=>snap?[0,.5,1].find(s=>Math.abs(s-p)<.008)??p:p
 let a:Rect=[...d.a]
 if(k==="move"){
 const h=clamp(dx,-x,1-u),j=clamp(dy,-y,1-v)
 a=[x+h,y+j,u+h,v+j]
 }else if(k==="new"){
 const p=(d.x-el.left)/el.width,q=(d.y-el.top)/el.height
 a=[clamp(Math.min(p,p+dx)),clamp(Math.min(q,q+dy)),clamp(Math.max(p,p+dx)),clamp(Math.max(q,q+dy))]
 }else{
 if(k.includes("w"))a[0]=clamp(align(x+dx),0,u-.01)
 if(k.includes("e"))a[2]=clamp(align(u+dx),x+.01,1)
 if(k.includes("n"))a[1]=clamp(align(y+dy),0,v-.01)
 if(k.includes("s"))a[3]=clamp(align(v+dy),y+.01,1)
 }
 if(valid(a))setDraft(a)
 }
 function preset(ratio:number){
 const w=Math.min(1,ratio*H/W),h=Math.min(1,W/H/ratio)
 change([(1-w)/2,(1-h)/2,(1+w)/2,(1+h)/2])
 }

 useEffect(()=>{
 if(!doc)return
 function key(e:KeyboardEvent){
 if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||busy)return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();setPos(p=>clamp(p+(e.shiftKey?1:-1),0,history.length-1))}
 if(e.key==="Escape"){setPanel(false);setCompare("Edit");setDraw(false);setHand(false)}
 }
 window.addEventListener("keydown",key)
 return ()=>window.removeEventListener("keydown",key)
 },[doc,busy,history.length])
 if(!doc)return <section className="ck landing">
 <h1>Crop PDF online for free</h1><p>Remove margins or frame the part you want. Your PDF stays in this browser while you crop.</p>
 <label className="drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();open(e.dataTransfer.files[0])}}>
 <strong>{busy||"Choose a PDF"}</strong> or drop one here · up to {process.env.NEXT_PUBLIC_MAX_UPLOAD_MB||512} MB
 <input type="file" accept="application/pdf" disabled={!!busy} onChange={e=>open(e.target.files?.[0])}/></label>
 <p role="alert">{msg}</p>
 <h2>How to crop a PDF</h2><p>Choose your document, drag the red handles, then preview and download. Use Auto-trim for white margins or copy a selection across pages.</p>
 <details><summary>Does cropping delete hidden content?</summary>No. Cropping changes the visible area. Use secure redaction for confidential information.</details>
 <details><summary>Can I crop different pages differently?</summary>Yes. Each page keeps its own selection. Use a range for shared margins.</details>
 <a href="/pdf-editor">Open Full PDF Editor</a> · <a href="/split-pdf">Split PDF</a> · <a href="/merge-pdf">Merge PDF</a></section>
 const [x,y,u,v]=active
 const count=doc.numPages
 const preview=compare!=="Edit"
 const width=Math.max(80,fit)*zoom
 const handles=["nw","n","ne","e","se","s","sw","w"]
 return <section className="ck studio">
 <header><button onClick={()=>{if(!pos||confirm("Close and discard these crops?")){setDoc(undefined);setPanel(false)}}}>Close</button>
 <ThemeToggle/><strong>Crop PDF</strong><span className="filename">{src?.name}</span>
 <button onClick={()=>output(true)}>Full editor</button><button className="primary" onClick={()=>output(false)}>Download PDF</button></header>
 <nav><button disabled={!pos} onClick={()=>setPos(pos-1)}>Undo</button><button disabled={pos===history.length-1} onClick={()=>setPos(pos+1)}>Redo</button>
 <button onClick={()=>{setHand(false);setDraw(!draw)}}>{draw?"Draw ✓":"Draw"}</button><button onClick={()=>{setDraw(false);setHand(!hand)}}>{hand?"Pan ✓":"Pan"}</button>
 <button onClick={()=>setZoom(clamp(zoom-.25,.25,8))}>−</button>{Math.round(zoom*100)}%
 <button onClick={()=>setZoom(clamp(zoom+.25,.25,8))}>+</button><button onClick={()=>setZoom(1)}>Fit</button>
 <button onClick={()=>setGuides(!guides)}>Grid {guides?"✓":""}</button>
 <select aria-label="Preview" value={compare} onChange={e=>setCompare(e.target.value)}>{["Edit","Side by side","Final"].map(s=><option key={s}>{s}</option>)}</select>
 <button onClick={()=>stage.current?.parentElement?.parentElement?.requestFullscreen?.()}>Fullscreen</button></nav>
 <div className="body">
 <aside className="pages">{Array.from({length:count},(_,n)=><button key={n} aria-current={i===n} onClick={()=>{setI(n);setDraft(undefined);stage.current?.scrollTo(0,0)}}>
 <PageImage doc={doc} i={n} size={120} rect={map[n]}/>{n+1}{map[n]?" •":""}</button>)}</aside>
 <div className="stage" ref={stage}>
 {preview?<div className="compare" style={{width:width*(compare==="Final"?1:1.45)}}>
 {compare!=="Final"&&<div>Original<PageImage doc={doc} i={i} size={1200}/></div>}
 <div>Result<PageImage doc={doc} i={i} size={1200} rect={box}/></div></div>:
 <div className="paper" ref={paper} style={{width,aspectRatio:W+"/"+H,touchAction:"none"}}
 onPointerDown={e=>{
 e.currentTarget.setPointerCapture(e.pointerId)
 points.current.set(e.pointerId,[e.clientX,e.clientY])
 if(points.current.size>1){drag.current=null;setDraft(undefined);return}
 drag.current={key:hand?"pan":draw?"new":(e.target as HTMLElement).dataset.handle||"new",x:e.clientX,y:e.clientY,a:box,left:stage.current!.scrollLeft,top:stage.current!.scrollTop}
 }} onPointerMove={move} onPointerCancel={()=>{drag.current=null;points.current.clear();setDraft(undefined)}}
 onPointerUp={e=>{points.current.delete(e.pointerId);if(drag.current&&draft){change(draft);setDraw(false)}drag.current=null;setDraft(undefined)}}>
 <PageImage doc={doc} i={i} size={Math.min(2600,Math.max(1000,Math.ceil(width/500)*500))}/>
 <div data-handle="move" className={"selection "+(guides?"gridlines":"")} tabIndex={0}
 onKeyDown={e=>{if(!e.key.startsWith("Arrow"))return;e.preventDefault()
 const dx=clamp((e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0)/W,-l,1-r)
 const dy=clamp((e.key==="ArrowDown"?1:e.key==="ArrowUp"?-1:0)/H,-t,1-b)
 change([l+dx,t+dy,r+dx,b+dy])}}
 style={{left:x*100+"%",top:y*100+"%",width:(u-x)*100+"%",height:(v-y)*100+"%"}}>
 {handles.map(k=><i key={k} data-handle={k} style={{cursor:k+"-resize",left:k.includes("w")?0:k.includes("e")?"100%":"50%",top:k.includes("n")?0:k.includes("s")?"100%":"50%"}}/>)}</div></div>}
 </div>
 <aside className={"options "+(panel?"shown":"")}>
 <button className="mobile" onClick={()=>setPanel(false)}>Done</button>
 <h2>Crop settings</h2>
 <select value={mode} aria-label="Controls" onChange={e=>setMode(e.target.value)}>{["Basic","Advanced","Professional"].map(m=><option key={m}>{m}</option>)}</select>
 <p>{label(W*mm)} × {label(H*mm)} mm → <b>{label((u-x)*W*mm)} × {label((v-y)*H*mm)} mm</b></p>
 <div className="choices">{Object.entries({"A4":210/297,Square:1,Letter:8.5/11,"16:9":16/9,"4:3":4/3,"9:16":9/16}).map(([k,z])=><button key={k} onClick={()=>preset(z)}>{k}</button>)}</div>
 <small>Presets fit the aspect ratio within this page.</small>
 <button onClick={()=>change(full)}>Reset page</button>
 {mode!=="Basic"&&<>
 <h3>Margins & size</h3><select aria-label="Units" value={unit} onChange={e=>setUnit(e.target.value)}>{["mm","cm","in","pt","%"].map(a=><option key={a}>{a}</option>)}</select>
 <div className="fields">{["Left","Top","Right","Bottom","Width","Height"].map((name,j)=>{
 const value=label([l*X,t*Y,(1-r)*X,(1-b)*Y,(r-l)*X,(b-t)*Y][j])
 return <label key={name}>{name}<input type="number" min="0" step="any" key={i+unit+value+pos} defaultValue={value} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur()}} onBlur={e=>{
 const a:Rect=[...box],n=e.target.valueAsNumber/(j%2?Y:X)
 if(j<4)a[j]=j<2?n:1-n
 else a[j-2]=a[j-4]+n
 if(e.target.value!==String(value))change(a)
 e.target.value=String(value)
 }}/></label>})}</div>
 <button onClick={()=>change([(1-r+l)/2,(1-b+t)/2,(1+r-l)/2,(1+b-t)/2])}>Center</button>
 <label><input type="checkbox" checked={snap} onChange={()=>setSnap(!snap)}/> Snap to center and edges</label>
 </>}
 <h3>Apply to</h3>
 <select aria-label="Affected pages" value={scope} onChange={e=>setScope(e.target.value)}>{["Current","All","Odd","Even","Range"].map(s=><option key={s}>{s}</option>)}</select>
 {scope==="Range"&&<input placeholder="1, 3-6, 9" value={range} onChange={e=>setRange(e.target.value)}/>}
 {scope!=="Current"&&<>
 <label><input type="checkbox" checked={fixed} onChange={()=>setFixed(!fixed)}/> Fixed margins instead of proportional</label>
 <label><input type="checkbox" checked={mirror} onChange={()=>setMirror(!mirror)}/> Mirror facing pages</label>
 <button onClick={()=>batch(false)}>Copy crop to selection</button></>}
 {mode==="Professional"&&<>
 <label>Auto-trim padding · {pad} mm<input type="range" max="50" value={pad} onChange={e=>setPad(+e.target.value)}/></label>
 <label>Ink threshold · {threshold}<input type="range" min="80" max="254" value={threshold} onChange={e=>setThreshold(+e.target.value)}/></label>
 </>}
 <button onClick={()=>batch(true)}>Auto-trim {scope.toLowerCase()} pages</button>
 <small>Check faint text and page numbers after trimming.</small>
 <button className="primary" onClick={()=>{setCompare(preview?"Edit":"Final");setPanel(false)}}>{preview?"Return to edit":"Preview result"}</button>
 <p>Cropping hides content. It does not securely erase it.</p>
 </aside></div>
 <footer><button disabled={!i} onClick={()=>setI(i-1)}>‹</button>{i+1} / {count}<button disabled={i===count-1} onClick={()=>setI(i+1)}>›</button>
 <span role="status">{msg||"Crop hides content. Use redaction for secrets."}</span>
 <button className="mobile primary" onClick={()=>setPanel(!panel)}>Settings</button></footer>
 {busy&&<div className="busy">{busy}<button onClick={()=>cancel.current=true}>Cancel</button></div>}
 </section>
}
