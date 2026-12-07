import * as T from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {AdaptiveQuality} from "./performance.mjs";
import {factories} from "./scenes.js";
import {normalize,pixelRatio,stepTime,clamp,normalizeMedia} from "./math.mjs";
// ImageBitmap uploads ignore Three.js flipY; a normal canvas honors it.
export function createPhotoTexture(source,makeCanvas=()=>document.createElement("canvas")){
 const w=source.naturalWidth||source.videoWidth||source.width,h=source.naturalHeight||source.videoHeight||source.height;
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw new Error("Invalid image dimensions");
 const ratio=Math.min(1,2048/Math.max(w,h)),canvas=makeCanvas();
 canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
 const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas 2D unavailable");
 ctx.drawImage(source,0,0,canvas.width,canvas.height);
 const texture=new T.CanvasTexture(canvas);texture.flipY=true;texture.colorSpace=T.SRGBColorSpace;return texture;
}
export class MotionEngine{
 constructor(canvas,options={}){
  this.canvas=canvas;this.config=normalize(options);this.progress=0;this.elapsed=0;this.paused=false;this.visible=true;this.lost=false;this.photoTexture=null;this.adaptive=new AdaptiveQuality();this.video=null;this.disposed=false;this.media=normalizeMedia(options.media);this.dirty=true;this.lastProgress=-1;this.lastElapsed=-1;this.videoPending=false;
  this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:"low-power"});
  this.renderer.setClearColor(0x090b10,0);this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.35;
  this.scene=new T.Scene();this.environment=null;this.camera=new T.PerspectiveCamera(43,1,.1,100);
  const ambient=new T.HemisphereLight(0xe4e8ff,0x282037,2.3);this.scene.add(ambient);
  const a=new T.DirectionalLight(0xcacbff,4);a.position.set(-4,6,5);this.scene.add(a);
  const b=new T.DirectionalLight(0xffb671,2.2);b.position.set(4,-1,-3);this.scene.add(b);
  this.effect=factories[this.config.preset](this.scene);this.resize();
  this.onLost=e=>{e.preventDefault();this.lost=true;this.adaptive.resetSampling();this.canvas.dispatchEvent(new Event("motion-unavailable"))};
  this.onRestored=()=>{this.lost=false;this.environment?.dispose();this.environment=null;this.scene.environment=null;this.resize();this.canvas.dispatchEvent(new Event("motion-available"))};
  canvas.addEventListener("webglcontextlost",this.onLost);canvas.addEventListener("webglcontextrestored",this.onRestored);
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas);
 }
 disposeEffect(){this.effect.dispose?.();const disposed=new Set();this.effect.group.traverse(o=>{for(const item of [o.geometry,...(Array.isArray(o.material)?o.material:[o.material])])if(item&&!disposed.has(item)){disposed.add(item);item.dispose()}});this.scene.remove(this.effect.group)}
 configureMedia(patch){this.media=normalizeMedia({...this.media,...patch});this.dirty=true}
 configure(patch){if(patch.media)this.configureMedia(patch.media);const next=normalize({...this.config,...patch});this.dirty=true;if(next.preset!==this.config.preset){this.disposeEffect();this.effect=factories[next.preset](this.scene);this.elapsed=0;if(this.photoTexture&&this.effect.setImage)this.effect.setImage(this.photoTexture)}const resize=next.quality!==this.config.quality;this.config=next;if(resize)this.adaptive=new AdaptiveQuality();if(resize)this.resize()}
 clearMedia(){this.videoPending=false;this.dirty=true;if(this.video){this.video.pause();URL.revokeObjectURL(this.video.src);this.video.removeAttribute("src");this.video.load();this.video=null}if(this.photoTexture){this.photoTexture.dispose();this.photoTexture.image?.close?.();this.photoTexture=null}}
 setVideo(video){this.clearMedia();this.video=video;const t=new T.VideoTexture(video);t.colorSpace=T.SRGBColorSpace;this.photoTexture=t;if(this.effect.setImage)this.effect.setImage(t)}
 setPhoto(source){const texture=createPhotoTexture(source);this.clearMedia();this.photoTexture=texture;if(this.effect.setImage)this.effect.setImage(texture)}
 resize(){if(this.lost||this.disposed)return;this.dirty=true;const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);this.renderer.setPixelRatio(pixelRatio(this.config.quality,devicePixelRatio,w)*this.adaptive.scale);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix()}
 needsAnimation(){return this.visible&&!this.lost&&!this.disposed&&!this.paused&&(this.config.preset==="photo"?this.media.motion!=="static"&&this.config.speed>0||!!this.video:this.config.speed>0)}
 render(dt=0){
  if(this.lost||!this.visible||this.disposed){this.adaptive.resetSampling();return}
  if(!this.needsAnimation())this.adaptive.resetSampling();
  else if(this.adaptive.sample(dt,this.config.quality,this.canvas.clientWidth<700))this.resize();
  if(this.video){if(this.paused||this.config.preset!=="photo"){if(!this.video.paused)this.video.pause()}else if(this.video.paused&&!this.videoPending){const video=this.video;this.videoPending=true;video.play().catch(()=>{}).finally(()=>{if(this.video===video)this.videoPending=false})}}
  if(!this.paused&&this.needsAnimation())this.elapsed+=stepTime(dt)*this.config.speed;
  const p=clamp(this.progress),isPhoto=this.config.preset==="photo",moving=this.needsAnimation();
  if(!moving&&!this.dirty&&p===this.lastProgress&&this.elapsed===this.lastElapsed)return;
  if(!this.environment&&["orbit","model"].includes(this.config.preset)){const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(this.renderer);try{this.environment=pmrem.fromScene(room,.04);this.scene.environment=this.environment.texture}finally{room.dispose();pmrem.dispose()}}
  if(isPhoto){this.camera.position.set(0,0,8);this.camera.lookAt(0,0,0);const viewHeight=2*8*Math.tan(this.camera.fov*Math.PI/360)*.84;this.effect.update(this.elapsed,p,{...this.config,media:this.media,viewAspect:this.camera.aspect,viewHeight})}
  else{this.effect.update(this.elapsed,p,this.config);const distance=(this.camera.aspect<.8?12:8.4)+Math.sin(p*Math.PI)*1.8;this.camera.position.set(Math.sin(p*1.6-.5)*distance*.42,1.5+p*2.3,distance);this.camera.lookAt(0,0,0)}
  this.renderer.render(this.scene,this.camera);this.dirty=false;this.lastProgress=p;this.lastElapsed=this.elapsed;
 }
 invalidate(){this.dirty=true}
 diagnostics(){return {fps:this.adaptive.fps,pixelRatio:this.renderer.getPixelRatio(),drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles}}
 dispose(){if(this.disposed)return;this.disposed=true;this.observer.disconnect();this.disposeEffect();this.clearMedia();this.environment?.dispose();this.renderer.dispose();this.canvas.removeEventListener("webglcontextlost",this.onLost);this.canvas.removeEventListener("webglcontextrestored",this.onRestored)}
}
