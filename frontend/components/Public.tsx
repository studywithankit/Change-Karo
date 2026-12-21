import {directory,origin} from "@/lib/site"
import {pathway} from "@/lib/topics"
import {Example} from "./Examples"
import {students,studentPath,type ToolDef} from "@/lib/student/catalog"
import {Workspace} from "./student/Workspace"
export function Schema({data}:{data:Record<string,unknown>}){
return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org",...data}).replace(/</g,"\\u003c")}}/>}
export function Crumbs({path,name,parent}:{path:string;name:string;parent?:string}){
const links=[["/","Home"],...parent?[[parent,parent==="/guides"?"Guides":parent==="/tools"?"All tools":"Student Tools"]]:[],[path,name]]
return <nav aria-label="Breadcrumb" className="st-row"><Schema data={{"@type":"BreadcrumbList",itemListElement:links.map(([url,n],i)=>({"@type":"ListItem",position:i+1,name:n,item:origin+url}))}}/>{links.map(([url,n],i)=>url===path?<span key={url} aria-current="page">{n}</span>:<span key={url}><a href={url}>{n}</a> / </span>)}</nav>}
export function Collection({title,path,items}:{title:string;path:string;items:{name:string;path:string}[]}){
return <Schema data={{"@type":"CollectionPage",name:title,url:origin+path,mainEntity:{"@type":"ItemList",itemListElement:items.map((i,k)=>({"@type":"ListItem",position:k+1,name:i.name,url:origin+i.path}))}}}/>}
export function Links({list}:{list:{name:string;path:string}[]}){return <div className="st-links">{list.map(i=><a key={i.path} href={i.path}>{i.name} →</a>)}</div>}
export function ToolHelp({path}:{path:string}){
const d=directory.find(i=>i.path===path)!
const student=students.find(s=>s.path===path)
const local=d.processing==="Browser"
const {related,guide,topic}=pathway(path)
return <section className="st st-stack">
<Schema data={{"@type":"WebApplication",name:d.name,url:d.url,description:d.description,operatingSystem:"Any",applicationCategory:"UtilitiesApplication",isAccessibleForFree:true,offers:{"@type":"Offer",price:"0",priceCurrency:"INR"}}}/>
{!student&&<Crumbs path={path} name={d.name} parent="/tools"/>}
<article className="st-stack"><h2>How to use {d.name}</h2>
<p>{d.description} {student?"Review the form instructions first, then use the controls above. Check the measured result against the notice.":"Choose the source, review the settings and run the tool. Open your download before closing the page."}</p>
<p><strong>Example</strong> · {d.example}</p>
<p><strong>Input</strong> · {d.inputs.join(", ")}<br/><strong>Output</strong> · {d.outputs.join(", ")}</p>
<details><summary>What can affect the result?</summary><p>{d.limitations} {student?"The portal may have extra rules such as live capture. Only the issuing authority can confirm acceptance.":"Avoid changing signed documents. Keep a backup of the original."}</p></details>
<details><summary>Where does my file go?</summary><p>{local?"This tool processes files in your browser. Downloaded copies stay on your device until you remove them.":d.id==="split-pdf"?"Individual pages are prepared locally. Creating a ZIP can use the server.":"This workflow sends documents to the configured processing server and needs an internet connection."} <a href="/privacy">Privacy details</a></p></details>
<Example id={d.id}/><details><summary>{topic.question}</summary><p>{topic.answer}</p></details><a href={"/topics#"+topic.id}>{topic.name} workflow</a><a href="/file-size-calculator">Calculate a byte limit and print a checklist</a><a href={guide.path}>{guide.title} →</a></article><h2>Related tools</h2><Links list={related}/>{path!=="/edit-pdf"&&!related.some(t=>t.path==="/edit-pdf")&&<a href="/edit-pdf">Open the full PDF editor →</a>}</section>}
export function StudentPage({d}:{d:ToolDef}){return <><div className="st st-stack"><Crumbs name={d.name} path={d.path} parent="/student-tools"/><Workspace key={d.path} tool={d}/></div><ToolHelp path={d.path}/></>}