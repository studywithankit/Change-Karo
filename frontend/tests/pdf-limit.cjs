const {chromium}=require("playwright-core")
const {PDFDocument}=require("pdf-lib")
const assert=require("node:assert/strict")
;(async()=>{
 const browser=await chromium.launch({channel:"chrome"})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}})
  page.on("pageerror",e=>console.log("PAGEERROR",e.message))
  page.on("console",m=>{if(m.type()==="error")console.log("CONSOLE",m.text())})
  await page.goto("http://localhost:3000/student-tools/pdf-size-controller",{waitUntil:"networkidle"})
  await page.waitForTimeout(2000)
  const bytes=await page.evaluate(async()=>{
   const canvas=document.createElement("canvas");canvas.width=2200;canvas.height=1600
   const ctx=canvas.getContext("2d"),img=ctx.createImageData(canvas.width,canvas.height)
   let x=177
   for(let i=0;i<img.data.length;i++){x=(1664525*x+1013904223)>>>0;img.data[i]=i%4===3?255:x>>>24}
   ctx.putImageData(img,0,0)
   return Array.from(new Uint8Array(await new Promise(r=>canvas.toBlob(async b=>r(await b.arrayBuffer()),"image/jpeg",.98))))
  })
  const doc=await PDFDocument.create(),jpg=await doc.embedJpg(new Uint8Array(bytes))
  for(let n=0;n<3;n++)doc.addPage([792,576]).drawImage(jpg,{x:0,y:0,width:792,height:576})
  const pdf=Buffer.from(await doc.save())
  console.log("input",pdf.length)
  await page.locator('input[type=file]').first().setInputFiles({name:"three-mb-scan.pdf",mimeType:"application/pdf",buffer:pdf})
  await page.waitForTimeout(5000)
  console.log("file inputs",await page.locator('input[type=file]').count(),await page.locator('input[type=file]').first().evaluate(e=>e.files.length))
  console.log((await page.locator("main").innerText()).slice(0,1200))
  await page.getByLabel("Compression",{exact:true}).selectOption("strong")
  await page.getByRole("button",{name:"Make my file ready",exact:true}).click()
  await page.locator(".st-out").waitFor({timeout:60000})
  const report=await page.locator(".st-out").innerText()
  console.log(report)
  const actual=Number((report.match(/Actual:\s*([\d,]+) B/)||[])[1]?.replaceAll(",","")||0)
  assert(actual<200000,`Expected under 200 KB, got ${actual}`)
  console.log("PASS under 200 KB",actual)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
