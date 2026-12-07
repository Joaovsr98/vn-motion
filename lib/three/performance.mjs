// Rolling one-second windows of actual frame intervals, not device benchmarks.
// Call sample(0) or resetSampling() at deliberate clock discontinuities.
export class AdaptiveQuality {
 constructor(){this.scale=1;this.mode=null;this.resetSampling()}
 resetSampling(){this.frames=0;this.seconds=0;this.fps=0;this.slow=0;this.fast=0}
 sample(dt,quality="auto",mobile=false){
  const target=mobile?30:60,mode=quality+":"+target;
  if(mode!==this.mode){this.mode=mode;this.resetSampling()}
  const prev=this.scale;
  if(quality!=="auto")this.scale=1;
  // More than five seconds is treated as a clock discontinuity. Sustained
  // slow frames (including >250 ms) remain measurable below that limit.
  if(!Number.isFinite(dt)||dt<=0||dt>5){this.resetSampling();return prev!==this.scale}
  this.frames++;this.seconds+=dt;
  if(this.seconds+1e-9<1)return prev!==this.scale;
  const fps=this.frames/this.seconds;
  // Stabilize display rounding at binary floating-point half boundaries.
  this.fps=Math.round(fps+1e-9);this.frames=0;this.seconds=0;
  if(quality!=="auto")return prev!==this.scale;
  if(fps<target*.7){this.slow++;this.fast=0}
  else if(fps>=target*.9){this.fast++;this.slow=0}
  else{this.slow=0;this.fast=0}
  if(this.slow>=2){this.scale=Math.max(.65,Math.round((this.scale-.15)*100)/100);this.slow=0}
  if(this.fast>=5){this.scale=Math.min(1,Math.round((this.scale+.1)*100)/100);this.fast=0}
  return prev!==this.scale;
 }
}
export const frameInterval=mobile=>mobile?1000/30:1000/60;
