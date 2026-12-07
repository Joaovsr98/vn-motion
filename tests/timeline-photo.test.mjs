import test from "node:test";
import assert from "node:assert/strict";
import {photoDimensions,matchesPhotoHeader,createPhotoSlots,prepareLocalPhoto} from "../src/timeline-photo.js";
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
function asset(name){return {node:{name},released:0,dispose(){this.released++}}}
function fixture(){const requests=[],attached=[];const slots=createPhotoSlots({ids:["a","b"],prepare:(file,signal)=>{const d=deferred();requests.push({file,signal,...d});return d.promise},attach:(id,node)=>attached.push({id,node})});return {slots,requests,attached}}
test("Timeline Photo bounds retained dimensions and preserves aspect ratio",()=>{
 assert.deepEqual(photoDimensions(800,600),{width:800,height:600});
 assert.deepEqual(photoDimensions(4000,2000),{width:1600,height:800});
 assert.deepEqual(photoDimensions(2000,4000),{width:800,height:1600});
 const square=photoDimensions(4000,4000);assert.ok(square.width*square.height<=1500000);assert.equal(square.width,square.height);
 for(const [w,h] of [[0,2],[NaN,1],[1.2,5],[6000,6000],[Infinity,3]])assert.throws(()=>photoDimensions(w,h));
});
test("Timeline Photo requires supported magic bytes matching MIME",()=>{
 assert.equal(matchesPhotoHeader("image/jpeg",Uint8Array.of(255,216,255)),true);
 assert.equal(matchesPhotoHeader("image/png",Uint8Array.of(137,80,78,71,13,10,26,10)),true);
 assert.equal(matchesPhotoHeader("image/webp",Uint8Array.of(82,73,70,70,0,0,0,0,87,69,66,80)),true);
 assert.equal(matchesPhotoHeader("image/png",Uint8Array.of(255,216,255)),false);
 assert.equal(matchesPhotoHeader("image/jpeg",Uint8Array.of(255,216)),false);
 assert.equal(matchesPhotoHeader("image/svg+xml",Uint8Array.of(255,216,255)),false);
});
test("Timeline Photo rejects invalid file type, size and header before browser allocation",async()=>{
 const signal=new AbortController().signal,document={get defaultView(){throw Error("browser accessed")}};
 for(const file of [{type:"image/svg+xml",size:12},{type:"image/png",size:0},{type:"image/jpeg",size:16*1024*1024}])await assert.rejects(prepareLocalPhoto(file,{document,signal}),/Escolha/);
 const file=new Blob(["not an image"],{type:"image/png"});await assert.rejects(prepareLocalPhoto(file,{document,signal}),/Formato/);
});
test("Timeline Photo replacement retains previous photo on failed decode",async()=>{
 const f=fixture(),a=asset("old"),p=f.slots.replace("a","old");f.requests[0].resolve(a);assert.equal(await p,"applied");
 const q=f.slots.replace("a","bad");f.requests[1].reject(Error("bad"));await assert.rejects(q,/bad/);assert.equal(a.released,0);assert.equal(f.slots.has("a"),true);
 f.slots.dispose();assert.equal(a.released,1);
});
test("Timeline Photo only latest pending decode may attach, even across chapters",async()=>{
 const f=fixture(),a=asset("old"),b=asset("new"),p=f.slots.replace("a","a"),q=f.slots.replace("b","b");
 assert.equal(f.requests[0].signal.aborted,true);f.requests[1].resolve(b);assert.equal(await q,"applied");f.requests[0].resolve(a);assert.equal(await p,"stale");
 assert.equal(a.released,1);assert.deepEqual(f.attached,[{id:"b",node:b.node}]);assert.equal(f.slots.has("a"),false);f.slots.dispose();assert.equal(b.released,1);
});
test("Timeline Photo replaces and removes only the selected slot",async()=>{
 const f=fixture(),a=asset("a"),b=asset("b"),c=asset("c");
 for(const [id,x] of [["a",a],["b",b],["a",c]]){const p=f.slots.replace(id,x.node.name);f.requests.at(-1).resolve(x);await p;}
 assert.equal(a.released,1);assert.equal(b.released,0);assert.equal(c.released,0);
 f.slots.remove("a");assert.equal(c.released,1);assert.equal(f.slots.has("b"),true);f.slots.dispose();f.slots.dispose();assert.equal(b.released,1);
});
test("Timeline Photo remove and dispose cancel pending preparations and release late results",async()=>{
 const f=fixture(),a=asset("a"),b=asset("b"),p=f.slots.replace("a","a");f.slots.remove("a");assert.equal(f.requests[0].signal.aborted,true);
 f.requests[0].resolve(a);assert.equal(await p,"stale");assert.equal(a.released,1);
 const q=f.slots.replace("b","b");f.slots.dispose();assert.equal(f.requests[1].signal.aborted,true);f.requests[1].resolve(b);assert.equal(await q,"stale");assert.equal(b.released,1);assert.deepEqual(f.attached,[]);
 assert.equal(await f.slots.replace("a","new"),"stale");
});
test("Timeline Photo rejects unknown slot and releases failed attachment",async()=>{
 const a=asset("bad");const slots=createPhotoSlots({ids:["a"],prepare:async()=>a,attach(){throw Error("attach")}});await assert.rejects(slots.replace("unknown",{}),/desconhecido/);await assert.rejects(slots.replace("a",{}),/attach/);assert.equal(a.released,1);assert.equal(slots.has("a"),false);slots.dispose();
});
