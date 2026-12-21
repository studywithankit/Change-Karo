import {abort,bounds,check,distance,guard,matches,pixels,result,target,type Target} from "./limits"
import {bitmap,context,encode,imageInfo,identify,setDpi,surface,type Surface} from "./media"
export type Mark={x:number;y:number;r:number;restore:boolean}
export const original={
 target:{...target} as Target,format:"jpg",width:0,height:0,unit:"px",dpi:300,writeDpi:false,lock:true,fit:"pad",
 x:0,y:0,w:100,h:100,rotation:0,flipX:false,flipY:false,brightness:100,contrast:100,saturation:100,sharpen:false,
 background:"#ffffff",border:0,caption:"",transparent:false,whiten:0,mono:false,quantize:false,
 reduce:false,grow:false,minQuality:30,allowFrame:false,points:[0,0,100,0,100,100,0,100],marks:[] as Mark[],remove:0
}
export type Edit=typeof original
export async function ink(blob:Blob,padding:number){
const image=await bitmap(blob)
const scale=Math.min(1,1400/Math.max(image.width,image.height)),w=Math.round(image.width*scale),h=Math.round(image.height*scale)
const c=context(surface(w,h));c.fillStyle="white";c.fillRect(0,0,w,h);c.drawImage(image,0,0,w,h);image.close()
const data=c.getImageData(0,0,w,h).data
let left=w,top=h,right=0,bottom=0,count=0
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
const i=(y*w+x)*4
if(Math.min(data[i],data[i+1],data[i+2])>220)continue
left=Math.min(left,x);top=Math.min(top,y);right=Math.max(x,right);bottom=Math.max(y,bottom);count++
}
check(count>10&&count<w*h*.35&&right-left>w*.03&&left>0&&top>0&&right<w-1&&bottom<h-1,"Ink boundaries uncertain. Crop manually and include faint strokes and dots.")
const x=Math.max(0,Math.floor(100*left/w-padding)),y=Math.max(0,Math.floor(100*top/h-padding))
return {x,y,w:Math.min(100-x,Math.ceil(100*(right+1)/w+padding)-x),h:Math.min(100-y,Math.ceil(100*(bottom+1)/h+padding)-y)}
}
// Inverse mapping of a unit square to the four photographed corners.
function perspective(canvas:Surface,p:number[]){
if(p.join()===original.points.join())return
const [a,b,c,d,e,f,g,h]=p.map(n=>n/100)
const dx=c-e,dy=d-f,ex=g-e,ey=h-f,rx=a-c+e-g,ry=b-d+f-h,det=dx*ey-ex*dy
const u=(rx*ey-ex*ry)/det,v=(dx*ry-rx*dy)/det
check(Math.abs(det)>.0001&&Math.min(1+u,1+v,1+u+v)>.01,"Keep corners in clockwise order.")
const ctx=context(canvas),{width:w,height:t}=canvas
const src=ctx.getImageData(0,0,w,t).data,out=ctx.createImageData(w,t)
for(let y=0;y<t;y++)for(let x=0;x<w;x++){
const i=x/w,j=y/t,z=u*i+v*j+1
const sx=Math.min(w-1,Math.max(0,Math.round(w*((c-a+u*c)*i+(g-a+v*g)*j+a)/z)))
const sy=Math.min(t-1,Math.max(0,Math.round(t*((d-b+u*d)*i+(h-b+v*h)*j+b)/z)))
for(let k=0;k<4;k++)out.data[(y*w+x)*4+k]=src[(sy*w+sx)*4+k]
}
ctx.putImageData(out,0,0)
}
function enhance(canvas:Surface,s:Edit){
const {width:w,height:h}=canvas,ctx=context(canvas)
if(!s.whiten&&!s.mono&&!s.transparent&&!s.quantize&&!s.sharpen&&!s.remove&&!s.marks.length&&s.brightness===100&&s.contrast===100&&s.saturation===100)return
const frame=ctx.getImageData(0,0,w,h),d=frame.data,src=s.sharpen||s.marks.length?d.slice():d
for(let i=0;i<d.length;i+=4){
const gray=d[i]*.299+d[i+1]*.587+d[i+2]*.114
const light=Math.min(d[i],d[i+1],d[i+2])
if(s.transparent)d[i+3]*=Math.min(1,(255-light)/65)
if(s.remove&&Math.max(Math.abs(d[i]-src[0]),Math.abs(d[i+1]-src[1]),Math.abs(d[i+2]-src[2]))<=s.remove)d[i+3]=0
for(let k=i;k<i+3;k++){
let val=gray+(d[k]-gray)*s.saturation/100
if(s.sharpen&&i>=4*w&&i<d.length-4*w&&i%(4*w)>0&&i%(4*w)<4*w-4)val+=.25*(4*src[k]-src[k+4]-src[k-4]-src[k+4*w]-src[k-4*w])
val=(val*s.brightness/100-128)*s.contrast/100+128
if(s.whiten)val+=(255-val)*Math.min(1,Math.max(0,(light-135)/100))*s.whiten/100
d[k]=s.mono?(gray<155?0:255):s.quantize?Math.round(val/17)*17:val
}
}
for(const m of s.marks){
const r=m.r*w/100,cx=m.x*w/100,cy=m.y*h/100
for(let y=Math.max(0,Math.floor(cy-r));y<Math.min(h,cy+r);y++)for(let x=Math.max(0,Math.floor(cx-r));x<Math.min(w,cx+r);x++){
if((x-cx)**2+(y-cy)**2>r*r)continue
const i=(y*w+x)*4
if(m.restore)d.set(src.subarray(i,i+4),i);else d[i+3]=0
}}
ctx.putImageData(frame,0,0)
}
export async function renderImage(file:Blob,s:Edit,preview=false){
check(s.x>=0&&s.y>=0&&s.w>0&&s.h>0&&s.x+s.w<=100.001&&s.y+s.h<=100.001,"Crop must stay inside the image.")
const img=await bitmap(file)
try{
const scale=preview?Math.min(1,1000/Math.max(img.width,img.height)):1
const tw=Math.max(1,Math.round(img.width*scale)),th=Math.max(1,Math.round(img.height*scale))
const w=tw*s.w/100,h=th*s.h/100,rad=s.rotation*Math.PI/180
const rw=Math.abs(Math.cos(rad)*w)+Math.abs(Math.sin(rad)*h),rh=Math.abs(Math.sin(rad)*w)+Math.abs(Math.cos(rad)*h)
let W=pixels(s.width,s.unit,s.dpi),H=pixels(s.height,s.unit,s.dpi)
if(W&&H&&s.fit==="inside"){const ratio=Math.min(W/rw,H/rh);W=Math.round(rw*ratio);H=Math.round(rh*ratio)}
if(!W)W=Math.max(1,Math.round(H?H*rw/rh:rw))
if(!H)H=Math.max(1,Math.round(W*rh/rw))
guard(W,H)
const factor=preview?Math.min(1,1000/Math.max(W,H)):1
W=Math.max(1,Math.round(W*factor));H=Math.max(1,Math.round(H*factor))
const base=surface(tw,th);context(base).drawImage(img,0,0,tw,th);img.close()
perspective(base,s.points);enhance(base,s)
const out=surface(W,H),ctx=context(out)
if(s.format==="jpg"||s.remove||s.marks.length){ctx.fillStyle=s.background;ctx.fillRect(0,0,W,H)}
ctx.save();ctx.imageSmoothingQuality="high";ctx.translate(W/2,H/2)
const zoom=s.fit==="fill"?Math.max(W/rw,H/rh):Math.min(W/rw,H/rh)
ctx.scale((s.flipX?-1:1)*(s.fit==="stretch"?W/rw:zoom),(s.flipY?-1:1)*(s.fit==="stretch"?H/rh:zoom))
ctx.rotate(rad)
ctx.drawImage(base,tw*s.x/100,th*s.y/100,w,h,-w/2,-h/2,w,h)
ctx.restore();base.width=1
if(s.caption){const n=Math.min(W/10,H/14);ctx.fillStyle="white";ctx.fillRect(0,H-n*1.6,W,n*1.6);ctx.font=n+"px sans-serif";ctx.fillStyle="black";ctx.textAlign="center";ctx.fillText(s.caption,W/2,H-n*.5,W*.94)}
if(s.border){ctx.lineWidth=2*s.border*factor;ctx.strokeStyle="black";ctx.strokeRect(0,0,W,H)}
return out
}finally{img.close()}
}
export async function processImage(file:Blob,s:Edit,signal:AbortSignal,progress:(n:number)=>void){
const b=bounds(s.target)
check(["jpg","png","webp"].includes(s.format)&&s.minQuality>=1&&s.minQuality<=100,"Check output format and quality.")
abort(signal);const input=await imageInfo(file);abort(signal)
check(!input.animated||s.allowFrame,"Animated input. Confirm single-frame conversion in advanced settings.")
const canvas=await renderImage(file,s),fixed=!!(s.width||s.height)
const factors=[1,...(!fixed&&s.reduce?[.85,.68,.5,.35,.22,.12,.06]:[]),...(!fixed&&s.grow?[1.25,1.6,2,3]:[])]
let best:Blob|undefined,score=Infinity,quality=0,bw=0,bh=0,count=0
for(const factor of factors){
if(factor>1&&best&&best.size>=b.lo)break
const w=Math.max(1,Math.round(canvas.width*factor)),h=Math.max(1,Math.round(canvas.height*factor))
try{guard(w,h)}catch{break}
const current=factor===1?canvas:surface(w,h)
if(current!==canvas){const ctx=context(current);ctx.imageSmoothingQuality="high";ctx.drawImage(canvas,0,0,w,h)}
const tested=new Set<number>()
const attempt=async(q:number)=>{
abort(signal);tested.add(q)
const blob=await setDpi(await encode(current,s.format,q/100),s.writeDpi?s.dpi:0)
progress(++count);abort(signal)
const cost=distance(blob.size,b)*1e6+(b.ideal?Math.min(999999,Math.abs(blob.size-b.ideal)):100-q)
if(cost<score){score=cost;best=blob;quality=q;bw=w;bh=h}
return blob.size
}
const high=await attempt(100)
if(s.format!=="png"&&high>(b.ideal??b.hi)){
let lo=s.minQuality,hi=99
while(lo<=hi){const mid=(lo+hi)>>1
if(await attempt(mid)>(b.ideal??b.hi))hi=mid-1;else lo=mid+1}
for(let q=Math.max(s.minQuality,hi-2);q<=Math.min(99,hi+3);q++)if(!tested.has(q))await attempt(q)
}
if(current!==canvas)current.width=1
if(best&&matches(best.size,b))break
}
canvas.width=1
check(best,"No safe encoding was available.")
const output=await imageInfo(best)
check(output.width===bw&&output.height===bh&&output.format===s.format,"Reopened output does not match the encoded image.")
const warnings=["Re-encoded locally. Colour profiles and metadata can change. Enlarging cannot recover lost detail."]
if(s.target.mode==="exact"&&!matches(best.size,b))warnings.push("Exact match unavailable. This is the closest measured candidate.")
if(fixed&&!matches(best.size,b))warnings.push("Dimensions stayed fixed. Try changing format or removing the fixed size.")
return result(best,input,output,s.target,false,`${count} attempts · ${s.format==="png"?"PNG":quality+"% quality"}`,warnings,s.writeDpi?[["Resolution",output.dpi===s.dpi]]:[])
}