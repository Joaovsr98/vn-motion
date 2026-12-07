// Local-only media preparation for the Timeline studio. Not a public library export.
import {acceptsPhoto} from "../lib/three/math.mjs";
const MAX_SOURCE_PIXELS=24_000_000,MAX_EDGE=1600,MAX_PIXELS=1_500_000;
export function photoDimensions(width,height){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>MAX_SOURCE_PIXELS)throw Error("Dimensões de imagem inválidas ou acima de 24 megapixels.");
 const scale=Math.min(1,MAX_EDGE/Math.max(width,height),Math.sqrt(MAX_PIXELS/(width*height)));
 return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale))};
}
export function matchesPhotoHeader(type,bytes){
 const at=(start,values)=>values.every((n,i)=>bytes[start+i]===n);
 if(type==="image/jpeg")return at(0,[255,216,255]);
 if(type==="image/png")return at(0,[137,80,78,71,13,10,26,10]);
 if(type==="image/webp")return at(0,[82,73,70,70])&&at(8,[87,69,66,80]);
 return false;
}
function checkAbort(signal){if(signal.aborted)throw Error("Seleção cancelada.");}
export async function prepareLocalPhoto(file,{document:doc,signal}){
 if(!file||!Number.isSafeInteger(file.size)||!acceptsPhoto(file.type,file.size))throw Error("Escolha JPEG, PNG ou WebP de até 15 MiB.");
 checkAbort(signal);
 const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
 checkAbort(signal);
 if(!matchesPhotoHeader(file.type,header))throw Error("Formato de imagem não reconhecido.");
 const win=doc.defaultView,url=win.URL.createObjectURL(file),img=doc.createElement("img");let canvas;
 try{
  await new Promise((resolve,reject)=>{
   let done=false,timer;
   function finish(error){if(done)return;done=true;win.clearTimeout(timer);img.removeEventListener("load",loaded);img.removeEventListener("error",failed);signal.removeEventListener("abort",aborted);error?reject(error):resolve();}
   function loaded(){finish();}
   function failed(){finish(Error("Não foi possível decodificar a imagem."));}
   function aborted(){finish(Error("Seleção cancelada."));}
   img.addEventListener("load",loaded);img.addEventListener("error",failed);signal.addEventListener("abort",aborted,{once:true});
   timer=win.setTimeout(()=>finish(Error("A leitura da imagem excedeu o tempo limite.")),10000);
   if(signal.aborted){aborted();return;}img.src=url;
  });
  checkAbort(signal);
  // Dimensions are checked after browser decoding: this bounds retained canvases,
  // not the browser's transient decoder allocation.
  const size=photoDimensions(img.naturalWidth,img.naturalHeight);
  canvas=doc.createElement("canvas");canvas.width=size.width;canvas.height=size.height;
  const ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx)throw Error("Canvas indisponível.");
  ctx.fillStyle="#101c2a";ctx.fillRect(0,0,size.width,size.height);ctx.drawImage(img,0,0,size.width,size.height);
  canvas.className="vn-tl-local-photo";canvas.setAttribute("aria-hidden","true");
  const node=canvas;let released=false;
  return {node,dispose(){if(released)return;released=true;node.remove();node.width=0;node.height=0;}};
 }catch(error){if(canvas){canvas.remove();canvas.width=0;canvas.height=0;}throw error;}
 finally{img.removeAttribute("src");win.URL.revokeObjectURL(url);}
}
// Single pending preparation across the five owned slots. Old content is retained
// until a valid replacement has been prepared; stale results are released.
export function createPhotoSlots({ids,prepare,attach}){
 const allowed=new Set(ids),slots=new Map();let pending=null,dead=false;
 function cancel(){const request=pending;pending=null;request?.controller.abort();}
 function valid(id){if(!allowed.has(id))throw Error("Capítulo desconhecido.");}
 const api=Object.freeze({
  has(id){return slots.has(id);},
  isPending(id){return pending?.id===id;},
  async replace(id,file){
   valid(id);if(dead)return "stale";cancel();
   const request={id,controller:new AbortController()};pending=request;let media;
   try{
    media=await prepare(file,request.controller.signal);
    if(dead||pending!==request){media.dispose();return "stale";}
    attach(id,media.node);
    const previous=slots.get(id);slots.set(id,media);media=null;previous?.dispose();
    return "applied";
   }catch(error){
    media?.dispose();
    if(dead||pending!==request)return "stale";
    throw error;
   }finally{if(pending===request)pending=null;}
  },
  remove(id){valid(id);if(dead)return;if(pending?.id===id)cancel();const old=slots.get(id);slots.delete(id);old?.dispose();},
  dispose(){if(dead)return;dead=true;cancel();for(const media of slots.values())media.dispose();slots.clear();}
 });
 return api;
}
export function mountTimelinePhotos(root,{scenes,layers,driver}){
 const select=root.querySelector("[data-tl-photo-chapter]"),input=root.querySelector("[data-tl-photo-file]"),remove=root.querySelector("[data-tl-photo-remove]"),status=root.querySelector("[data-tl-photo-status]");
 if(![select,input,remove,status].every(Boolean))return null;
 const doc=root.ownerDocument,ids=scenes.map(s=>s.id),byId=new Map(scenes.map((s,i)=>[s.id,{title:s.title,layer:layers[i]}]));
 const bank=createPhotoSlots({ids,prepare:(file,signal)=>prepareLocalPhoto(file,{document:doc,signal}),attach:(id,node)=>byId.get(id).layer.append(node)});
 let dead=false;
 function note(text){if(!dead&&status.textContent!==text)status.textContent=text;}
 function refresh(){if(!dead)remove.disabled=!bank.has(select.value)&&!bank.isPending(select.value);}
 function selected(){refresh();}
 async function change(){
  const file=input.files?.[0],id=select.value;input.value="";
  if(dead||!file||!byId.has(id))return;
  const title=byId.get(id).title;driver.pause();driver.select(id);
  note("Preparando fotografia de "+title+".");
  const task=bank.replace(id,file);refresh();
  try{if(await task==="applied")note("Fotografia local aplicada: "+title+".");}
  catch(error){note(error instanceof Error?error.message:"Não foi possível abrir a imagem.");}
  finally{refresh();}
 }
 function clear(){const id=select.value;if(dead||!byId.has(id))return;bank.remove(id);note("Ilustração original restaurada: "+byId.get(id).title+".");refresh();}
 select.addEventListener("change",selected);input.addEventListener("change",change);remove.addEventListener("click",clear);refresh();
 return Object.freeze({dispose(){if(dead)return;dead=true;select.removeEventListener("change",selected);input.removeEventListener("change",change);remove.removeEventListener("click",clear);bank.dispose();input.value="";select.value=ids[0];remove.disabled=true;status.textContent="Nenhuma fotografia selecionada."; }});
}
