// Browser clock/lifecycle adapter for the VN Timeline numerical core.
// No autoplay, DOM rendering, audio, global scrolling or external dependencies.
import {createTimelinePlayer} from "./timeline.js";
const mounted=new WeakMap();
export function mountTimeline(root,{timeline,render,loop=false}){
 if(!root?.ownerDocument||typeof render!=="function")throw new TypeError("Timeline root and renderer required");
 const doc=root.ownerDocument,win=doc.defaultView;
 if(!win?.matchMedia)throw new Error("Timeline browser unavailable");
 mounted.get(root)?.dispose();
 const mq=win.matchMedia("(prefers-reduced-motion: reduce)");
 let reduced=!!mq.matches;
 const player=createTimelinePlayer(timeline,{reduced,loop});
 const modern=typeof mq.addEventListener==="function"&&typeof mq.removeEventListener==="function";
 const legacy=!modern&&typeof mq.addListener==="function"&&typeof mq.removeListener==="function";
 const available=typeof win.requestAnimationFrame==="function"&&typeof win.cancelAnimationFrame==="function"&&typeof win.IntersectionObserver==="function"&&modern;
 let disposed=false,visible=false,globalPaused=false,raf=null,last=null,io=null;
 const state=()=>Object.freeze({playing:player.playing,reduced,available,canPlay:available&&visible&&!doc.hidden&&!globalPaused&&!reduced&&!disposed});
 function syncPreference(){const next=!!mq.matches;if(next!==reduced){stop();reduced=next;player.setReduced(reduced);}}
 function publish(){if(!disposed){syncPreference();render(player.snapshot(),state());}}
 function stop(){if(raf!==null)win.cancelAnimationFrame(raf);raf=null;last=null;player.pause();}
 function wake(){if(raf===null&&player.playing&&state().canPlay)raf=win.requestAnimationFrame(frame);}
 function frame(now){
  raf=null;
  syncPreference();
  if(!player.playing||!state().canPlay){stop();publish();return;}
  // Discard clock discontinuities instead of catching up hidden/stalled time.
  const dt=last===null?0:(now-last)/1000;
  last=Number.isFinite(now)?now:null;
  player.tick(Number.isFinite(dt)&&dt>=0&&dt<=1?dt:0);
  try{publish();wake();}catch(error){stop();throw error;}
 }
 function visibility(){if(doc.hidden)stop();publish();}
 function preference(){publish();}
 const api=Object.freeze({
  snapshot(){if(!disposed)syncPreference();return player.snapshot();},
  play(){if(disposed)return;syncPreference();if(state().canPlay){player.play();last=null;}publish();wake();},
  pause(){if(disposed)return;stop();publish();},
  seek(seconds){if(disposed)return;player.seek(seconds);last=null;if(!player.playing)stop();publish();wake();},
  select(id){if(disposed)return;player.select(id);last=null;publish();wake();},
  setGlobalPaused(value){if(disposed)return;globalPaused=!!value;if(globalPaused)stop();publish();},
  dispose(){if(disposed)return;disposed=true;stop();io?.disconnect();doc.removeEventListener("visibilitychange",visibility);if(modern)mq.removeEventListener("change",preference);else if(legacy)mq.removeListener(preference);player.dispose();if(mounted.get(root)===api)mounted.delete(root);}
 });
 try{
  if(available){
   io=new win.IntersectionObserver(entries=>{if(disposed)return;for(const entry of entries){if(entry.target===root){visible=entry.isIntersecting;if(!visible)stop();}}publish();});
   io.observe(root);
   doc.addEventListener("visibilitychange",visibility);
  }
  if(modern)mq.addEventListener("change",preference);else if(legacy)mq.addListener(preference);
  mounted.set(root,api);publish();
  return api;
 }catch(error){api.dispose();throw error;}
}
