import {meta} from "@/lib/site"
import {students,findStudent} from "@/lib/student/catalog"
import {StudentPage} from "@/components/Public"
import {notFound} from "next/navigation"
type Input={params:Promise<{slug:string}>}
export const dynamicParams=false
export function generateStaticParams(){return students.slice(0,9).map(d=>({slug:d.path.split("/").pop()!}))}
async function find({params}:Input){return findStudent("/student-tools/"+(await params).slug)??notFound()}
export async function generateMetadata(props:Input){const d=await find(props);return meta(d.path,d.name,d.summary)}
export default async function Page(props:Input){return <StudentPage d={await find(props)}/>}