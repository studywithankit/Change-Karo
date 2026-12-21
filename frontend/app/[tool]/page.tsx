import {notFound} from "next/navigation"
import CropWorkspace from "@/components/CropWorkspace"
import ToolRunner from "@/components/ToolRunner"
import {StudentPage,ToolHelp,Crumbs} from "@/components/Public"
import {directory,infoPages,meta} from "@/lib/site"
import {findStudent} from "@/lib/student/catalog"
type Input={params:Promise<{tool:string}>}
export const dynamicParams=false
export function generateStaticParams(){return [...directory.filter(d=>!d.path.startsWith("/student-tools/")&&!["edit-pdf","split-pdf","watermark-pdf"].includes(d.id)).map(d=>d.id),...Object.keys(infoPages)].map(tool=>({tool}))}
export async function generateMetadata({params}:Input){
const {tool}=await params,d=directory.find(s=>s.path==="/"+tool)
if(d)return meta(d.path,d.name,d.description)
if(Object.hasOwn(infoPages,tool))return meta("/"+tool,infoPages[tool][0],infoPages[tool][1])
notFound()}
export default async function Page({params}:Input){
const {tool}=await params,path="/"+tool,d=findStudent(path)
if(d)return <StudentPage d={d}/>
if(Object.hasOwn(infoPages,tool)){const [title,intro,p]=infoPages[tool];return <div className="st st-stack"><Crumbs name={title} path={path}/><article className="st-stack"><h1>{title}</h1><p>{intro}</p><p>{p}</p><a href="/student-tools">Student Tools →</a><a href="/tools">Browse all tools →</a></article></div>}
if(!directory.find(d=>d.path===path))notFound()
return <>{tool==="crop-pdf"?<CropWorkspace/>:<ToolRunner slug={tool}/>}<ToolHelp path={path}/></>}