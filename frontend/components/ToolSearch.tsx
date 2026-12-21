"use client"
import {useState} from "react"
export function ToolSearch({items}:{items:{path:string;name:string;terms:string}[]}){
const [value,set]=useState("")
const q=value.trim().toLowerCase()
const found=items.filter(i=>i.terms.toLowerCase().includes(q))
return <section className="st st-stack"><label>Search PDF, image and student tools<input type="search" value={value} onChange={e=>set(e.target.value)} placeholder="Try signature, compress or फ़ोटो"/></label>
{q&&<><small role="status">{found.length} tools found</small><div className="st-links">{found.map(i=><a key={i.path} href={i.path}>{i.name}</a>)}</div></>}</section>}