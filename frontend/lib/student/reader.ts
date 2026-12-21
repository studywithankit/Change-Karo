const kinds=/photograph|passport photo|photo|signature|certificate|document|फोटो|फ़ोटो|तस्वीर|हस्ताक्षर|प्रमाण\s*पत्र|दस्तावेज़?/giu
export function parseRequirements(source:string){
const text=source.slice(0,30000).replace(/[०-९]/g,d=>String(d.charCodeAt(0)-2406)).replace(/के\s*बी|किलोबाइट/g,"KB").replace(/एम\s*बी/g,"MB").replace(/सेमी/g,"cm").replace(/मिमी/g,"mm")
const starts=Array.from(text.matchAll(kinds))
if(!starts.length&&/\d\s*(kb|mb|px|dpi|pixels)/i.test(text))starts.push(Object.assign(["Document"],{index:0}) as RegExpExecArray)
return starts.slice(0,100).map((match,i)=>{
const label=match[0]
const part=text.slice(match.index,starts[i+1]?.index)
const warnings:string[]=[]
let min="",max="",strict=false
const toKB=(x:string,u:string)=>String(Number(x)*(u?.toUpperCase()==="MB"?1000:1))
const remainder=part.replace(/(\d+(?:\.\d+)?)\s*(KB|MB)?\s*(?:[-–—]|to|and|से|और)\s*(\d+(?:\.\d+)?)\s*(KB|MB)\b/gi,(_,a,u,b,v)=>{
if(min||max)warnings.push("Conflicting ranges")
min=toKB(a,u||v);max=toKB(b,v);return " "})
for(const m of remainder.matchAll(/(\d+(?:\.\d+)?)\s*(KB|MB)\b/gi)){
const before=remainder.slice(Math.max(0,m.index!-32),m.index),after=remainder.slice(m.index!+m[0].length,m.index!+m[0].length+22)
const value=toKB(m[1],m[2])
if(/(?:minimum|min|at least|कम से कम|न्यूनतम)\s*[:=]?\s*$/i.test(before)||/^\s*से अधिक/.test(after)){
if(min)warnings.push("Conflicting minimum");min=value
}else{
if(max)warnings.push("Conflicting maximum")
strict=/less than|under|below|<\s*$/i.test(before)||/^\s*से कम/.test(after)
if(!strict&&!/not exceeding|at most|max|अधिकतम|से ज्यादा नहीं/i.test(before+after))warnings.push("Confirm upper limit")
max=value
}}
const dim=part.match(/(\d+(?:\.\d+)?)\s*(mm|cm|px|pixels?)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|px|pixels?|पिक्सेल)?/i)
const unit=(dim?.[4]||dim?.[2]||"px").toLowerCase()
const dpi=Number(part.match(/(\d+)\s*(dpi|ppi)/i)?.[1]||0)
const physical=unit==="mm"||unit==="cm"
const mult=physical?dpi/(unit==="mm"?25.4:2.54):1
const formats=[...new Set(Array.from(part.matchAll(/\b(jpe?g|png|webp|pdf)\b/ig),m=>m[1].toLowerCase().replace("jpeg","jpg")))]
if(!min&&!max)warnings.push("Size missing or unit unsupported")
if(min&&max&&+min>+max)warnings.push("Minimum exceeds maximum")
if(!dim)warnings.push("No dimensions found")
if(dim&&!dim[4]&&!dim[2])warnings.push("Confirm dimension units")
if(physical&&!dpi)warnings.push("Enter PPI before converting physical dimensions")
if(formats.length!==1)warnings.push("Confirm file format")
if(/live|लाइव/i.test(part))warnings.push("Check live capture requirement")
return {label,format:formats.length===1?formats[0]:"",min,max,strict,width:dim?Math.round(+dim[1]*mult):0,height:dim?Math.round(+dim[3]*mult):0,dpi,warnings,source:part.trim()}
})
}
export const categories=["Railway Recruitment Board","Railway Assistant Loco Pilot","Staff Selection Commission","Union Public Service Commission","Banking examinations","State police","State government","University admission","Scholarship","National Testing Agency","Polytechnic","ITI"]
export const historical={name:"Railway Assistant Loco Pilot",cycle:"2026",year:2026,notification:"CEN 01/2026",document:"Signature",format:"jpg",min:"30",max:"49",minimumPixels:[140,60],minimumDpi:100,boxMm:[35,20],page:18,verified:"2026-12-21",review:"2027-01-21",status:"Archived cycle • source checked",url:"https://www.rrbcdg.gov.in/uploads/2026/01-ALP/012026ALP-CEN.pdf#page=18",instructions:"Use your own joined handwriting in black on white. Centre the whole signature. The photo step requires live capture."}
