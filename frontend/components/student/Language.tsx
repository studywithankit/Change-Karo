"use client"
import {useEffect,useState} from "react"
import {hindi} from "@/lib/student/language"
export function useLanguage(){
const [lang,set]=useState("en")
useEffect(()=>{try{if(localStorage.getItem("ck-language")==="hi")set("hi")}catch{}},[])
const t=(k:string)=>lang==="hi"&&Object.hasOwn(hindi,k)?hindi[k]:k
const toggle=<button lang={lang==="hi"?"en":"hi"} onClick={()=>{const v=lang==="hi"?"en":"hi";set(v);try{localStorage.setItem("ck-language",v)}catch{}}}>{lang==="hi"?"English":"हिन्दी"}</button>
return {t,toggle,lang}}