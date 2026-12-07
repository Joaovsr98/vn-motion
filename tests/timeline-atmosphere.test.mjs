import test from "node:test";
import assert from "node:assert/strict";
import {timelineWeatherOptions,createTimelineAtmosphere} from "../src/timeline-atmosphere.js";
function fixture({throws=false,falseDraw=false}={}){
 const events=new Map(),notes=[],calls=[],cores=[];let resize,disconnected=0;
 const canvas={dataset:{},clientWidth:390,clientHeight:220,ownerDocument:{defaultView:{devicePixelRatio:2,ResizeObserver:class{constructor(fn){resize=fn;}observe(){}disconnect(){disconnected++;}}}},addEventListener(k,v){events.set(k,v);},removeEventListener(k,v){if(events.get(k)===v)events.delete(k);}};
 const create=(node,options)=>{assert.equal(node,canvas);if(throws)throw Error("WebGL");const core={config:{frameMs:32},disposed:0,configure(o){calls.push(["configure",o]);},draw(t){calls.push(["draw",t]);return !falseDraw;},dispose(){this.disposed++;}};cores.push(core);calls.push(["create",options]);return core;};
 const bridge=createTimelineAtmosphere({canvas,create,onStatus:text=>notes.push(text)});
 const render=(time=0,{playing=false,reduced=false,canPlay=true,weather=.5,wind=.2}={})=>bridge.render({time,values:{weather,wind}},{playing,reduced,canPlay});
 return {canvas,bridge,render,calls,cores,notes,events,resize:()=>resize(),disconnected:()=>disconnected,draws:()=>calls.filter(c=>c[0]==="draw").map(c=>c[1])};
}
test("Timeline Atmosphere derives bounded absolute options from existing presets",()=>{
 assert.equal(timelineWeatherOptions("none",{weather:1}),null);
 const snow=timelineWeatherOptions("snow",{weather:.5,wind:9});assert.equal(snow.snow,.5);assert.equal(snow.fog,.35);assert.equal(snow.dust,0);assert.equal(snow.wind,1);assert.equal(snow.intensity,1);
 const dust=timelineWeatherOptions("dust",{weather:9,wind:-9});assert.equal(dust.snow,0);assert.equal(dust.dust,1);assert.equal(dust.wind,-1);
 assert.equal(timelineWeatherOptions("snow",{weather:NaN}).snow,0);
});
test("Timeline Atmosphere allocates nothing until explicit preset and eligible sample",()=>{
 const f=fixture();f.render();assert.equal(f.cores.length,0);f.render(1,{canPlay:false});f.bridge.setPreset("snow");assert.equal(f.cores.length,0);f.render(2);assert.deepEqual(f.draws(),[2]);assert.equal(f.canvas.dataset.ready,"true");f.bridge.dispose();assert.equal(f.cores[0].disposed,1);
});
test("Timeline Atmosphere uses exact paused seeks and buckets playing samples without a second clock",()=>{
 const f=fixture();f.bridge.setPreset("dust");f.render(5);f.render(5);assert.deepEqual(f.draws(),[5]);f.render(1);assert.deepEqual(f.draws(),[5,1]);
 f.render(1,{playing:true});f.render(1.001,{playing:true});f.render(1.04,{playing:true});assert.deepEqual(f.draws(),[5,1,1,1.04]);f.render(.25);assert.equal(f.draws().at(-1),.25);f.bridge.dispose();
});
test("Timeline Atmosphere hides offscreen/global pause and restores current sample, never advances autonomously",()=>{
 const f=fixture();f.bridge.setPreset("snow");f.render(3);f.render(3,{canPlay:false});f.resize();assert.equal(f.canvas.dataset.ready,"false");assert.deepEqual(f.draws(),[3]);f.render(3);assert.deepEqual(f.draws(),[3,3]);f.bridge.dispose();
});
test("Timeline Atmosphere releases renderer on reduced motion or explicit off",()=>{
 const f=fixture();f.bridge.setPreset("snow");f.render();f.render(2,{reduced:true,canPlay:false});assert.equal(f.cores[0].disposed,1);assert.equal(f.canvas.dataset.ready,"false");f.render(2,{reduced:true,canPlay:false});assert.equal(f.cores.length,1);f.render(2);assert.equal(f.cores.length,2);f.bridge.setPreset("none");assert.equal(f.cores[1].disposed,1);f.bridge.dispose();
});
test("Timeline Atmosphere updates presets with explicit values and redraws resized sample",()=>{
 const f=fixture();f.render(2);f.bridge.setPreset("snow");f.bridge.setPreset("dust");assert.equal(f.cores.length,1);const configs=f.calls.filter(x=>x[0]==="configure");assert.equal(configs.at(-1)[1].snow,0);assert.equal(configs.at(-1)[1].dust,.5);assert.equal(configs.at(-1)[1].intensity,1);f.canvas.clientWidth=600;f.resize();assert.equal(f.draws().length,3);assert.equal(f.notes.filter(x=>x==="Atmosfera sincronizada à sequência.").length,1);f.bridge.dispose();
});
test("Timeline Atmosphere falls back on WebGL failure, draw refusal and context loss",()=>{
 for(const options of [{throws:true},{falseDraw:true},{}]){
  const f=fixture(options);f.bridge.setPreset("snow");f.render(1);
  if(!options.throws&&!options.falseDraw){let prevented=false;f.events.get("webglcontextlost")({preventDefault(){prevented=true;}});assert.equal(prevented,true);}
  assert.equal(f.canvas.dataset.ready,"false");assert.match(f.notes.at(-1),/indisponível/);const n=f.draws().length;f.render(2);f.bridge.setPreset("dust");assert.equal(f.draws().length,n);f.bridge.dispose();if(f.cores.length)assert.equal(f.cores[0].disposed,1);
 }
});
test("Timeline Atmosphere zero intensity hides overlay and repeated disposal is inert",()=>{
 const f=fixture();f.bridge.setPreset("snow");f.render(1,{weather:0});assert.equal(f.cores.length,0);f.render(2);f.render(3,{weather:0});assert.equal(f.canvas.dataset.ready,"false");assert.equal(f.draws().length,1);f.bridge.dispose();f.bridge.dispose();f.render(4);f.bridge.setPreset("dust");f.resize();assert.equal(f.cores[0].disposed,1);assert.equal(f.disconnected(),1);assert.equal(f.events.size,0);assert.equal(f.draws().length,1);
});
