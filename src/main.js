import "./style.css";
import {mountTimelineStudio} from "./timeline-studio.js";
const timelineStudio=mountTimelineStudio(document.querySelector("#vn-tl-root"));
import {mountCinematicStudio} from "./cinematic-studio.js";
const cinematicStudio=mountCinematicStudio(document.querySelector("#cin-root"));
fetch("/catalog.json").then(r=>{if(!r.ok)throw Error("catalog");return r.json()}).then(c=>{const root=document.querySelector("#agent-list");for(const e of c.effects){const row=document.createElement("article"),title=document.createElement("strong"),meta=document.createElement("small"),a=document.createElement("a");title.textContent=e.name;meta.textContent=e.id+" · "+e.technology;a.href=e.source[0].url;a.textContent="Código";a.target="_blank";a.rel="noopener";row.append(title,meta,a);root.append(row)}}).catch(()=>{});
import {mountUIStudio} from "./ui-studio.js";
const uiStudio=mountUIStudio(document.querySelector("#ui-root"));
import {AmbientAudio} from "./audio.js";
import {frameInterval} from "../lib/three/performance.mjs";
import {gsap} from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import {MotionEngine} from "../lib/three/engine.js";
import {defaults,normalize,chapterAt,clamp,acceptsPhoto,MEDIA_DEFAULTS,normalizeMedia} from "../lib/three/math.mjs";
gsap.registerPlugin(ScrollTrigger);
const $=s=>document.querySelector(s),reduced=matchMedia("(prefers-reduced-motion: reduce)");
const presets=["orbit","particles","terrain","shader","model"],titles=["Tudo em<br>movimento.","A matéria<br>se transforma.","O espaço<br>ganha forma.","A luz<br>ganha vida.","Forma<br>em evolução."],labels=["01 / ORBITAL","02 / PARTICLES","03 / TERRAIN","04 / AURORA","05 / PRISM"],descriptions=["Deslize para atravessar o primeiro universo.","Milhares de partículas, uma única composição.","O terreno responde à câmera e ao tempo.","Ondas calculadas em tempo real na GPU.","Modelo tridimensional original em GLTF."],colors=["#ad9bff","#70e6ff","#e9ac74","#8be7ba","#a3c4ff"];
let playing=!reduced.matches,hero,preview,config={...defaults},media={...MEDIA_DEFAULTS},current=-1,last=0,raf=0,lenis=null,metricsAt=0;const audio=new AmbientAudio();
function fallback(canvas,element){canvas.style.visibility="hidden";element.hidden=false}
function init(canvas){try{return new MotionEngine(canvas)}catch{return null}}
hero=init($("#scene"));preview=init($("#preview"));
if(!hero)fallback($("#scene"),$("#fallback"));if(!preview)$("#previewStatus").textContent="WebGL indisponível · controles e exportação ativos";
for(const [c,e] of [[$("#scene"),hero],[$("#preview"),preview]]){c.addEventListener("motion-unavailable",()=>{c.style.visibility="hidden";if(c.id==="scene")$("#fallback").hidden=false;else $("#previewStatus").textContent="Contexto gráfico interrompido"});c.addEventListener("motion-available",()=>{c.style.visibility="visible";if(c.id==="scene")$("#fallback").hidden=true;else $("#previewStatus").textContent="PRÉVIA / INTERATIVA";e?.render(0);wake()})}
function createScroll(){if(lenis){lenis.destroy();lenis=null}if(playing&&!reduced.matches&&innerWidth>=700&&!matchMedia("(pointer: coarse)").matches){lenis=new Lenis({autoRaf:false,smoothWheel:true,syncTouch:false});lenis.on("scroll",ScrollTrigger.update)}}
const observer=new IntersectionObserver(entries=>{for(const e of entries){const engine=e.target.id==="scene"?hero:preview;if(engine){engine.visible=e.isIntersecting;if(engine.visible)engine.invalidate();else engine.video?.pause()}}wake()});observer.observe($("#scene"));observer.observe($("#preview"));
function update(p){p=clamp(p);const ch=chapterAt(p,presets.length);if(ch!==current){current=ch;if(hero)hero.configure({preset:presets[ch],accent:colors[ch]});$("#index").textContent=labels[ch];$("#headline").innerHTML=titles[ch];$("#description").textContent=descriptions[ch];if(playing)gsap.fromTo("#chapter",{opacity:.25,y:18},{opacity:1,y:0,duration:.55,overwrite:true})}if(hero)hero.progress=p;$("#progress").style.width=p*100+"%";$("#percent").textContent=String(Math.round(p*100)).padStart(2,"0")+"%";wake()}
const trigger=ScrollTrigger.create({trigger:"#experience",start:"top top",end:"bottom bottom",onUpdate:s=>update(s.progress)});
function tick(now){raf=0;if(document.hidden)return;if(playing)lenis?.raf(now);const mobile=innerWidth<700;if(!playing||!last||now-last>=frameInterval(mobile)-1){const dt=last?(now-last)/1000:0;last=now;for(const engine of [hero,preview])if(engine){engine.paused=!playing;if(!engine.visible&&engine.video&&!engine.video.paused)engine.video.pause();engine.render(dt)}if(now-metricsAt>1000){metricsAt=now;const m=preview?.diagnostics();$("#metrics").textContent=m?`FPS ${m.fps||"—"} · DPR ${m.pixelRatio.toFixed(2)} · ${m.drawCalls} chamadas · ${m.triangles} triângulos`:"WebGL indisponível"}}if(playing&&(lenis||hero?.needsAnimation()||preview?.needsAnimation()))wake()}
function wake(){if(!raf&&!document.hidden)raf=requestAnimationFrame(tick)}
function syncPause(){timelineStudio?.setGlobalPaused(!playing);cinematicStudio.setPaused(!playing);hero?.invalidate();preview?.invalidate();uiStudio.setGlobalPaused(!playing);const b=$("#pause");b.textContent=playing?"Pausar":"Retomar";b.setAttribute("aria-pressed",String(!playing));if(!playing){gsap.killTweensOf("#chapter");gsap.set("#chapter",{opacity:1,y:0})}createScroll();last=0;wake()}
$("#pause").onclick=()=>{playing=!playing;syncPause()};reduced.addEventListener("change",e=>{playing=!e.matches;syncPause()});
function syncControls(){for(const k of Object.keys(defaults))$("#"+k).value=String(config[k]);$("#speedVal").value=config.speed.toFixed(2)+"×";$("#intensityVal").value=config.intensity.toFixed(2)+"×";preview?.configure({...config,media});$("#mediaControls").hidden=config.preset!=="photo";syncMedia();wake()}
for(const k of Object.keys(defaults))$("#"+k).addEventListener("input",()=>{config=normalize({...config,[k]:$("#"+k).value});syncControls();$("#status").textContent="Configuração atualizada."});
$("#reset").onclick=()=>{config={...defaults};media={...MEDIA_DEFAULTS};syncControls();$("#status").textContent="Configuração restaurada."};
$("#export").onclick=()=>{const blob=new Blob([JSON.stringify({version:"1.0.0",...config,media},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="vn-motion-preset.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$("#status").textContent="Exportação solicitada."};
window.addEventListener("motion-invalidate",()=>{hero?.invalidate();preview?.invalidate();wake()});
window.addEventListener("resize",()=>{createScroll();hero?.invalidate();preview?.invalidate();wake()},{passive:true});
function syncMedia(){for(const k of Object.keys(MEDIA_DEFAULTS))$("#media-"+k).value=String(media[k]);$("#media-zoom-val").value=media.zoom.toFixed(2)+"×";$("#media-x-val").value=Math.round(media.x*100)+"%";$("#media-y-val").value=Math.round(media.y*100)+"%"}
for(const k of Object.keys(MEDIA_DEFAULTS))$("#media-"+k).addEventListener("input",()=>{media=normalizeMedia({...media,[k]:$("#media-"+k).value});preview?.configureMedia(media);syncMedia();wake()});
$("#media-reset").onclick=()=>{media={...MEDIA_DEFAULTS};preview?.configureMedia(media);syncMedia();wake()};
// Decode with the browser's EXIF orientation; canvas texture handles WebGL Y.
async function decodePhoto(file){
 if(typeof createImageBitmap==="function"){try{const bitmap=await createImageBitmap(file,{imageOrientation:"from-image"});return {source:bitmap,release:()=>bitmap.close()}}catch{/* Safari fallback */}}
 const url=URL.createObjectURL(file),img=new Image();
 try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});return {source:img,release:()=>URL.revokeObjectURL(url)}}catch(error){URL.revokeObjectURL(url);throw error}
}
let photoRequest=0;$("#photoFile").addEventListener("change",async()=>{
 const id=++photoRequest;++videoRequest;const file=$("#photoFile").files?.[0];if(!file)return;
 if(!acceptsPhoto(file.type,file.size)){$("#status").textContent="Use JPEG, PNG ou WebP de até 15 MB.";return}
 if(!preview){$("#status").textContent="WebGL indisponível.";return}
 let decoded;
 try{decoded=await decodePhoto(file);if(id!==photoRequest)return;
 preview.setPhoto(decoded.source);config=normalize({...config,preset:"photo"});syncControls();$("#status").textContent="Foto aplicada localmente. Nenhum upload realizado."}
 catch{$("#status").textContent="Não foi possível abrir a imagem."}
 finally{decoded?.release()}
});
const sound=$("#sound");function stopSound(){audio.stop();sound.textContent="Som: off";sound.setAttribute("aria-pressed","false")}sound.onclick=async()=>{if(audio.enabled){stopSound();return}sound.disabled=true;try{await audio.start();sound.textContent="Som: on";sound.setAttribute("aria-pressed","true")}catch{$("#status").textContent="Áudio indisponível."}finally{sound.disabled=false}};
$("#exportZip").onclick=async()=>{const b=$("#exportZip");b.disabled=true;try{const {exportComponent}=await import("./exporter.js");await exportComponent({...config,media});$("#status").textContent="ZIP solicitado. Mídia local não incluída."}catch{$("#status").textContent="Falha ao exportar projeto."}finally{b.disabled=false}};
let videoRequest=0;$("#videoFile").addEventListener("change",async()=>{const id=++videoRequest;++photoRequest;const f=$("#videoFile").files?.[0];if(!f)return;if(!["video/mp4","video/webm"].includes(f.type)||f.size>40*1024*1024||!f.size||!preview){$("#status").textContent="Vídeo inválido ou WebGL indisponível.";return}const v=document.createElement("video");v.muted=true;v.loop=true;v.playsInline=true;v.preload="metadata";v.src=URL.createObjectURL(f);try{await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;v.onerror=reject;setTimeout(()=>reject(Error("timeout")),8000)});if(id!==videoRequest){URL.revokeObjectURL(v.src);return}preview.setVideo(v);config=normalize({...config,preset:"photo"});syncControls();$("#status").textContent="Vídeo local aplicado, sem upload."}catch{URL.revokeObjectURL(v.src);$("#status").textContent="Não foi possível abrir o vídeo."}});
document.addEventListener("visibilitychange",()=>{last=0;if(document.hidden){stopSound();preview?.video?.pause()}else wake()});
window.addEventListener("pagehide",e=>{if(!e.persisted){cancelAnimationFrame(raf);observer.disconnect();trigger.kill();lenis?.destroy();hero?.dispose();preview?.dispose();audio.dispose();uiStudio.dispose();cinematicStudio.dispose();timelineStudio?.dispose()}});
syncControls();syncPause();update(trigger.progress);
