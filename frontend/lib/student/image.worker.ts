import {processImage} from "./image"
self.onmessage=async({data})=>{
try{const output=await processImage(data.file,data.edit,new AbortController().signal,n=>self.postMessage({n}));self.postMessage({output})}
catch(e){self.postMessage({error:(e as Error).message})}
}