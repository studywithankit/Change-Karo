import {test} from "node:test"
import assert from "node:assert/strict"
import {target,bounds,guard,matches,pixels,deepTarget,safeName} from "../lib/student/limits.ts"
test("integer bytes, strict limits and ranges",()=>{
const b=bounds(target)
assert(!matches(50000,b));assert(matches(49999,b))
const a=bounds({...target,mode:"atMost"})
assert(!matches(50001,a));assert(matches(50000,a))
assert.equal(bounds({...target,binary:true}).hi,51199)
assert.equal(bounds({...target,mode:"between",min:"50",margin:50}).hi,50000)
assert.throws(()=>bounds({...target,mode:"between",min:"51"}))
assert.throws(()=>bounds({...target,max:"1e5"}))
assert.throws(()=>deepTarget(new URLSearchParams("maxKB=-1"),target))
assert.equal(bounds({...target,mode:"exact",unit:"MB",max:"0.5"}).lo,500000)
assert.equal(pixels(2.54,"cm",300),300);assert.throws(()=>guard(55555,6))
})
test("safe collision handling",()=>{let used=new Set();assert.equal(safeName("../abc","jpg",used),"abc.jpg");assert.equal(safeName("abc","jpg",used),"abc-2.jpg")})
import {parseRequirements as parse} from "../lib/student/reader.ts"
test("notification with two documents",()=>{
const [photo,sig]=parse("Photograph should be 20 KB to 50 KB in JPG format with dimensions of 200 × 230 pixels. Signature should be between 10 KB and 20 KB.")
assert.deepEqual([photo.min,photo.max,photo.format,photo.width,photo.height,sig.min,sig.max],["20","50","jpg",200,230,"10","20"])
})
test("Hindi ranges and strict boundaries",()=>{
assert.equal(parse("हस्ताक्षर १० केबी से २० केबी")[0].min,"10")
assert.equal(parse("photo less than 50 KB")[0].strict,true)
assert.equal(parse("signature 10–20 KB")[0].max,"20")
assert.equal(parse("photo not exceeding 0.1 MB")[0].max,"100")
assert.equal(parse("photo 3.5 cm x 4.5 cm 300 DPI")[0].width,413)
})
test("missing, unsupported, conflicting",()=>{
assert.equal(parse("hello").length,0)
assert(parse("photo 5 GB")[0].warnings.length>=2)
assert(parse("signature minimum 70 KB maximum 20 KB")[0].warnings.includes("Minimum exceeds maximum"))
})

test("strict deep links, fractions, and empty parameters",()=>{
assert.equal(bounds(deepTarget(new URLSearchParams("maxKB=50"),target)).hi,49999)
for(const q of ["maxKB=", "maxKB=5&maxKB=10", "minKB=5&maxKB=1"])assert.throws(()=>deepTarget(new URLSearchParams(q),target))
assert.equal(bounds({...target,max:"0.050001"}).hi,50)
assert.equal(bounds({...target,mode:"minimum",min:"5",strict:true}).lo,5001)
})
test("unknown formats are left blank for confirmation",()=>{
assert.equal(parse("photo JPEG or PNG 50 KB")[0].format,"")
})
