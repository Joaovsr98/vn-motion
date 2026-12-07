import test from "node:test";import assert from "node:assert/strict";import {AdaptiveQuality,frameInterval} from "../lib/three/performance.mjs";import {crc32,makeZip} from "../src/zip.mjs";
test("adaptive resolution decreases after slow samples",()=>{const a=new AdaptiveQuality();for(let i=0;i<70;i++)a.sample(1/15,"auto",true);assert.ok(a.scale<1&&a.scale>=.65)});
test("manual quality restores scale",()=>{const a=new AdaptiveQuality();a.scale=.7;for(let i=0;i<62;i++)a.sample(1/60,"high",false);assert.equal(a.scale,1)});
test("mobile frame budget",()=>assert.ok(frameInterval(true)>frameInterval(false)));
test("CRC32 standard",()=>assert.equal(crc32(new TextEncoder().encode("123456789")),0xcbf43926));
test("ZIP signatures and CRC",()=>{const b=makeZip({"hello.txt":"hello","src/a.js":"x"}),d=new DataView(b.buffer);assert.equal(d.getUint32(0,true),0x04034b50);assert.equal(d.getUint32(b.length-22,true),0x06054b50);assert.equal(d.getUint16(b.length-12,true),2);assert.equal(d.getUint32(14,true),crc32(new TextEncoder().encode("hello")))});
test("ZIP rejects traversal",()=>assert.throws(()=>makeZip({"../x":"bad"})));

const frames=(q,n,dt,quality="auto",mobile=true)=>{for(let i=0;i<n;i++)q.sample(dt,quality,mobile)};
test("adaptive detects sustained severe stalls above 250ms",()=>{const q=new AdaptiveQuality();frames(q,6,.4);assert.equal(q.scale,.85);assert.equal(q.fps,3);frames(q,24,.4);assert.equal(q.scale,.65)});
test("adaptive requires fresh evidence after a deliberate pause",()=>{const q=new AdaptiveQuality();frames(q,15,1/15);assert.equal(q.slow,1);q.sample(0,"auto",true);assert.equal(q.slow,0);assert.equal(q.fps,0);frames(q,15,1/15);assert.equal(q.scale,1);frames(q,15,1/15);assert.equal(q.scale,.85)});
test("adaptive resets stale streak when target changes",()=>{const q=new AdaptiveQuality();frames(q,20,.05,"auto",false);assert.equal(q.slow,1);frames(q,20,.05,"auto",true);assert.equal(q.scale,1);assert.equal(q.slow,1);frames(q,20,.05,"auto",true);assert.equal(q.scale,.85)});
test("adaptive resets after invalid input and large clock gaps",()=>{const q=new AdaptiveQuality();frames(q,15,1/15);q.sample(NaN,"auto",true);assert.equal(q.slow,0);frames(q,15,1/15);q.sample(6,"auto",true);assert.equal(q.fps,0);assert.equal(q.slow,0);assert.equal(q.scale,1)});
test("manual override immediately restores resolution and resets streak",()=>{const q=new AdaptiveQuality();frames(q,30,1/15);assert.equal(q.scale,.85);assert.equal(q.sample(0,"high",true),true);assert.equal(q.scale,1);assert.equal(q.slow,0);frames(q,15,1/15,"auto",true);assert.equal(q.scale,1)});
test("adaptive recovery requires five fresh good windows and stays bounded",()=>{const q=new AdaptiveQuality();frames(q,90,1/15);assert.equal(q.scale,.65);frames(q,120,1/30);assert.equal(q.scale,.65);frames(q,30,1/30);assert.equal(q.scale,.75);frames(q,900,1/30);assert.equal(q.scale,1)});
