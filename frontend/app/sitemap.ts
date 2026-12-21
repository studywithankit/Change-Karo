import type {MetadataRoute} from "next"
import {origin,locations} from "@/lib/site"
import {guides} from "@/lib/guides"
export default function sitemap():MetadataRoute.Sitemap{return [...locations,...guides.map(g=>g.path)].map(p=>({url:origin+p}))}