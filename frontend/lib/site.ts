import type {Metadata} from "next"
import {TOOLS} from "./tools"
import {students} from "./student/catalog"
export const origin=(process.env.NEXT_PUBLIC_SITE_URL||"https://change-karo-u4y4.vercel.app").replace(/\/+$/,"")
export function meta(path:string,title:string,description:string):Metadata{
const titles:Record<string,string>={
"/student-tools/photo-resizer":"Resize a form photo to 20–50 KB",
"/student-tools/signature-resizer":"Resize a signature to 10–20 KB",
"/student-tools/pdf-size-controller":"Compress a PDF to a 200 KB target",
"/student-tools/application-kit":"Prepare photos, signatures and PDFs together",
"/edit-pdf":"Free online PDF editor without registration",
"/merge-pdf":"Merge PDF files without registration",
"/resize-image-in-kb":"Resize an image to 50 KB or a custom limit",
"/student-tools/document-checker":"Check photo size and format for an application"}
title=titles[path]??title
const url=origin+path,images=[origin+(path==="/student-tools/application-kit"?"/application-kit-preview.png":"/ck-512.png")]
return {title,description,alternates:{canonical:url},openGraph:{title,description,url,siteName:"ChangeKaro",type:"website",locale:"en_IN",images},twitter:{card:path==="/student-tools/application-kit"?"summary_large_image":"summary",title,description,images}}}
export const infoPages:Record<string,[string,string,string]>={
"how-it-works":["How ChangeKaro works","Choose between browser processing and server tools for your documents.","Student Tools reads a file after you choose it. The browser checks its contents, measures bytes and creates a separate result for you to inspect. Keep the original. Server tools submit jobs to the configured API. Stay online and save the result before its link expires. The full editor also saves drafts in browser storage."],
"supported-formats":["Supported formats and limits","Check which pictures, scans and PDFs can be opened or saved on your device.","Try JPEG, PNG, WebP or BMP. AVIF and HEIC depend on your browser and file structure. Export still JPEG, PNG or WebP where supported. If conversion fails, save a JPEG in your gallery. Local limits include 40 MB per image, 8 or 24 megapixels depending on device memory, 100 MB and 150 pages per PDF. Lower limits can apply on a phone. Office conversions in the PDF directory need a configured server."],
changelog:["ChangeKaro changelog","Follow changes to document handling, browser support and the tool directory.","21 December 2026 · Added a task directory, upload calculator and printable checklist. Student Tools adds photo, signature and PDF size checks, an application checklist, print sheets, scanning and local reading of notices. The new guides explain file sizes and common upload problems. The existing PDF editor and server tools remain separate workflows."]}
const outputs:Record<string,string[]>={"pdf-to-word":["DOCX"],"pdf-to-excel":["XLSX"],"pdf-to-powerpoint":["PPTX"],"pdf-to-jpg":["JPEG","ZIP"],"split-pdf":["PDF","ZIP"],"compare-pdf":["PDF","TXT"],"translate-pdf":["PDF","TXT"],"ai-summarizer":["TXT"],"pdf-to-markdown":["Markdown"]}
const tips:Record<string,string>={
"merge-pdf":"For an application with a cover letter and two certificates, place the letter first. Check the page order before merging.",
"split-pdf":"To separate a cover sheet from three certificate pages, select pages 2–4. Confirm that the seal is on the last page.",
"remove-pages":"Remove a duplicate page 3 only after checking the thumbnails. Printed page labels may differ from file positions.",
"extract-pages":"Use 1–3,7 to keep the introduction and a final declaration. Check for missing continuation pages.",
"organize-pdf":"For a swapped cover sheet try order 2,1,3. Keep page numbers consistent after rearranging.",
"compress-pdf":"Try the original scan first. Repeated lossy compression can obscure marks and small print.",
"repair-pdf":"Open the recovered copy and count the pages. Missing data cannot always be reconstructed.",
"ocr-pdf":"Search for a printed name after OCR and check the spelling against the scan. Handwriting can be missed.",
"jpg-to-pdf":"Arrange front and back photos in reading order. Rotate sideways images first.",
"word-to-pdf":"Compare page breaks after conversion. Missing fonts can move a signature line onto another page.",
"excel-to-pdf":"Set the print area before export. Check that the rightmost column fits on the page.",
"powerpoint-to-pdf":"Check charts on each slide. Animations and speaker cues may be lost.",
"html-to-pdf":"Use a self-contained document. Scripts, remote assets and complex CSS may be omitted.",
"pdf-to-jpg":"Check a detailed page at full resolution. The resulting pictures lose selectable text.",
"pdf-to-word":"Try selecting a sentence first. Scans may need OCR and columns can change order.",
"pdf-to-excel":"Compare the last row total against the original. Merged cells and scans may require manual correction.",
"pdf-to-powerpoint":"Check slide aspect ratios. A page rendered as a picture has no editable text boxes.",
"pdf-to-pdfa":"Check the exported document with the validator required by your archive before depositing it.",
"rotate-pdf":"Turn a sideways page 90 degrees. Verify any mixed portrait and landscape pages individually.",
"page-numbers":"Use a bottom corner with enough whitespace. Keep numbers clear of signatures and stamps.",
"watermark-pdf":"Try a pale diagonal draft mark. Zoom in to verify that it leaves the body text legible.",
"crop-pdf":"Preview the trim on a page with a wide seal. Cropping can hide content without deleting it.",
"edit-pdf":"Place a label in a blank margin. Review the exported copy for font substitution and alignment.",
"pdf-forms":"Click an existing field and verify the saved value in another reader. Flat scans may have no fields.",
"protect-pdf":"Open the saved copy with the new password before sharing. Keep the password separately.",
"unlock-pdf":"Use an authorised password. Store the unprotected copy somewhere private.",
"sign-pdf":"Place the mark within the signature box. A visual mark does not provide a digital certificate.",
"redact-pdf":"Redact a test phrase first. Search for it and try copying the text in the saved file before sharing.",
"compare-pdf":"Compare two versions of a letter. Text comparison can miss a changed diagram.",
"ai-summarizer":"Try a short selectable article and verify names and dates against the source. A summary can omit conditions.",
"translate-pdf":"Test a paragraph first. Check numeric values and names, and avoid confidential content because text can reach a third party.",
"pdf-to-markdown":"Check the heading order in a text editor. Columns and tables may need manual reconstruction."}
const images=["JPEG","PNG","WebP","BMP","AVIF*","HEIC*"]
const appTools=students.map(({path,name,summary,kind,example})=>{
const pdf=kind==="pdf",mixed=["kit","reader","check"].includes(kind),photo=["photo","signature","passport"].includes(kind)
return {id:path.split("/").pop()!,name,path,url:origin+path,description:summary,example,operations:[kind],processing:"Browser",inputs:pdf?["PDF"]:mixed?[...images,"PDF",...(kind==="reader"?["text"]:[])]:images,outputs:photo?["JPEG","PNG","WebP"]:kind==="check"?["On-screen report"]:kind==="reader"?["Editable requirements"]:kind==="kit"?["JPEG","PNG","WebP","PDF","ZIP","JSON"]:["PDF"],configuration:kind==="reader"?["text","exam category"]:kind==="print"?["paper","margins","gaps","copies"]:["size limits",...photo||mixed?["width","height","format","PPI"]:pdf?["compression","quality","raster"]:["page order","crop"]],limitations:pdf?"Up to 100 MB and 150 pages. Signed and protected files may only be inspected. A target size may be impossible.":kind==="reader"?"Review every field. OCR can miss numbers or merge lines. Only the first 30,000 characters are used.": "Up to 40 MB per image. Starred formats need browser decoder support. Device memory and source quality limit the result."}})
export const directory=[...appTools,...TOOLS.map(t=>({id:t.slug,name:t.name,path:"/"+t.slug,url:origin+"/"+t.slug,description:t.description,example:tips[t.slug],operations:[t.category,t.name],processing:t.slug==="crop-pdf"?"Browser":t.slug==="split-pdf"?"Browser and server for ZIP":t.slug==="edit-pdf"?"Browser drafts and server":"Server",inputs:t.accept.filter(v=>v.startsWith(".")),outputs:outputs[t.slug]||["PDF"],configuration:t.options.map(v=>v.key),limitations:t.note||"Check the result before use. File limits and available converters depend on the deployment."}))]
export const locations=["/topics","/file-size-calculator","/","/tools","/about","/privacy","/terms","/contact","/help","/student-tools","/guides",...Object.keys(infoPages).map(k=>"/"+k),...directory.map(t=>t.path)]