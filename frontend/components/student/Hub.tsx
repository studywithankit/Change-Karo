"use client"
import {Image,Signature,FileText,Files,ScanLine,ScanText,ClipboardCheck,Contact,Printer} from "lucide-react"
import {students} from "@/lib/student/catalog"
import {useLanguage} from "./Language"
export function Hub(){
const {lang,toggle}=useLanguage(),hi=lang==="hi"
return <section lang={lang} className="st-stack">
<div className="st-slot"><strong>{hi?"विद्यार्थी उपकरण":"Student Tools"}</strong>{toggle}</div>
<h1>{hi?"ऑनलाइन फ़ॉर्म के लिए दस्तावेज़ तैयार करें":"Get your documents ready for any online form"}</h1>
<p>{hi?"फ़ोटो, हस्ताक्षर और पीडीएफ़ का आकार अपने फ़ोन पर बदलें।":"Resize your photo, signature and PDF to the size you need. Files stay on your device."}</p>
<div className="st-actions">{students.slice(0,9).map((s,i)=>{
const Icon=[Image,Signature,FileText,Files,ClipboardCheck,ScanText,Contact,Printer,ScanLine][i]
return <a href={s.path} key={s.path} className="st-card"><Icon size={26}/><strong>{hi?s.hi:["Prepare photo","Prepare signature","Resize PDF","Prepare all documents","Check my document","Read form requirements","Make passport photos","Print photo sheet","Scan a document"][i]}</strong>
<small>{hi?["पिक्सेल और केबी","स्याही की जाँच","आकार कम करें","एक साथ ज़िप बनाएँ","माप और प्रारूप","पाठ चिपकाएँ या स्क्रीनशॉट चुनें","चेहरा सही जगह रखें","कागज़ और प्रतियाँ","तस्वीरों से पीडीएफ़"][i]:s.summary}</small></a>})}</div>
<ol className="st-steps">{(hi?["फ़ाइल चुनें","ज़रूरी आकार भरें","जाँचें और डाउनलोड करें"]:["Choose your file","Enter the required size","Check and download"]).map((v,i)=><li key={v}>{i+1}. {v}</li>)}</ol></section>}