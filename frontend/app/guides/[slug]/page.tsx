import {guides} from "@/lib/guides"
import {meta,origin} from "@/lib/site"
import {directory} from "@/lib/site"
import {pathway} from "@/lib/topics"
import {Schema,Crumbs} from "@/components/Public"
import {notFound} from "next/navigation"
type Input={params:Promise<{slug:string}>}
export const dynamicParams=false
export function generateStaticParams(){return guides.map(({slug})=>({slug}))}
async function find({params}:Input){const {slug}=await params;return guides.find(g=>g.slug===slug)??notFound()}
export async function generateMetadata(p:Input){const g=await find(p);return meta(g.path,g.title,g.summary)}
export default async function Page(p:Input){const g=await find(p),{topic}=pathway(g.path)
return <div className="st st-stack"><Crumbs name={g.title} path={g.path} parent="/guides"/>
<Schema data={{"@type":"Article",headline:g.title,description:g.summary,url:origin+g.path,author:{"@type":"Organization",name:"ChangeKaro",url:origin},datePublished:"2026-12-21",dateModified:"2026-12-21"}}/>
<article className="st-stack"><h1>{g.title}</h1><small>ChangeKaro · 21 December 2026</small><p>{g.summary}</p>
{g.steps.map((v,i)=><section key={i}><h2>{["Before you start","Try it","What to check"][i]}</h2><p>{v}</p></section>)}<a className="st-note" href={g.tool}>Open {directory.find(t=>t.path===g.tool)?.name} →</a>{g.slug==="convert-photo-to-pdf"&&<a href="/student-tools/pdf-size-controller?maxKB=200">Check the exported PDF against a 200 KB limit</a>}{g.slug==="prepare-documents-for-government-exams"&&<p>Archived example only · <a href="https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-CEN.pdf#page=18">Railway ALP CEN 01/2026, page 18</a>. The signature upload and live photograph have different rules. Check your current notice.</p>}<a href={"/topics#"+topic.id}>Explore {topic.name}</a><a href="/contact">Suggest a correction</a></article></div>}