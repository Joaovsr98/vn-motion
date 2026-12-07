import test from "node:test";
import assert from "node:assert/strict";
import {createTimeline} from "../lib/timeline.js";
import {mountTimeline} from "../lib/timeline-browser.js";
const timeline=createTimeline({duration:2,chapters:[{id:"a",start:0},{id:"b",start:1}],tracks:[{id:"x",reduced:0,keyframes:[{at:0,value:1},{at:2,value:2}]}]});
class Target{
 constructor(){this.events=new Map()}
 addEventListener(type,fn){if(!this.events.has(type))this.events.set(type,new Set());this.events.get(type).add(fn)}
 removeEventListener(type,fn){this.events.get(type)?.delete(fn)}
 fire(type){for(const fn of [...(this.events.get(type)??[])])fn({type})}
}
function fixture({reduced=false,observer=true}={}){
 const doc=new Target(),mq=new Target(),frames=new Map(),renders=[];let id=0,io;mq.matches=reduced;doc.hidden=false;
 const win={matchMedia:()=>mq,requestAnimationFrame:fn=>{frames.set(++id,fn);return id},cancelAnimationFrame:n=>frames.delete(n)};
 if(observer)win.IntersectionObserver=class{constructor(cb){this.cb=cb;io=this}observe(target){this.target=target}disconnect(){this.disconnected=true}};
 doc.defaultView=win;const root={ownerDocument:doc};
 const mount=()=>mountTimeline(root,{timeline,render:(s,m)=>renders.push({s,m})});
 return {root,doc,mq,frames,renders,mount,get io(){return io},visible(v){io.cb([{target:root,isIntersecting:v}])},frame(now){const n=frames.keys().next().value;assert.notEqual(n,undefined);const cb=frames.get(n);frames.delete(n);cb(now)},last:()=>renders.at(-1)};
}
test("browser Timeline starts static and schedules only explicit visible play",()=>{const f=fixture(),p=f.mount();assert.equal(f.frames.size,0);p.play();assert.equal(f.frames.size,0);f.visible(true);assert.equal(f.frames.size,0);p.play();assert.equal(f.frames.size,1);f.frame(0);f.frame(500);assert.equal(p.snapshot().time,.5);p.pause();assert.equal(f.frames.size,0);p.dispose()});
test("browser Timeline stops offscreen and does not resume without play",()=>{const f=fixture(),p=f.mount();f.visible(true);p.play();f.frame(10);f.frame(510);f.visible(false);assert.equal(f.frames.size,0);f.visible(true);assert.equal(f.frames.size,0);p.play();f.frame(9000);assert.equal(p.snapshot().time,.5);p.dispose()});
test("browser Timeline hidden tab and global pause are independent gates",()=>{const f=fixture(),p=f.mount();f.visible(true);p.play();f.doc.hidden=true;f.doc.fire("visibilitychange");assert.equal(f.frames.size,0);p.setGlobalPaused(true);f.doc.hidden=false;f.doc.fire("visibilitychange");p.play();assert.equal(f.frames.size,0);p.setGlobalPaused(false);assert.equal(f.frames.size,0);p.play();assert.equal(f.frames.size,1);p.dispose()});
test("browser Timeline reacts to reduced preference, keeps manual selection",()=>{const f=fixture(),p=f.mount();f.visible(true);p.play();f.mq.matches=true;f.mq.fire("change");assert.equal(f.frames.size,0);p.select("b");assert.equal(p.snapshot().chapter,"b");assert.equal(p.snapshot().values.x,0);p.play();assert.equal(f.frames.size,0);f.mq.matches=false;f.mq.fire("change");assert.equal(f.frames.size,0);p.dispose()});
test("browser Timeline starts reduced and no observer falls back to manual",()=>{for(const opts of [{reduced:true},{observer:false}]){const f=fixture(opts),p=f.mount();if(opts.reduced)f.visible(true);p.play();assert.equal(f.frames.size,0);p.seek(1);assert.equal(p.snapshot().chapter,"b");p.dispose()}});
test("browser Timeline discards long gaps and resets clock on seek",()=>{const f=fixture(),p=f.mount();f.visible(true);p.play();f.frame(0);f.frame(5000);assert.equal(p.snapshot().time,0);p.seek(.5);f.frame(5500);assert.equal(p.snapshot().time,.5);f.frame(6000);assert.equal(p.snapshot().time,1);p.dispose()});
test("browser Timeline end stops RAF and remount disposes former instance",()=>{const f=fixture(),p=f.mount();f.visible(true);p.play();p.seek(2);assert.equal(f.frames.size,0);const old=f.io;const q=f.mount();assert.equal(old.disconnected,true);p.play();assert.equal(f.frames.size,0);q.dispose();q.dispose();assert.equal(f.doc.events.get("visibilitychange").size,0);assert.equal(f.mq.events.get("change").size,0)});
test("browser Timeline renderer failure during mount removes listeners",()=>{const f=fixture();assert.throws(()=>mountTimeline(f.root,{timeline,render(){throw Error("render")}}),/render/);assert.equal(f.io.disconnected,true);assert.equal(f.doc.events.get("visibilitychange").size,0);assert.equal(f.mq.events.get("change").size,0)});

test("browser Timeline legacy preference events synchronize static samples without autoplay",()=>{
 const f=fixture(),handlers=new Set();
 f.mq.addEventListener=undefined;f.mq.removeEventListener=undefined;
 f.mq.addListener=fn=>handlers.add(fn);f.mq.removeListener=fn=>handlers.delete(fn);
 const p=f.mount();p.seek(1);assert.equal(f.last().s.values.x,1.5);assert.equal(handlers.size,1);
 f.mq.matches=true;for(const fn of handlers)fn();assert.equal(f.last().s.values.x,0);assert.equal(f.last().m.reduced,true);
 p.select("a");assert.equal(p.snapshot().values.x,0);p.play();assert.equal(f.frames.size,0);
 f.mq.matches=false;for(const fn of handlers)fn();assert.equal(f.last().s.values.x,1);assert.equal(f.frames.size,0);p.dispose();assert.equal(handlers.size,0);
});
test("browser Timeline without preference event APIs refreshes on manual actions",()=>{
 const f=fixture();f.mq.addEventListener=undefined;f.mq.removeEventListener=undefined;
 const p=f.mount();p.seek(1);assert.equal(f.last().s.values.x,1.5);
 f.mq.matches=true;p.select("b");assert.equal(f.last().s.values.x,0);assert.equal(f.last().m.reduced,true);
 f.mq.matches=false;p.seek(0);assert.equal(f.last().s.values.x,1);assert.equal(f.last().m.reduced,false);
 assert.equal(f.frames.size,0);p.dispose();
});
