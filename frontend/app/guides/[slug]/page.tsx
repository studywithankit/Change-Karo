import {guides} from "@/lib/guides"
import {meta,origin} from "@/lib/site"
import {findStudent} from "@/lib/student/catalog"
import {Schema,Crumbs} from "@/components/Public"
import {notFound} from "next/navigation"
type Input={params:Promise<{slug:string}>}
export const dynamicParams=false
export function generateStaticParams(){return guides.map(({slug})=>({slug}))}
async function find({params}:Input){const {slug}=await params;return guides.find(g=>g.slug===slug)??notFound()}
export async function generateMetadata(p:Input){const g=await find(p);return meta(g.path,g.title,g.summary)}
export default async function Page(p:Input){const g=await find(p),next=guides[(guides.indexOf(g)+1)%guides.length]
return <div className="st st-stack"><Crumbs name={g.title} path={g.path} parent="/guides"/>
<Schema data={{"@type":"Article",headline:g.title,description:g.summary,url:origin+g.path,author:{"@type":"Organization",name:"ChangeKaro",url:origin},dateModified:"2026-12-21"}}/>
<article className="st-stack"><h1>{g.title}</h1><small>ChangeKaro · 21 December 2026</small><p>{g.summary}</p>
{g.steps.map((v,i)=><section key={i}><h2>{["Before you start","Try it","What to check"][i]}</h2><p>{v}</p></section>)}<a className="st-note" href={g.tool}>Open {findStudent(g.tool)?.name} →</a><a href={next.path}>Next guide · {next.title}</a></article></div>}