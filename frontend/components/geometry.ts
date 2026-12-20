export type Rect = [number,number,number,number]
export const full:Rect=[0,0,1,1]
export const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v))
export function valid([l,t,r,b]:Rect){
 return l>=0&&t>=0&&r<=1.000001&&b<=1.000001&&r-l>=.005&&b-t>=.005
}
export function selectPages(scope:string,range:string,index:number,count:number){
 const pages = Array.from({length:count},(_,i)=>i)
 if(scope==='Current')return [index]
 if(scope==='Odd'||scope==='Even')return pages.filter(i=>i%2===(scope==='Odd'?0:1))
 if(scope==='All')return pages
 const out=new Set<number>()
 for(const part of range.split(',')){
 const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
 if(!m)throw Error('Enter pages like 1, 3-6, 9.')
 const a=+m[1],b=+(m[2]||m[1])
 if(a<1||b<a||b>count)throw Error('Page range outside document or reversed.')
 for(let n=a;n<=b;n++)out.add(n-1)
 }
 return [...out]
}
export function pdfBox([l,t,r,b]:Rect,view:{width:number;height:number;convertToPdfPoint:(x:number,y:number)=>number[]}){
 const [x,y]=view.convertToPdfPoint(l*view.width,t*view.height)
 const [u,v]=view.convertToPdfPoint(r*view.width,b*view.height)
 return [Math.min(x,u),Math.min(y,v),Math.abs(x-u),Math.abs(y-v)] as Rect
}
export function detect(data:Uint8ClampedArray,w:number,h:number,threshold:number,padding:number):Rect|null{
 let l=w,t=h,r=-1,b=-1
 const rows=new Uint32Array(h),cols=new Uint32Array(w)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=(y*w+x)*4
 if(Math.min(data[i],data[i+1],data[i+2])<threshold){rows[y]++;cols[x]++}
 }
 for(let i=0;i<h;i++)if(rows[i]>=2){t=Math.min(t,i);b=i}
 for(let i=0;i<w;i++)if(cols[i]>=2){l=Math.min(l,i);r=i}
 if(r<l||b<t)return null
 const box:Rect=[clamp((l-padding)/w),clamp((t-padding)/h),clamp((r+1+padding)/w),clamp((b+1+padding)/h)]
 return valid(box)?box:null
}
