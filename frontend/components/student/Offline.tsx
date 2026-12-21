"use client"
import {useEffect,useState} from "react"
export function Offline({compact=false}:{compact?:boolean}){
const [state,message]=useState(""),[pending,offer]=useState<ServiceWorker>()
useEffect(()=>{
if(process.env.NODE_ENV!=="production"||!("serviceWorker" in navigator))return
let mounted=true
navigator.serviceWorker.register("/sw.js").then(reg=>{
if(reg.waiting)offer(reg.waiting)
reg.onupdatefound=()=>{const w=reg.installing;if(w)w.onstatechange=()=>{if(mounted&&w.state==="installed"&&navigator.serviceWorker.controller)offer(w)}}
return navigator.serviceWorker.ready
}).then(()=>{if(mounted){
message("Offline support enabled. Open and use each tool online first.")
if(!navigator.serviceWorker.controller||performance.getEntriesByType("navigation").some(e=>(e as PerformanceNavigationTiming).workerStart===0)){
navigator.serviceWorker.controller?.postMessage({warm:[location.pathname,...performance.getEntriesByType("resource").map(e=>e.name).filter(v=>v.startsWith(location.origin+"/_next/static/"))]})
}
}}).catch(()=>message("Offline support unavailable."))
return()=>{mounted=false}
},[])
async function clear(){
try{const reg=await navigator.serviceWorker?.getRegistration()
if(reg?.active?.scriptURL===location.origin+"/sw.js")await reg.unregister()
for(const k of await caches.keys())if(k.startsWith("ck-shell-"))await caches.delete(k)
message("Application cache cleared. Close all tabs to stop caching.")}catch{message("Use your browser settings to clear site data.")}}
function drafts(){
if(!confirm("Delete all local PDF editor drafts in this browser? Close editor tabs first. This cannot be undone."))return
try{for(const key of Object.keys(localStorage))if(key.startsWith("changekaro-editor-"))localStorage.removeItem(key)
sessionStorage.removeItem("changekaro-editor-session");message("Local editor drafts cleared.")}catch{message("Storage unavailable. Use browser settings.")}}
if(compact)return null
return <div className="st-note"><small role="status">{state}</small>
{pending&&<button onClick={()=>{navigator.serviceWorker.addEventListener("controllerchange",()=>location.reload(),{once:true});pending.postMessage("update")}}>Update available · Reload</button>}
<details><summary>Offline use and storage</summary><p>Install from your browser menu where supported. Open Student Tools, then run the tools you need while connected. Your browser can remove cached resources. Server PDF jobs need internet. Clearing the app cache leaves downloads and browser drafts untouched.</p>
<button onClick={clear}>Clear offline resources</button><button onClick={drafts}>Delete local editor drafts</button></details></div>}