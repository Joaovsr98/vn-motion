// VN Timeline — deterministic composition. No DOM, timers, dependencies or rendering.
// Seconds are explicit; the consumer owns its clock and accessibility controls.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const finite=(v,label)=>{if(typeof v!=="number"||!Number.isFinite(v))throw new TypeError(label+" must be finite");return v};
const identifier=(v,label)=>{if(typeof v!=="string"||!/^[a-z][a-z0-9-]{0,63}$/.test(v))throw new TypeError("Invalid "+label);return v};
const easings=Object.freeze({
 linear:t=>t,
 smooth:t=>t*t*(3-2*t),
 easeIn:t=>t*t,
 easeOut:t=>1-(1-t)*(1-t),
 step:t=>t===1?1:0
});
const frozen=Object.freeze;
// Reject holes (including inherited numeric slots) before compiling a snapshot.
function denseMap(input,compile,label){
 const output=[];
 for(let i=0;i<input.length;i++){
  if(!Object.hasOwn(input,i))throw new TypeError(label+" must not contain holes");
  output.push(compile(input[i],i));
 }
 return output;
}
export function createTimeline(spec){
 if(!spec||typeof spec!=="object")throw new TypeError("Timeline spec required");
 const duration=finite(spec.duration,"duration");
 if(duration<=0||duration>600)throw new RangeError("duration must be in (0,600]");
 if(!Array.isArray(spec.chapters)||!spec.chapters.length||spec.chapters.length>64)throw new RangeError("1–64 chapters required");
 const chapterIds=new Set();
 const chapters=denseMap(spec.chapters,(c,i)=>{
  const id=identifier(c?.id,"chapter ID"),start=finite(c.start,"chapter start");
  if(chapterIds.has(id)||start<0||start>=duration||(i===0&&start!==0))throw new RangeError("Invalid chapter boundary or duplicate ID");
  chapterIds.add(id);return frozen({id,start});
 },"Chapters");
 for(let i=1;i<chapters.length;i++)if(chapters[i].start<=chapters[i-1].start)throw new RangeError("Chapters must be strictly ordered");
 if(!Array.isArray(spec.tracks)||spec.tracks.length>64)throw new RangeError("0–64 tracks required");
 const trackIds=new Set();
 const tracks=denseMap(spec.tracks,track=>{
  const id=identifier(track?.id,"track ID");
  if(trackIds.has(id))throw new RangeError("Duplicate track ID");
  trackIds.add(id);
  const still=finite(track.reduced,"reduced value");
  if(!Array.isArray(track.keyframes)||!track.keyframes.length||track.keyframes.length>256)throw new RangeError("1–256 keyframes per track required");
  const frames=denseMap(track.keyframes,k=>{
   const at=finite(k?.at,"keyframe time"),value=finite(k.value,"keyframe value"),ease=k.ease===undefined?"linear":k.ease;
   if(at<0||at>duration||typeof ease!=="string"||!Object.hasOwn(easings,ease))throw new RangeError("Invalid keyframe");
   return frozen({at,value,ease});
  },"Keyframes");
  for(let i=1;i<frames.length;i++)if(frames[i].at<=frames[i-1].at)throw new RangeError("Keyframes must be strictly ordered");
  return frozen({id,reduced:still,keyframes:frozen(frames)});
 },"Tracks");
 return frozen({duration,chapters:frozen(chapters),tracks:frozen(tracks)});
}
function valueAt(frames,time){
 if(time<=frames[0].at)return frames[0].value;
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i];
  if(time<=b.at){
   const t=easings[b.ease]((time-a.at)/(b.at-a.at));
   // Weighted interpolation avoids overflowing the difference of opposite finite values.
   return a.value*(1-t)+b.value*t;
  }
 }
 return frames[frames.length-1].value;
}
export function sampleTimeline(timeline,seconds,{reduced=false}={}){
 const time=clamp(finite(seconds,"time"),0,timeline.duration);
 let index=0;
 for(let i=1;i<timeline.chapters.length;i++){if(timeline.chapters[i].start>time)break;index=i}
 const chapter=timeline.chapters[index],end=timeline.chapters[index+1]?.start??timeline.duration;
 const values=Object.fromEntries(timeline.tracks.map(track=>[track.id,reduced?track.reduced:valueAt(track.keyframes,time)]));
 return frozen({time,progress:time/timeline.duration,chapter:chapter.id,chapterIndex:index,chapterProgress:(time-chapter.start)/(end-chapter.start),values:frozen(values),ended:time===timeline.duration});
}
// A clock with explicit elapsed time. No autoplay: caller must invoke play.
export function createTimelinePlayer(timeline,{reduced=false,loop=false}={}){
 let time=0,playing=false,dead=false,still=!!reduced;
 const snapshot=()=>sampleTimeline(timeline,time,{reduced:still});
 const api={
  snapshot,
  play(){if(!dead&&!still&&time<timeline.duration)playing=true;return snapshot()},
  pause(){playing=false;return snapshot()},
  seek(seconds){if(!dead){time=clamp(finite(seconds,"seek"),0,timeline.duration);if(time===timeline.duration)playing=false}return snapshot()},
  select(id){if(!dead){const chapter=timeline.chapters.find(c=>c.id===id);if(!chapter)throw new RangeError("Unknown chapter");time=chapter.start}return snapshot()},
  setReduced(value){if(!dead){still=!!value;if(still)playing=false}return snapshot()},
  tick(delta){
   if(!dead&&playing&&!still){
    finite(delta,"delta");if(delta<0)throw new RangeError("Negative delta");
    if(loop){time=(time+(delta%timeline.duration))%timeline.duration}
    else{time=Math.min(timeline.duration,time+delta);if(time===timeline.duration)playing=false}
   }
   return snapshot()
  },
  get playing(){return playing},
  dispose(){playing=false;dead=true}
 };
 return frozen(api);
}
