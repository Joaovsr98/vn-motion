export const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
export const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};
export const chapterAt=(p,count=3)=>Math.min(count-1,Math.floor(clamp(p)*count));
export const PRESETS=Object.freeze(["orbit","particles","terrain","shader","model","photo"]);
export const acceptsPhoto=(type,size)=>["image/jpeg","image/png","image/webp"].includes(type)&&size>0&&size<=15*1024*1024;
export const defaults=Object.freeze({preset:"orbit",speed:1,intensity:1,accent:"#ad9bff",quality:"auto"});
export function normalize(input={}){const finite=(x,f)=>Number.isFinite(Number(x))?Number(x):f;return {preset:PRESETS.includes(input.preset)?input.preset:defaults.preset,speed:clamp(finite(input.speed,1),0,2),intensity:clamp(finite(input.intensity,1),.25,2),accent:typeof input.accent==="string"&&/^#[0-9a-f]{6}$/i.test(input.accent)?input.accent:defaults.accent,quality:["auto","low","high"].includes(input.quality)?input.quality:"auto"}}
export function pixelRatio(quality,dpr,width){const cap=quality==="low"?1:quality==="high"?2:width<700?1.25:1.6;return Math.max(.5,Math.min(dpr||1,cap))}
export function stepTime(dt){return Number.isFinite(dt)?clamp(dt,0,.05):0}

export const MEDIA_DEFAULTS=Object.freeze({zoom:1,x:0,y:0,motion:"cinema",fit:"contain"});
export function normalizeMedia(input={}){
 const num=(v,f)=>v!==null&&v!==""&&Number.isFinite(Number(v))?Number(v):f;
 return {zoom:clamp(num(input.zoom,1),.5,2.5),x:clamp(num(input.x,0),-1,1),y:clamp(num(input.y,0),-1,1),motion:["static","cinema","pulse","depth","reveal"].includes(input.motion)?input.motion:"cinema",fit:input.fit==="cover"?"cover":"contain"};
}
export function mediaFrame(imageAspect,viewAspect,height,fit="contain"){
 const a=Number.isFinite(imageAspect)&&imageAspect>0?imageAspect:1,v=Number.isFinite(viewAspect)&&viewAspect>0?viewAspect:1,h=Math.max(.001,height),w=v*h;
 const size=fit==="cover"?Math.max(h,w/a):Math.min(h,w/a);
 return {width:a*size,height:size,viewWidth:w,viewHeight:h};
}
export function mediaTransform(time,intensity,settings,frame){
 const c=normalizeMedia(settings),i=clamp(intensity,.25,2),t=Math.max(0,time);
 let scale=1,rx=0,ry=0,z=0,opacity=1,dx=0,dy=0;
 if(c.motion==="cinema"){scale=1+(.5-.5*Math.cos(t*.55))*.16*i;dx=Math.sin(t*.38)*.06*i;dy=Math.sin(t*.29)*.035*i}
 if(c.motion==="pulse")scale=1+(.5-.5*Math.cos(t*1.65))*.12*i;
 if(c.motion==="depth"){rx=Math.sin(t*.63)*.10*i;ry=Math.sin(t*.48)*.16*i;z=(.5-.5*Math.cos(t*.6))*.35*i}
 if(c.motion==="reveal"){const p=(t%6)/6;opacity=.2+.8*smooth(Math.min(p*6,(1-p)*6));scale=.94+.06*opacity}
 const width=frame.width*c.zoom*scale,height=frame.height*c.zoom*scale;
 return {width,height,x:c.x*Math.max(frame.viewWidth*.25,Math.abs(width-frame.viewWidth)/2)+dx*frame.viewWidth,y:c.y*Math.max(frame.viewHeight*.25,Math.abs(height-frame.viewHeight)/2)+dy*frame.viewHeight,z,rx,ry,opacity};
}
