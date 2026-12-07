import test from 'node:test';
import assert from 'node:assert/strict';
import {mountMarquee} from '../lib/marquee.js';
import {mountWordRotator} from '../lib/word-rotator.js';

// Deterministic browser API doubles: no real rendering, accessibility tree or GPU.
class El extends EventTarget {
  constructor(tag='span'){super();this.tag=tag;this.childNodes=[];this.parentNode=null;this.attrs=new Map();this.style={};this.value='';this.calls=[];}
  get children(){return this.childNodes;}
  get offsetLeft(){return this.parentNode?this.parentNode.children.indexOf(this)*100:0;}
  get textContent(){return this.value;}
  set textContent(v){this.value=v;this.replaceChildren();}
  getAttribute(k){if(k==='style')return Object.keys(this.style).length?JSON.stringify(this.style):null;return this.attrs.get(k)??null;}
  setAttribute(k,v){if(k==='style')this.style=JSON.parse(v);else this.attrs.set(k,String(v));}
  removeAttribute(k){if(k==='style')this.style={};else this.attrs.delete(k);}
  append(...xs){for(const x of xs){x.remove();x.parentNode=this;this.childNodes.push(x);}}
  replaceChildren(...xs){for(const x of [...this.childNodes])x.remove();this.value='';this.append(...xs);}
  remove(){if(this.parentNode){this.parentNode.childNodes=this.parentNode.childNodes.filter(x=>x!==this);this.parentNode=null;}}
  contains(x){return x===this||this.childNodes.some(c=>c.contains(x));}
  querySelectorAll(){return this.childNodes.flatMap(c=>[c,...c.querySelectorAll()]);}
  matches(s){return s.split(',').includes(this.tag)||(s.includes('[tabindex]')&&this.attrs.has('tabindex'));}
  cloneNode(deep){const x=new El(this.tag);x.attrs=new Map(this.attrs);x.style={...this.style};x.value=this.value;if(deep)x.append(...this.childNodes.map(c=>c.cloneNode(true)));return x;}
  animate(){const a={canceled:false,cancel(){this.canceled=true;}};this.calls.push(a);return a;}
}
function env(t,reduced=false){
  const mq=Object.assign(new EventTarget(),{matches:reduced});
  const doc=Object.assign(new EventTarget(),{hidden:false,activeElement:null,createElement:tag=>new El(tag)});
  const ios=[],ros=[],frames=new Map(),timers=new Map();let id=0;
  class IO{constructor(cb){this.cb=cb;ios.push(this);}observe(el){this.el=el;}disconnect(){this.disconnected=true;}emit(v){this.cb([{isIntersecting:v}]);}}
  class RO{constructor(cb){this.cb=cb;ros.push(this);}observe(el){this.el=el;}disconnect(){this.disconnected=true;}}
  const globals={document:doc,matchMedia:()=>mq,IntersectionObserver:IO,ResizeObserver:RO,requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:k=>frames.delete(k),setInterval:fn=>{timers.set(++id,fn);return id;},clearInterval:k=>timers.delete(k)};
  const original=Object.fromEntries(Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  for(const [k,v] of Object.entries(globals))Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
  t.after(()=>{for(const [k,d] of Object.entries(original))d?Object.defineProperty(globalThis,k,d):delete globalThis[k];});
  return {mq,doc,ios,ros,frames,timers,preference(v){mq.matches=v;mq.dispatchEvent(new Event('change'));},visibility(v){doc.hidden=v;doc.dispatchEvent(new Event('visibilitychange'));}};
}
function fire(el,name,relatedTarget){const e=new Event(name);Object.defineProperty(e,'relatedTarget',{value:relatedTarget});el.dispatchEvent(e);}
function track(){const el=new El('div');const a=new El('a');a.setAttribute('id','logo');const b=new El('button');b.setAttribute('id','action');a.append(b);el.append(a,new El('img'));el.style.width='90px';return el;}
test('marquee explicit pause survives pointer and focus transitions',t=>{
 const e=env(t),el=track(),api=mountMarquee(el);e.ios[0].emit(true);assert.equal(e.frames.size,1);
 api.setPaused(true);fire(el,'pointerenter');fire(el,'pointerleave');assert.equal(e.frames.size,0);
 fire(el,'focusin');api.setPaused(false);assert.equal(e.frames.size,0);
 fire(el,'focusout',el.children[0]);assert.equal(e.frames.size,0);
 fire(el,'focusout',null);assert.equal(e.frames.size,1);
 e.visibility(true);assert.equal(e.frames.size,0);e.visibility(false);assert.equal(e.frames.size,1);
 api.dispose();assert.equal(e.frames.size,0);
});
test('marquee reduced motion removes clones and restores original styles',t=>{
 const e=env(t),el=track(),before=el.getAttribute('style'),api=mountMarquee(el);e.ios[0].emit(true);
 const clone=el.children[2];assert.equal(clone.getAttribute('inert'),'');assert.equal(clone.getAttribute('aria-hidden'),'true');assert.equal(clone.getAttribute('id'),null);assert.equal(clone.getAttribute('tabindex'),'-1');assert.equal(clone.children[0].getAttribute('disabled'),'');assert.equal(clone.children[0].getAttribute('id'),null);
 e.preference(true);assert.equal(el.children.length,2);assert.equal(el.getAttribute('style'),before);assert.equal(e.frames.size,0);
 e.preference(false);assert.equal(el.children.length,4);api.dispose();api.dispose();api.setPaused(false);
 assert.equal(el.children.length,2);assert.equal(el.getAttribute('style'),before);assert.equal(e.frames.size,0);assert.ok(e.ios[0].disconnected&&e.ros[0].disconnected);
});
test('marquee remount does not duplicate clones or leave old observers',t=>{
 const e=env(t),el=track(),a=mountMarquee(el),b=mountMarquee(el);
 assert.equal(el.children.length,4);assert.ok(e.ios[0].disconnected);a.dispose();assert.equal(el.children.length,4);b.dispose();assert.equal(el.children.length,2);
});
test('rotator reduced motion manual show remains static and disposal restores nodes/attributes',t=>{
 const e=env(t,true),el=new El(),original=new El('strong');original.textContent='fallback';el.append(original);el.setAttribute('aria-label','original');el.style.display='block';const style=el.getAttribute('style');
 const api=mountWordRotator(el,{words:['a','b']});e.ios[0].emit(true);const spans=[...el.children];api.show(1);
 assert.equal(spans[0].style.opacity,'1');assert.equal(spans[1].style.opacity,'0');assert.equal(spans.flatMap(s=>s.calls).length,0);assert.equal(e.timers.size,0);
 api.dispose();api.dispose();api.show(1);assert.deepEqual(el.children,[original]);assert.equal(el.getAttribute('aria-label'),'original');assert.equal(el.getAttribute('style'),style);assert.equal(e.timers.size,0);
});
test('rotator cancels previous animations and settles on visibility/preference change',t=>{
 const e=env(t),el=new El(),api=mountWordRotator(el,{words:['a','b','c']});e.ios[0].emit(true);assert.equal(e.timers.size,1);
 api.show(1);const first=el.children.flatMap(s=>s.calls);assert.equal(first.length,2);api.show(2);assert.ok(first.every(a=>a.canceled));
 api.show(NaN);api.show(1.5);const all=el.children.flatMap(s=>s.calls);assert.equal(all.length,4);
 e.visibility(true);assert.ok(all.every(a=>a.canceled));assert.equal(e.timers.size,0);assert.equal(el.children[2].style.opacity,'1');
 e.preference(true);assert.equal(el.children[0].style.opacity,'1');assert.equal(el.children[2].style.opacity,'0');api.dispose();
});
test('rotator empty options and unavailable observers keep static fallback',t=>{
 const e=env(t),el=new El(),original=new El();el.append(original);const a=mountWordRotator(el,{words:[]});a.show(0);a.dispose();assert.deepEqual(el.children,[original]);
 globalThis.IntersectionObserver=undefined;const b=mountWordRotator(el,{words:['a','b']});b.dispose();assert.deepEqual(el.children,[original]);assert.equal(e.timers.size,0);
});
