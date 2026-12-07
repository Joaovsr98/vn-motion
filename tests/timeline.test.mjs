import test from "node:test";
import assert from "node:assert/strict";
import {createTimeline,sampleTimeline,createTimelinePlayer} from "../lib/timeline.js";
const spec=()=>({duration:30,chapters:[{id:"refugio",start:0},{id:"tempo",start:6},{id:"energia",start:12},{id:"momentos",start:18},{id:"lar",start:24}],tracks:[{id:"camera",reduced:1,keyframes:[{at:0,value:1},{at:30,value:1.2}]},{id:"luz",reduced:.8,keyframes:[{at:0,value:0},{at:6,value:1,ease:"smooth"},{at:30,value:.8}]},{id:"texto",reduced:1,keyframes:[{at:4,value:0},{at:5,value:1,ease:"step"}]}]});
test("timeline selects exact chapter boundaries and endpoints",()=>{const t=createTimeline(spec());assert.equal(sampleTimeline(t,5.999).chapter,"refugio");assert.equal(sampleTimeline(t,6).chapter,"tempo");assert.equal(sampleTimeline(t,6).chapterProgress,0);assert.equal(sampleTimeline(t,30).chapterProgress,1);assert.equal(sampleTimeline(t,30).ended,true)});
test("timeline synchronizes linear and eased tracks",()=>{const t=createTimeline(spec()),s=sampleTimeline(t,3);assert.ok(Math.abs(s.values.camera-1.02)<1e-10);assert.equal(s.values.luz,.5);assert.equal(sampleTimeline(t,4.999).values.texto,0);assert.equal(sampleTimeline(t,5).values.texto,1)});
test("timeline clamps seeks and holds edge keyframes",()=>{const t=createTimeline(spec());assert.equal(sampleTimeline(t,-2).time,0);assert.equal(sampleTimeline(t,100).time,30);assert.equal(sampleTimeline(t,0).values.texto,0);assert.equal(sampleTimeline(t,30).values.texto,1);assert.throws(()=>sampleTimeline(t,NaN))});
test("timeline validates duplicate, unordered and invalid inputs",()=>{for(const mutate of [s=>s.duration=0,s=>s.duration=Infinity,s=>s.chapters[0].start=1,s=>s.chapters[1].start=0,s=>s.chapters[1].id=s.chapters[0].id,s=>s.tracks[1].id=s.tracks[0].id,s=>s.tracks[0].keyframes[1].at=0,s=>s.tracks[0].keyframes[1].ease="constructor",s=>s.tracks[0].reduced=NaN,s=>s.tracks[0].keyframes[0].value=Infinity]){const s=spec();mutate(s);assert.throws(()=>createTimeline(s))}});
test("timeline enforces bounded track/keyframe/chapter counts",()=>{for(const mutate of [s=>s.chapters=[],s=>s.tracks=Array(65).fill(s.tracks[0]),s=>s.tracks[0].keyframes=Array(257).fill(s.tracks[0].keyframes[0]),s=>s.duration=601]){const s=spec();mutate(s);assert.throws(()=>createTimeline(s))}});
test("timeline compiled data is immutable and independent of source",()=>{const s=spec(),t=createTimeline(s);s.tracks[0].keyframes[0].value=99;s.chapters[0].id="changed";assert.equal(sampleTimeline(t,0).values.camera,1);assert.equal(t.chapters[0].id,"refugio");assert.throws(()=>{t.tracks[0].keyframes[0].value=7})});
test("timeline reduced mode uses explicit static values while chapters remain navigable",()=>{const t=createTimeline(spec());const s=sampleTimeline(t,18,{reduced:true});assert.equal(s.chapter,"momentos");assert.deepEqual(s.values,{camera:1,luz:.8,texto:1});assert.equal(sampleTimeline(t,24,{reduced:true}).chapter,"lar")});
test("player does not autoplay and pauses without consuming clock",()=>{const p=createTimelinePlayer(createTimeline(spec()));assert.equal(p.tick(5).time,0);p.play();assert.equal(p.tick(5).time,5);p.pause();assert.equal(p.tick(10).time,5);p.play();assert.equal(p.tick(1).chapter,"tempo")});
test("player ends, seeks, selects and replays explicitly",()=>{const p=createTimelinePlayer(createTimeline(spec()));p.play();assert.equal(p.tick(100).ended,true);assert.equal(p.playing,false);p.play();assert.equal(p.playing,false);assert.equal(p.select("energia").time,12);p.play();assert.equal(p.tick(1).time,13);assert.throws(()=>p.select("absent"))});
test("player loop is opt-in and handles large finite deltas",()=>{const p=createTimelinePlayer(createTimeline(spec()),{loop:true});p.play();assert.equal(p.tick(35).time,5);assert.equal(p.tick(25).time,0);assert.equal(p.playing,true);assert.ok(Number.isFinite(p.tick(Number.MAX_VALUE).time))});
test("player reduced motion stops playback and does not auto-resume",()=>{const p=createTimelinePlayer(createTimeline(spec()));p.play();p.tick(8);p.setReduced(true);assert.equal(p.playing,false);p.play();assert.equal(p.tick(10).time,8);assert.equal(p.select("lar").values.camera,1);p.setReduced(false);assert.equal(p.playing,false);p.play();assert.equal(p.tick(1).time,25)});
test("player disposal is idempotent and prevents future state changes",()=>{const p=createTimelinePlayer(createTimeline(spec()));p.play();p.tick(3);p.dispose();p.dispose();p.play();p.seek(20);p.select("lar");assert.equal(p.tick(5).time,3);assert.equal(p.playing,false)});
test("player rejects invalid active deltas and maintains finite state",()=>{const p=createTimelinePlayer(createTimeline(spec()));p.play();for(const v of [-1,NaN,Infinity])assert.throws(()=>p.tick(v));assert.equal(p.snapshot().time,0)});

test("timeline rejects sparse chapter, track and keyframe arrays at compilation",()=>{
 for(const mutate of [s=>s.chapters=Array(1),s=>s.tracks=Array(1),s=>s.tracks[0].keyframes=Array(1),s=>delete s.chapters[2],s=>delete s.tracks[1],s=>delete s.tracks[0].keyframes[1]]){
  const s=spec();mutate(s);assert.throws(()=>createTimeline(s),/must not contain holes/);
 }
});
test("timeline rejects inherited array entries",()=>{
 const s=spec(),chapters=Array(1);Object.setPrototypeOf(chapters,Object.assign(Object.create(Array.prototype),{0:{id:"first",start:0}}));s.chapters=chapters;
 assert.throws(()=>createTimeline(s),/must not contain holes/);
});
test("timeline rejects non-string easing without coercion",()=>{
 let coerced=false;
 const obj={toString(){coerced=true;return "linear"}};
 for(const ease of [["linear"],new String("linear"),obj,null,0,true,Symbol("linear"),"constructor","__proto__","toString"]){
  const s=spec();s.tracks[0].keyframes[1].ease=ease;assert.throws(()=>createTimeline(s),/Invalid keyframe/);
 }
 assert.equal(coerced,false);
});
test("timeline easing is detached from mutable input and defaults only when absent",()=>{
 const s=spec();s.tracks[0].keyframes[1].ease="linear";
 const t=createTimeline(s),before=sampleTimeline(t,15);
 s.tracks[0].keyframes[1].ease=["smooth"];
 s.tracks[0].keyframes[1].value=99;
 assert.deepEqual(sampleTimeline(t,15),before);
 assert.equal(t.tracks[0].keyframes[0].ease,"linear");
 assert.equal(t.tracks[0].keyframes[1].ease,"linear");
});

function growOnFirstRead(first,makeExtra,max){
 const input=[first];let reads=0;
 Object.defineProperty(input,0,{get(){
  reads++;
  for(let i=1;i<=max;i++)input.push(makeExtra(i));
  return first;
 }});
 return {input,reads:()=>reads};
}
test("TL-04: chapter getter cannot extend validated compilation length",()=>{
 const s=spec(),a=growOnFirstRead({id:"intro",start:0},i=>({id:"extra-"+i,start:i/100}),64);
 s.chapters=a.input;const t=createTimeline(s);
 assert.equal(a.input.length,65);assert.equal(a.reads(),1);assert.equal(t.chapters.length,1);
 assert.equal(sampleTimeline(t,1).chapter,"intro");
});
test("TL-04: track getter cannot extend validated compilation length",()=>{
 const s=spec(),a=growOnFirstRead(s.tracks[0],i=>({id:"extra-"+i,reduced:0,keyframes:[{at:0,value:0}]}),64);
 s.tracks=a.input;const t=createTimeline(s);
 assert.equal(a.input.length,65);assert.equal(a.reads(),1);assert.equal(t.tracks.length,1);
 assert.deepEqual(Object.keys(sampleTimeline(t,0).values),["camera"]);
});
test("TL-04: keyframe getter cannot extend validated compilation length",()=>{
 const s=spec(),a=growOnFirstRead({at:0,value:1},i=>({at:i/100,value:2}),256);
 s.tracks[0].keyframes=a.input;const t=createTimeline(s);
 assert.equal(a.input.length,257);assert.equal(a.reads(),1);assert.equal(t.tracks[0].keyframes.length,1);
 assert.equal(sampleTimeline(t,3).values.camera,1);
});
test("TL-04: array references and validated lengths are read once",()=>{
 for(const field of ["chapters","tracks","keyframes"]){
  const s=spec(),owner=field==="keyframes"?s.tracks[0]:s,initial=owner[field];let refReads=0,lengthReads=0;
  const wrapped=new Proxy(initial,{get(target,key,receiver){
   if(key==="length"){lengthReads++;return lengthReads===1?target.length:1000;}
   return Reflect.get(target,key,receiver);
  }});
  Object.defineProperty(owner,field,{get(){refReads++;return refReads===1?wrapped:Array(1000);}});
  const t=createTimeline(s),compiled=field==="keyframes"?t.tracks[0].keyframes:t[field];
  assert.equal(refReads,1);assert.equal(lengthReads,1);assert.equal(compiled.length,initial.length);
 }
});
test("TL-04: shrinking an array during compilation still rejects missing entries",()=>{
 const s=spec(),chapters=s.chapters,first=chapters[0];
 Object.defineProperty(chapters,0,{get(){chapters.length=1;return first;}});
 assert.throws(()=>createTimeline(s),/must not contain holes/);
});
test("TL-04: exact limits remain accepted; over-limit arrays fail before reading entries",()=>{
 const s={duration:30,chapters:Array.from({length:64},(_,i)=>({id:"c-"+i,start:i/3})),tracks:Array.from({length:64},(_,i)=>({id:"t-"+i,reduced:0,keyframes:Array.from({length:256},(_,j)=>({at:j/10,value:j}))}))};
 const t=createTimeline(s);assert.equal(t.chapters.length,64);assert.equal(t.tracks.length,64);assert.equal(t.tracks[63].keyframes.length,256);
 for(const field of ["chapters","tracks","keyframes"]){
  const copy=spec(),owner=field==="keyframes"?copy.tracks[0]:copy;let read=false;
  const over=Array(field==="keyframes"?257:65);Object.defineProperty(over,0,{get(){read=true;throw Error("must not read");}});
  owner[field]=over;assert.throws(()=>createTimeline(copy),RangeError);assert.equal(read,false);
 }
});
test("TL-04: invalid proxy lengths are rejected before indexed reads",()=>{
 for(const length of [NaN,Infinity,1.5,-1,"1",65]){
  const s=spec();let read=false;
  s.chapters=new Proxy([{id:"intro",start:0}],{get(target,key,receiver){
   if(key==="length")return length;
   if(key==="0")read=true;
   return Reflect.get(target,key,receiver);
  }});
  assert.throws(()=>createTimeline(s),RangeError);assert.equal(read,false);
 }
});
