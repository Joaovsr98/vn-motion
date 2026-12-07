// Fixed-time raster output of the same Timeline. Studio-only, no codec or clock.
import {sampleTimeline} from "../lib/timeline.js";
import {createAtmosphere} from "../lib/atmosphere.js";
import {timelineWeatherOptions} from "./timeline-atmosphere.js";
export const EXPORT_MAX_BYTES=32*1024*1024;
export function exportPlan({kind,orientation,seconds,duration}){
 if(!["png","sequence"].includes(kind)||!["horizontal","vertical"].includes(orientation)||!Number.isFinite(seconds)||!Number.isFinite(duration)||duration<2||duration>600)throw Error("Configuração de exportação inválida.");
 const sequence=kind==="sequence",fps=sequence?24:0,count=sequence?48:1;
 const start=Math.max(0,Math.min(sequence?duration-2:duration,seconds));
 const size=sequence?[640,360]:[1280,720];
 const [width,height]=orientation==="vertical"?[size[1],size[0]]:size;
 return Object.freeze({kind,orientation,width,height,fps,count,start,times:Object.freeze(Array.from({length:count},(_,i)=>start+(sequence?i/fps:0)))});
}
export function coverRect(sw,sh,w,h){
 if(![sw,sh,w,h].every(n=>Number.isFinite(n)&&n>0))throw Error("Dimensões de mídia inválidas.");
 const scale=Math.max(w/sw,h/sh),width=sw*scale,height=sh*scale;
 return {x:(w-width)/2,y:(h-height)/2,width,height};
}
export function ensureActive(signal){if(signal.aborted)throw Error("Exportação cancelada.");}
export function clearCanvas(canvas){canvas.remove();canvas.width=0;canvas.height=0;}
// Capture the media currently attached to the reviewed studio, synchronously.
// Copy photo canvases so removal or replacement during export cannot change the job.
export function captureTimelineSources(layers,doc){
 const sources=[];
 try{
  for(const layer of layers){
   const photo=layer.querySelector("canvas.vn-tl-local-photo");
   if(photo){
    const copy=doc.createElement("canvas");
    sources.push({kind:"photo",node:copy});
    copy.width=photo.width;copy.height=photo.height;
    const ctx=copy.getContext("2d",{alpha:false});
    if(!ctx||!copy.width||!copy.height)throw Error("Fotografia indisponível para exportação.");
    ctx.drawImage(photo,0,0);
   }else{
    const svg=layer.querySelector("svg");
    if(!svg)throw Error("Ilustração indisponível.");
    // Only the studio's built-in SVGs, never user-supplied SVG files.
    const clone=svg.cloneNode(true),box=svg.viewBox.baseVal;
    if(!(box.width>0&&box.height>0))throw Error("Ilustração inválida.");
    clone.setAttribute("width",String(box.width));clone.setAttribute("height",String(box.height));
    const markup=new doc.defaultView.XMLSerializer().serializeToString(clone);
    sources.push({kind:"illustration",markup,width:box.width,height:box.height});
   }
  }
  return sources;
 }catch(error){releaseTimelineSources(sources);throw error;}
}
export function releaseTimelineSources(sources){
 for(const source of sources){if(source.kind==="photo")clearCanvas(source.node);}
}
async function decodeIllustration(source,doc,signal){
 ensureActive(signal);
 const win=doc.defaultView,img=doc.createElement("img"),url=win.URL.createObjectURL(new Blob([source.markup],{type:"image/svg+xml"}));
 let released=false;
 function dispose(){if(released)return;released=true;img.removeAttribute("src");win.URL.revokeObjectURL(url);}
 try{
  await new Promise((resolve,reject)=>{
   let finished=false,timer;
   function end(error){if(finished)return;finished=true;win.clearTimeout(timer);img.removeEventListener("load",loaded);img.removeEventListener("error",failed);signal.removeEventListener("abort",aborted);error?reject(error):resolve();}
   function loaded(){end();}
   function failed(){end(Error("Não foi possível renderizar a ilustração."));}
   function aborted(){end(Error("Exportação cancelada."));}
   img.addEventListener("load",loaded);img.addEventListener("error",failed);signal.addEventListener("abort",aborted,{once:true});
   timer=win.setTimeout(()=>end(Error("Tempo limite de leitura da ilustração.")),10000);
   if(signal.aborted){aborted();return;}img.src=url;
  });
  ensureActive(signal);
  return {node:img,width:source.width,height:source.height,dispose};
 }catch(error){dispose();throw error;}
}
export async function createFrameRenderer({doc,plan,sources,scenes,timeline,preset,signal}){
 const media=[],canvas=doc.createElement("canvas");let weatherCanvas=null,weather=null,dead=false;
 function dispose(){
  if(dead)return;dead=true;
  try{weather?.dispose();}finally{if(weatherCanvas)clearCanvas(weatherCanvas);clearCanvas(canvas);for(const item of media)item.dispose?.();}
 }
 try{
  if(sources.length!==scenes.length)throw Error("Composição incompleta.");
  canvas.width=plan.width;canvas.height=plan.height;
  const ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx)throw Error("Canvas indisponível.");
  for(const source of sources){
   ensureActive(signal);
   if(source.kind==="photo")media.push({node:source.node,width:source.node.width,height:source.node.height});
   else media.push(await decodeIllustration(source,doc,signal));
  }
  ensureActive(signal);
  const w=plan.width,h=plan.height,stage=Math.round(h*(plan.orientation==="vertical"?.76:.78));
  if(preset!=="none"){
   const initial=timelineWeatherOptions(preset,sampleTimeline(timeline,plan.start).values);
   if(!initial)throw Error("Atmosfera inválida.");
   weatherCanvas=doc.createElement("canvas");
   weatherCanvas.className="vn-tl-export-weather";weatherCanvas.setAttribute("aria-hidden","true");
   weatherCanvas.style.width=w+"px";weatherCanvas.style.height=stage+"px";doc.body.append(weatherCanvas);
   weather=createAtmosphere(weatherCanvas,initial);
  }
  function frame(seconds){
   ensureActive(signal);if(dead)throw Error("Renderizador encerrado.");
   const s=sampleTimeline(timeline,seconds);
   ctx.globalAlpha=1;ctx.fillStyle="#101c2a";ctx.fillRect(0,0,w,h);
   ctx.save();ctx.beginPath();ctx.rect(0,0,w,stage);ctx.clip();
   try{
    for(let i=0;i<scenes.length;i++){
     const opacity=s.values[scenes[i].id];if(!(opacity>0))continue;
     const item=media[i],rect=coverRect(item.width,item.height,w,stage);
     ctx.save();try{
      ctx.globalAlpha=opacity;ctx.translate(w/2+s.values.pan*w/100,stage/2);ctx.scale(s.values.zoom,s.values.zoom);ctx.translate(-w/2,-stage/2);
      ctx.drawImage(item.node,rect.x,rect.y,rect.width,rect.height);
     }finally{ctx.restore();}
    }
    // Raster approximation of the existing CSS light overlay at the output aspect.
    ctx.save();try{
     ctx.globalAlpha=s.values.light;ctx.scale(w,stage);
     const glow=ctx.createRadialGradient(.76,.22,0,.76,.22,.65);
     glow.addColorStop(0,"rgba(255,241,199,.67)");glow.addColorStop(1,"rgba(255,241,199,0)");
     ctx.fillStyle=glow;ctx.fillRect(0,0,1,1);
    }finally{ctx.restore();}
    if(weather){
     weather.configure(timelineWeatherOptions(preset,s.values));
     if(!weather.draw(s.time))throw Error("Atmosfera indisponível; exportação interrompida.");
     // Copy synchronously before yielding, while the WebGL buffer is valid.
     ctx.drawImage(weatherCanvas,0,0,w,stage);
    }
   }finally{ctx.restore();}
   const caption=scenes[s.chapterIndex],pad=Math.round(w*.055),unit=Math.min(w,h);
   ctx.fillStyle="#121b2a";ctx.fillRect(0,stage,w,h-stage);
   ctx.fillStyle="#e3cc9d";ctx.font="600 "+Math.round(unit*.024)+"px system-ui, sans-serif";
   ctx.textBaseline="top";ctx.fillText(String(s.chapterIndex+1).padStart(2,"0")+" / "+String(scenes.length).padStart(2,"0"),pad,stage+Math.round((h-stage)*.13));
   ctx.fillStyle="#f6f4ef";ctx.font="700 "+Math.round(unit*.058)+"px system-ui, sans-serif";
   ctx.fillText(caption.title,pad,stage+Math.round((h-stage)*.32),w-2*pad);
   ctx.fillStyle="#ccd6e4";ctx.font="400 "+Math.round(unit*.029)+"px system-ui, sans-serif";
   ctx.fillText(caption.description,pad,stage+Math.round((h-stage)*.72),w-2*pad);
   return canvas;
  }
  return Object.freeze({frame,dispose});
 }catch(error){dispose();throw error;}
}
export function encodePNG(canvas,signal){
 ensureActive(signal);
 return new Promise((resolve,reject)=>{
  let done=false;
  function end(error,blob){if(done)return;done=true;signal.removeEventListener("abort",aborted);error?reject(error):resolve(blob);}
  function aborted(){end(Error("Exportação cancelada."));}
  signal.addEventListener("abort",aborted,{once:true});
  if(signal.aborted){aborted();return;}
  try{canvas.toBlob(blob=>{if(!blob||blob.type!=="image/png"||!blob.size)end(Error("Não foi possível codificar o PNG."));else end(null,blob);},"image/png");}
  catch(error){end(error);}
 });
}
