// Timeline-only bridge to the existing WebGL atmosphere renderer.
// No RAF, timer, independent elapsed time, new shader or dependency.
import {createAtmosphere,atmosphereOptions,ATMOSPHERE_PRESETS,clamp} from "../lib/atmosphere.js";
export function timelineWeatherOptions(preset,values){
 if(!ATMOSPHERE_PRESETS.includes(preset))return null;
 const base=atmosphereOptions({preset}),level=clamp(values?.weather,0,1);
 return {preset,snow:base.snow*level,fog:base.fog*level,dust:base.dust*level,wind:clamp(values?.wind,-1,1),intensity:1};
}
// All samples originate in the same Timeline. Throttle repeated playing samples
// by the existing renderer's frame budget, never by a second animation clock.
export function createTimelineAtmosphere({canvas,create=createAtmosphere,onStatus=()=>{}}){
 let core=null,preset="none",last=null,lastKey=null,failed=false,dead=false,notice=null,observer=null;
 const view=canvas.ownerDocument?.defaultView;
 function note(text){if(text!==notice){notice=text;onStatus(text);}}
 function show(value){canvas.dataset.ready=String(value);}
 function release(){core?.dispose();core=null;lastKey=null;show(false);}
 function fail(){failed=true;release();note("Atmosfera indisponível. Composição original preservada.");}
 function lost(event){event.preventDefault();fail();}
 function paint(force=false){
  if(dead)return;
  if(preset==="none"){release();note("Atmosfera desativada.");return;}
  if(failed){show(false);note("Atmosfera indisponível. Composição original preservada.");return;}
  if(!last||last.meta.reduced){release();note(last?.meta.reduced?"Atmosfera desativada pelo movimento reduzido.":"Atmosfera selecionada.");return;}
  if(!last.meta.canPlay||!canvas.clientWidth||!canvas.clientHeight){show(false);lastKey=null;return;}
  const {sample,meta}=last,options=timelineWeatherOptions(preset,sample.values);
  if(!options)return;
  if(options.snow===0&&options.fog===0&&options.dust===0){show(false);lastKey=null;return;}
  try{
   if(!core)core=create(canvas,options);
   const frameMs=core.config.frameMs;
   const position=meta.playing?Math.floor(sample.time*1000/frameMs):sample.time;
   const key=[preset,meta.playing,position,canvas.clientWidth,canvas.clientHeight,view?.devicePixelRatio].join("|");
   if(!force&&key===lastKey)return;
   // Supply absolute values; avoid scaling previously normalized intensity.
   core.configure(options);
   if(!core.draw(sample.time)){fail();return;}
   lastKey=key;show(true);note("Atmosfera sincronizada à sequência.");
  }catch{fail();}
 }
 canvas.addEventListener("webglcontextlost",lost);
 show(false);note("Atmosfera desativada.");
 // No new animation scheduler: resize redraws the last explicit sample only.
 if(typeof view?.ResizeObserver==="function"){
  try{observer=new view.ResizeObserver(()=>paint());observer.observe(canvas);}
  catch{observer?.disconnect();observer=null;}
 }
 return Object.freeze({
  render(sample,meta){if(dead)return;last={sample,meta};paint();},
  setPreset(value){if(dead)return;if(value!=="none"&&!ATMOSPHERE_PRESETS.includes(value))return;
   if(preset===value)return;preset=value;lastKey=null;paint(true);},
  dispose(){if(dead)return;dead=true;observer?.disconnect();canvas.removeEventListener("webglcontextlost",lost);release();last=null;}
 });
}
export function mountTimelineAtmosphere(root){
 const canvas=root.querySelector("[data-tl-weather]"),select=root.querySelector("[data-tl-weather-preset]"),status=root.querySelector("[data-tl-weather-status]");
 if(!canvas||!select||!status)return null;
 const bridge=createTimelineAtmosphere({canvas,onStatus:text=>{if(status.textContent!==text)status.textContent=text;}});
 function change(){bridge.setPreset(select.value);}
 select.addEventListener("change",change);
 change();
 return {render:(sample,meta)=>bridge.render(sample,meta),dispose(){select.removeEventListener("change",change);bridge.dispose();select.value="none";status.textContent="Atmosfera desativada.";}};
}
