import {createTimeline} from "../lib/timeline.js";
import {mountTimeline} from "../lib/timeline-browser.js";
import "./timeline-studio.css";
import {mountTimelinePhotos} from "./timeline-photo.js";
import {mountTimelineAtmosphere} from "./timeline-atmosphere.js";
import {mountTimelineExport} from "./timeline-export.js";
const scenes=[
 {id:"refugio",title:"Seu refúgio",description:"O silêncio de um espaço só seu."},
 {id:"tempo",title:"Seu tempo",description:"A liberdade de desacelerar."},
 {id:"energia",title:"Sua energia",description:"O movimento encontra equilíbrio."},
 {id:"momentos",title:"Seus melhores momentos",description:"Espaços para compartilhar histórias."},
 {id:"lar",title:"Seu próximo lar",description:"O início de uma nova perspectiva."}
];
const duration=30,chapterDuration=6;
const keyframes=(i)=>{
 const start=i*chapterDuration,end=start+chapterDuration,keys=[];
 if(i>0)keys.push({at:0,value:0},{at:start-1,value:0},{at:start,value:1,ease:"smooth"});
 else keys.push({at:0,value:1});
 if(i<scenes.length-1)keys.push({at:end-.001,value:1},{at:end,value:0,ease:"step"});
 return keys;
};
export function visualTimeline(){
 return createTimeline({duration,chapters:scenes.map((s,i)=>({id:s.id,start:i*chapterDuration})),tracks:[
  ...scenes.map((s,i)=>({id:s.id,reduced:0,keyframes:keyframes(i)})),
  {id:"zoom",reduced:1,keyframes:[{at:0,value:1},{at:10,value:1.09,ease:"smooth"},{at:20,value:1.02,ease:"smooth"},{at:30,value:1.12,ease:"smooth"}]},
  {id:"pan",reduced:0,keyframes:[{at:0,value:0},{at:15,value:2,ease:"smooth"},{at:30,value:-2,ease:"smooth"}]},
  {id:"light",reduced:0,keyframes:[{at:0,value:.1},{at:6,value:.34,ease:"smooth"},{at:12,value:.16,ease:"smooth"},{at:18,value:.3,ease:"smooth"},{at:24,value:.16,ease:"smooth"},{at:30,value:.32,ease:"smooth"}]},
  {id:"weather",reduced:0,keyframes:[{at:0,value:.25},{at:6,value:.65,ease:"smooth"},{at:12,value:.35,ease:"smooth"},{at:18,value:.75,ease:"smooth"},{at:24,value:.4,ease:"smooth"},{at:30,value:.2,ease:"smooth"}]},
  {id:"wind",reduced:0,keyframes:[{at:0,value:.12},{at:15,value:.35,ease:"smooth"},{at:30,value:-.1,ease:"smooth"}]}
 ]});
}
const studios=new WeakMap();
export function mountTimelineStudio(root){
 if(!root)return null;
 studios.get(root)?.dispose();
 const $=s=>root.querySelector(s),layers=[...root.querySelectorAll("[data-tl-shot]")],nav=[...root.querySelectorAll("[data-tl-select]")],controls=$(".vn-tl-controls"),play=$("[data-tl-play]"),range=$("[data-tl-range]"),time=$("[data-tl-time]"),title=$("[data-tl-title]"),description=$("[data-tl-description]"),number=$("[data-tl-number]"),status=$("[data-tl-status]"),light=$("[data-tl-light]");
 let chapter=-1,driver,photos,atmosphere,exporter,disposed=false;
 const listeners=[];
 function listen(el,type,fn){el.addEventListener(type,fn);listeners.push(()=>el.removeEventListener(type,fn));}
 function cleanup(){
  if(disposed)return;disposed=true;
  for(const remove of listeners.splice(0))remove();exporter?.dispose();photos?.dispose();atmosphere?.dispose();driver?.dispose();
  if(controls)controls.hidden=true;root.classList.remove("vn-tl-active");
  for(const layer of layers){layer.style.removeProperty("opacity");layer.style.removeProperty("transform");}
  light?.style.removeProperty("opacity");
  // Restore the first static illustration and its matching copy.
  if(title)title.textContent=scenes[0].title;if(description)description.textContent=scenes[0].description;
  if(number)number.textContent="01 / 05";if(range)range.value="0";if(time)time.textContent="0,0 / 30 s";
  if(status)status.textContent="Pausado";if(play){play.textContent="Reproduzir";play.disabled=false;play.setAttribute("aria-pressed","false");}
  nav.forEach((b,i)=>{if(i===0)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");});
  if(studios.get(root)?.dispose===cleanup)studios.delete(root);
 }
 try{
  if(layers.length!==scenes.length||nav.length!==scenes.length||![controls,play,range,time,title,description,number,status,light].every(Boolean))throw Error("Incomplete Timeline markup");
  atmosphere=mountTimelineAtmosphere(root);
  const timeline=visualTimeline();
  driver=mountTimeline(root,{timeline,render(s,meta){
   layers.forEach((layer,i)=>{
    const opacity=meta.reduced?Number(i===s.chapterIndex):s.values[scenes[i].id];
    layer.style.opacity=String(opacity);
    layer.style.transform="translateX("+s.values.pan+"%) scale("+s.values.zoom+")";
   });
   light.style.opacity=String(s.values.light);
   atmosphere?.render(s,meta);
   if(chapter!==s.chapterIndex){chapter=s.chapterIndex;const scene=scenes[chapter];title.textContent=scene.title;description.textContent=scene.description;number.textContent=String(chapter+1).padStart(2,"0")+" / 05";nav.forEach((b,i)=>{if(i===chapter)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");});}
   const rounded=Math.round(s.time*10)/10;
   if(Number(range.value)!==rounded)range.value=String(rounded);
   const clockText=rounded.toFixed(1).replace(".",",")+" / 30 s";
   if(time.textContent!==clockText)time.textContent=clockText;
   const text=meta.reduced?"Movimento reduzido · navegação manual":!meta.available?"Modo manual · relógio indisponível":meta.playing?"Em reprodução":s.ended?"Sequência concluída":"Pausado";
   if(status.textContent!==text)status.textContent=text;
   play.disabled=!meta.canPlay;play.textContent=meta.playing?"Pausar":s.ended?"Reproduzir novamente":"Reproduzir";play.setAttribute("aria-pressed",String(meta.playing));
  }});
  listen(play,"click",()=>{if(play.getAttribute("aria-pressed")==="true")driver.pause();else{if(driver.snapshot().ended)driver.seek(0);driver.play();}});
  listen(range,"input",()=>driver.seek(Number(range.value)));
  nav.forEach(button=>listen(button,"click",()=>driver.select(button.dataset.tlSelect)));
  exporter=mountTimelineExport(root,{scenes,layers,timeline,driver});
  photos=mountTimelinePhotos(root,{scenes,layers,driver,onPendingChange:value=>exporter?.setPhotoPending(value)});
  root.classList.add("vn-tl-active");controls.hidden=false;
  const api=Object.freeze({setGlobalPaused:value=>driver.setGlobalPaused(value),dispose:cleanup});studios.set(root,api);return api;
 }catch{cleanup();return null;}
}
