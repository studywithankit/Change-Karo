import {directory} from "@/lib/site"
import {findStudent} from "@/lib/student/catalog"
import {ToolSearch} from "./ToolSearch"
export default function Find(){return <ToolSearch items={directory.map(({name,path,description})=>({name,path,terms:[name,description,findStudent(path)?.hi].join(" ")}))}/>}