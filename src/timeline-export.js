// Local export orchestrator; uses the existing ZIP writer and Timeline sampler.
import {makeZip} from "./zip.mjs";
import {exportPlan,captureTimelineSources,releaseTimelineSources,createFrameRenderer,encodePNG,ensureActive,EXPORT_MAX_BYTES} from "./timeline-render.js";
export async function collectFrameArchive({plan,preset,sourceKinds,renderPNG,signal,maxBytes=EXPORT_MAX_BYTES}){
 const files=Object.create(null);let bytes=0;
 for(let i=0;i<plan.times.length;i++){
  ensureActive(signal);
  const png=await renderPNG(plan.times[i]);
  ensureActive(signal);
  if(png.type!=="image/png"||!png.size)throw Error("Quadro PNG inválido.");
  bytes+=png.size;
  if(bytes>maxBytes)throw Error("O trecho excedeu o limite de 32 MiB de quadros; tente outras fotos.");
  const buffer=await png.arrayBuffer();ensureActive(signal);
  files["frame-"+String(i+1).padStart(5,"0")+".png"]=new Uint8Array(buffer);
 }
 const manifest={schema:"vn-timeline-frames/0.1",width:plan.width,height:plan.height,fps:plan.fps,frameCount:plan.count,startSeconds:plan.start,frameTimes:plan.times,orientation:plan.orientation,weather:preset,sourceKinds,audio:false,container:"zip",codec:"png",pattern:"frame-%05d.png"};
 files["manifest.json"]=JSON.stringify(manifest,null,2)+"\n";
 files["README.txt"]="VN Timeline Export 0.1 — trecho experimental sem áudio. Extraia os arquivos e, se tiver FFmpeg instalado com libx264, execute no diretório:\nffmpeg -framerate 24 -i frame-%05d.png -c:v libx264 -pix_fmt yuv420p -movflags +faststart saida.mp4\nO codificador externo não está incluído.\n";
 ensureActive(signal);
 return new Blob([makeZip(files)],{type:"application/zip"});
}
export function mountTimelineExport(root,{scenes,layers,timeline,driver}){
 const $=s=>root.querySelector(s),orientation=$("[data-tl-export-orientation]"),kind=$("[data-tl-export-kind]"),start=$("[data-tl-export-start]"),cancel=$("[data-tl-export-cancel]"),status=$("[data-tl-export-status]"),link=$("[data-tl-export-link]"),weather=$("[data-tl-weather-preset]"),photoHint=$("[data-tl-export-photo-hint]");
 if(![orientation,kind,start,cancel,status,link,weather].every(Boolean))return null;
 const doc=root.ownerDocument,win=doc.defaultView;
 let dead=false,job=null,downloadURL=null,photoPending=false;
 function note(message){if(!dead&&status.textContent!==message)status.textContent=message;}
 function revoke(){if(downloadURL){win.URL.revokeObjectURL(downloadURL);downloadURL=null;}link.hidden=true;link.removeAttribute("href");link.removeAttribute("download");}
 function refresh(){
  start.setAttribute("aria-disabled",String(!!job||photoPending));
  cancel.setAttribute("aria-disabled",String(!job));
  if(photoHint){
   photoHint.hidden=!photoPending;
   if(photoPending)start.setAttribute("aria-describedby",photoHint.id);
   else start.removeAttribute("aria-describedby");
  }
 }
 function stop(){job?.abort();}
 function visibility(){if(doc.hidden)stop();}
 async function run(){
  if(dead||job||photoPending)return;
  const controller=new AbortController();job=controller;
  let sources=[],renderer;
  try{
   revoke();refresh();
   driver.pause();
   const plan=exportPlan({kind:kind.value,orientation:orientation.value,seconds:driver.snapshot().time,duration:timeline.duration}),preset=weather.value;
   sources=captureTimelineSources(layers,doc);
   note(plan.kind==="png"?"Preparando quadro PNG local.":"Preparando 48 quadros locais. Você pode cancelar.");
   renderer=await createFrameRenderer({doc,plan,sources,scenes,timeline,preset,signal:controller.signal});
   const renderPNG=seconds=>encodePNG(renderer.frame(seconds),controller.signal);
   const blob=plan.kind==="png"?await renderPNG(plan.start):await collectFrameArchive({plan,preset,sourceKinds:sources.map(s=>s.kind),renderPNG,signal:controller.signal});
   ensureActive(controller.signal);
   if(dead||job!==controller)return;
   downloadURL=win.URL.createObjectURL(blob);
   link.href=downloadURL;link.download="vn-timeline-"+plan.orientation+(plan.kind==="png"?".png":".zip");link.hidden=false;
   note(plan.kind==="png"?"Quadro PNG pronto para baixar.":"ZIP com 48 quadros PNG e manifesto pronto para baixar.");
  }catch(error){if(!dead&&job===controller)note(controller.signal.aborted?"Exportação cancelada.":error instanceof Error?error.message:"Falha na exportação.");}
  finally{
   try{renderer?.dispose();}finally{releaseTimelineSources(sources);if(job===controller){job=null;if(!dead)refresh();}}
  }
 }
 start.addEventListener("click",run);cancel.addEventListener("click",stop);doc.addEventListener("visibilitychange",visibility);refresh();
 return Object.freeze({
  setPhotoPending(value){if(dead||photoPending===value)return;photoPending=value;refresh();},
  dispose(){
   if(dead)return;dead=true;stop();job=null;photoPending=false;
   start.removeEventListener("click",run);cancel.removeEventListener("click",stop);doc.removeEventListener("visibilitychange",visibility);
   revoke();orientation.value="horizontal";kind.value="png";refresh();status.textContent="Nenhuma exportação preparada.";
  }
 });
}
