import {guides} from "@/lib/guides"
import {meta} from "@/lib/site"
import {Collection,Crumbs} from "@/components/Public"
export const metadata=meta("/guides","Guides for photos, PDFs and applications","Practical steps for student applications, sizing, scanning, printing and PDF compression with worked examples.")
export default function Page(){return <div className="st st-stack"><Crumbs name="Guides" path="/guides"/><Collection path="/guides" title="Guides" items={guides.map(g=>({path:g.path,name:g.title}))}/><h1>Document guides</h1><a href="/topics">Find a workflow by topic</a><div className="st-links">{guides.map(g=><a href={g.path} key={g.path} className="st-card"><h2>{g.title}</h2><p>{g.summary}</p></a>)}</div></div>}