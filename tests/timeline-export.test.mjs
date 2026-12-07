import test from "node:test";
import assert from "node:assert/strict";
import {exportPlan,coverRect,encodePNG,EXPORT_MAX_BYTES} from "../src/timeline-render.js";
import {collectFrameArchive,mountTimelineExport} from "../src/timeline-export.js";
import {crc32} from "../src/zip.mjs";
const plan=(kind="sequence",orientation="horizontal",seconds=0)=>exportPlan({kind,orientation,seconds,duration:30});
test("Export fixed dimensions and exact frame timestamps, no inclusive duplicate at end",()=>{
 const a=plan();assert.deepEqual([a.width,a.height,a.fps,a.count],[640,360,24,48]);assert.equal(a.times[0],0);assert.equal(a.times[47],47/24);assert.ok(Object.isFrozen(a.times));
 const b=plan("sequence","vertical",30);assert.deepEqual([b.width,b.height,b.start],[360,640,28]);assert.equal(b.times[47],28+47/24);assert.ok(b.times[47]<30);
 const c=plan("png","vertical",30);assert.deepEqual([c.width,c.height,c.count,c.fps,c.start],[720,1280,1,0,30]);
 assert.deepEqual([plan("png").width,plan("png").height],[1280,720]);assert.equal(plan("sequence","horizontal",-1).start,0);
});
test("Export rejects unsupported formats and invalid duration/time",()=>{
 for(const x of [{kind:"mp4"},{orientation:"square"},{seconds:NaN},{duration:1},{duration:Infinity},{duration:601}])assert.throws(()=>exportPlan({kind:"sequence",orientation:"horizontal",seconds:0,duration:30,...x}));
});
test("Export cover geometry crops rather than distorting portrait and landscape sources",()=>{
 assert.deepEqual(coverRect(100,200,640,360),{x:0,y:-460,width:640,height:1280});
 assert.deepEqual(coverRect(200,100,360,640),{x:-460,y:0,width:1280,height:640});
 assert.deepEqual(coverRect(640,360,640,360),{x:0,y:0,width:640,height:360});
 assert.throws(()=>coverRect(0,1,2,3));
});
function readZip(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),decoder=new TextDecoder(),entries=new Map();let offset=0;
 while(view.getUint32(offset,true)===0x04034b50){
  const size=view.getUint32(offset+18,true),nameLength=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true),start=offset+30+nameLength+extra;
  const name=decoder.decode(bytes.subarray(offset+30,offset+30+nameLength)),data=bytes.subarray(start,start+size);
  assert.equal(crc32(data),view.getUint32(offset+14,true));entries.set(name,data);offset=start+size;
 }
 assert.equal(view.getUint32(offset,true),0x02014b50);return entries;
}
test("Export uses existing ZIP writer, sequential frames, manifest and no audio claim",async()=>{
 const p=plan("sequence","vertical",3.25),signal=new AbortController().signal,seen=[];
 // Synthetic encoded payload doubles, not a browser PNG decoding test.
 const blob=await collectFrameArchive({plan:p,preset:"dust",sourceKinds:["photo","illustration"],signal,renderPNG:async seconds=>{seen.push(seconds);return new Blob([Uint8Array.of(137,80,78,71)],{type:"image/png"});}});
 assert.equal(blob.type,"application/zip");assert.deepEqual(seen,p.times);
 const entries=readZip(new Uint8Array(await blob.arrayBuffer()));
 assert.equal(entries.size,50);assert.ok(entries.has("frame-00001.png"));assert.ok(entries.has("frame-00048.png"));
 const manifest=JSON.parse(new TextDecoder().decode(entries.get("manifest.json")));
 assert.equal(manifest.audio,false);assert.equal(manifest.codec,"png");assert.equal(manifest.container,"zip");assert.equal(manifest.fps,24);assert.equal(manifest.frameCount,48);assert.deepEqual(manifest.frameTimes,p.times);assert.equal(manifest.weather,"dust");
});
test("Export refuses oversized archive payloads and invalid PNG results",async()=>{
 const signal=new AbortController().signal,p=plan();let calls=0;
 await assert.rejects(collectFrameArchive({plan:p,preset:"none",sourceKinds:[],signal,maxBytes:3,renderPNG:async()=>{calls++;return new Blob(["four"],{type:"image/png"});}}),/limite/);assert.equal(calls,1);
 await assert.rejects(collectFrameArchive({plan:p,preset:"none",sourceKinds:[],signal,renderPNG:async()=>new Blob(["x"],{type:"image/jpeg"})}),/inválido/);
 assert.equal(EXPORT_MAX_BYTES,32*1024*1024);
});
test("Export cancellation stops archive collection before next frame",async()=>{
 const controller=new AbortController();let calls=0;
 await assert.rejects(collectFrameArchive({plan:plan(),preset:"none",sourceKinds:[],signal:controller.signal,renderPNG:async()=>{calls++;controller.abort();return new Blob(["x"],{type:"image/png"});}}),/cancelada/);assert.equal(calls,1);
});
test("PNG encoder handles cancellation, null and success without publishing stale blobs",async()=>{
 const signal=new AbortController().signal,blob=new Blob(["png"],{type:"image/png"});
 assert.equal(await encodePNG({toBlob(fn,type){assert.equal(type,"image/png");fn(blob);}},signal),blob);
 await assert.rejects(encodePNG({toBlob(fn){fn(null);}},signal),/codificar/);
 const controller=new AbortController();let callback;const result=encodePNG({toBlob(fn){callback=fn;}},controller.signal);
 controller.abort();await assert.rejects(result,/cancelada/);callback(blob);
});

test("Timeline export rejects PNG and ZIP clicks while a photo is loading",async()=>{
 const events=new Map();
 const element=()=>({
  attrs:new Map(),textContent:"",
  addEventListener(type,callback){events.set(this,callback);},
  setAttribute(name,value){this.attrs.set(name,value);},
  removeAttribute(name){this.attrs.delete(name);}
 });
 const nodes=Object.fromEntries(["orientation","kind","start","cancel","status","link","photo-hint"].map(name=>[name,element()]));
 nodes["photo-hint"].id="photo-hint";
 nodes.orientation.value="horizontal";
 const root={
  ownerDocument:{defaultView:{},addEventListener(){}},
  querySelector(selector){return nodes[selector.slice("[data-tl-export-".length,-1)]??(selector==="[data-tl-weather-preset]"?{value:"none"}:null);}
 };
 let captures=0;
 const exporter=mountTimelineExport(root,{timeline:{duration:30},driver:{
  pause(){},snapshot(){captures++;throw Error("Capture attempted");}
 }});
 exporter.setPhotoPending(true);
 assert.equal(nodes.start.attrs.get("aria-disabled"),"true");
 assert.equal(nodes.start.attrs.get("aria-describedby"),"photo-hint");
 assert.equal(nodes.cancel.attrs.get("aria-disabled"),"true");
 assert.equal(nodes["photo-hint"].hidden,false);
 for(const kind of ["png","sequence"]){
  nodes.kind.value=kind;
  await events.get(nodes.start)();
 }
 assert.equal(captures,0);
 exporter.setPhotoPending(false);
 assert.equal(nodes.start.attrs.get("aria-disabled"),"false");
 assert.equal(nodes.start.attrs.has("aria-describedby"),false);
 assert.equal(nodes["photo-hint"].hidden,true);
 await events.get(nodes.start)();
 assert.equal(captures,1);
});
