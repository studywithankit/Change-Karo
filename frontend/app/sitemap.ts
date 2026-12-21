import type {MetadataRoute} from "next"
import {origin,locations} from "@/lib/site"
import {guides} from "@/lib/guides"
export default function sitemap():MetadataRoute.Sitemap{return [...locations,...guides.map(g=>g.path)].map(p=>({url:origin+p,...(p.startsWith("/guides/")?{lastModified:"2026-12-21"}:{}),...(["/student-tools/photo-resizer","/student-tools/application-kit"].includes(p)?{images:[origin+"/"+p.split("/").pop()+"-example-1200.webp"]}:{})}))}