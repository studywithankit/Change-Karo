import {directory} from "@/lib/site"
export const dynamic="force-static"
export function GET(){return Response.json({version:1,tools:directory})}