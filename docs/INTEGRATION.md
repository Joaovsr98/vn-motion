# VN Motion integration

Install pinned to an existing historical 1.4.0 commit (not a release approval; authorized private repository access required): `npm i github:Joaovsr98/vn-motion#63d747a4cb1acfb8a267cd56430fa28a6e0cdf75`. Import paths: `vn-motion/cinematic`, `vn-motion/dissolve`, `vn-motion/atmosphere`, `vn-motion/globe`, `vn-motion/marquee`, `vn-motion/word-rotator`, `vn-motion/photo-sequence`, `vn-motion/ui` (+ `vn-motion/ui.css`), `vn-motion/three`. Copying single files from `lib/` is still supported; keep a header with the source version and commit.
## Cinematic: kart, truck, globe
Import from vn-motion/cinematic (or copy lib/cinematic.js; no dependencies). Import mountCinematic; call mountCinematic(canvas,{preset:"truck",color:"#315577",autoplay:true}). Feed setProgress(number 0..1) from native scroll or manual slider. Call setPaused(true) for pause; dispose on cleanup. Catch initialization errors and show a static image. On motion-fallback hide canvas; on motion-restored restore it. Geometry is conceptual, not an exact fleet or map.
## UI
Import vn-motion/ui and vn-motion/ui.css (or copy lib/ui.js, lib/ui-math.mjs, lib/ui.css). Import CSS locally; mountEffect(host,{preset:"button",accent:"#70e6ff"}); configure and dispose. No dependency.
## Three
Import MotionEngine from vn-motion/three (or copy lib/three/*); requires three@0.169.0. Model also needs public/models/prism.gltf and prism.bin at /models. Call new MotionEngine(canvas,{preset:"photo",media:{motion:"pulse"}}), setPhoto(source), render(dt), dispose. See existing studio for scroll/GSAP and media import. No private media included in export.
## Example prompts
- Consulte public/catalog.json do VN Motion. Aplique motion-kart-chase na abertura de um site de corrida, preserve a marca e use fallback estático.
- Use motion-truck-logistics na seção de travessia de uma transportadora. Adapte cor e câmera, sem alterar o conteúdo.
- Use motion-ui-draw para desenhar um logo SVG; mantenha navegação e acessibilidade.
## Status
All performance labels are estimates, not device benchmarks. Test Safari, Chrome and reduced motion; validate exported artifacts. Do not treat a build as visual approval.

## Photographic cinematic sequence
Copy lib/photo-sequence.js. Stack image elements in a clipped relative visual container, provide sticky stage and section. mountPhotoSequence({section,stage,layers,onChange:i=>updateChapter(i)}); setProgress for manual controls, setPaused, dispose. Use assets provided by the target project and a separate opaque text panel. The effect animates photos, not physical vehicle motion. The stylized low-poly truck is not a reference for realistic brands.

Automatic alternative: mountAutoplaySequence({section:visualContainer,layers,onChange,onPlayChange,duration:5}). Continuous motion and crossfade independent of scroll; pauses offscreen; manual select does not stop playback; respects reduced-motion with explicit opt-in. This is camera movement on photographs, not actual footage.

## Cinematic Dissolve
Use createDissolve from lib/dissolve.js with two decoded same-origin images. Keep fallback images underneath the canvas, call render(p) on native scroll and resize, dispose on cleanup, hide canvas on WebGL loss; do not initialize with reduced motion. Linear-light blending, noise mask, slight displacement and independent camera motion. This is 2D photographic compositing, not a 3D world. No measured GPU or visual approval yet.

## Photographic atmosphere
Import mountAtmosphere from vn-motion/atmosphere (or copy lib/atmosphere.js; no dependencies). Put a transparent canvas over the real photo, below any text scrim. mountAtmosphere(canvas,{preset:"snow"}) for snow plus valley fog, {preset:"dust"} for sunlit dust and a warm veil. configure({snow,fog,dust,wind,intensity}) can follow scroll, e.g. fade snow out while a dissolve moves to a warm photo. On the motion-fallback event hide the canvas; the photo stays as the static fallback. Phones get 4 layers, a 0.6 MP budget and ~30 fps; it pauses off screen, in hidden tabs and with reduced motion. This adds weather to a photograph; it does not move the subject.

## Realistic globe
Import mountGlobe from vn-motion/globe (requires three@0.169.0) and the textures from vn-motion/textures/ (earth-day-2k.webp, earth-day-1k.webp, earth-night-2k.webp, earth-night-1k.webp, earth-water-1k.webp; bundlers emit them as assets). mountGlobe(canvas,{points,routes,focus:{lat,lon},textures:{day,dayMobile,night,nightMobile,water},section}). Points are {id,lat,lon,kind:'matriz'|'apoio'|'atendido'}; routes are {from,to,kind:'main'|'secondary',flow}. endDistance (1.6–4, default 2.32) sets how close the final shot is: lower it when nearby cities overlap. Optional vehicles are {path:[id,id,...],duration} (seconds per trip): small trucks seen from above drive along the joined arcs and turn with the road; they dim when setActive targets another point. With `section` the camera follows that element's scroll; otherwise call setProgress(0..1). Keep a static map underneath: hide it on the canvas "motion-ready" event and keep it on "motion-fallback" (WebGL or texture failure, reduced motion). setActive(id) highlights a point and its routes; project(id) returns CSS pixel coordinates (or null when behind the globe). Credit NASA (see textures/CREDITS.md).

## Marquee
mountMarquee(track,{speed:40,direction:'left',pauseOnHover:true}). The track's children are cloned as inert, aria-hidden visual copies without duplicate IDs. Use logo/image strips, not forms or interactive widgets; wrap in an overflow container and provide a static wrap or manual scroll layout for reduced motion. Call setPaused(true/false) for an accessible external pause button. Pointer, focus, manual pause and visibility are independent; focus pauses even if pauseOnHover is false. Reduced motion removes clones and restores initial inline style. Mount owns track inline style until dispose; dispose before changing it externally. A second mount disposes the previous one.

## Word rotator
mountWordRotator(span,{words:[...],interval:2400,conjunction:'ou'}). Put the first word in the HTML as the fallback. The component sets aria-label to the full list (verify announcement on target screen readers); reduced motion keeps the first word even for show(i). Call dispose before replacing headline content/styles; original child nodes, inline style and aria-label are restored. Invalid or empty options preserve fallback; repeated mount disposes the prior instance. Do not use rotating words for critical information or interactive content.

## Adaptive quality clock
The Three.js engine samples actual frame intervals in seconds. Pass `render(0)` after deliberate clock discontinuities (resume from pause, hidden tab or offscreen scheduling); do not pass accumulated idle time. The estimator resets on zero/invalid intervals, gaps above five seconds and quality/target changes, retaining the current adaptive scale unless manual quality is selected. Positive intervals up to five seconds contribute to the estimate, including severe slow frames. Resolution limits and target thresholds are unchanged; FPS is a local sampling diagnostic, not a device benchmark. Validate on physical devices before broad adoption.

## VN Timeline — experimental composition core
Import `createTimeline, sampleTimeline, createTimelinePlayer` from `vn-motion/timeline` in the candidate containing this module. The historical install SHA above does not yet include it. This is a pure numerical composition primitive, not a new catalog effect or approved cinematic player. Chapters begin at zero, strictly ordered, and end at the next chapter or duration. Tracks define finite numerical values, ordered keyframes in seconds, interpolation (ease on the destination keyframe), and an explicit reduced-motion value. Track IDs are unique; 600 seconds, 64 chapters/tracks, 256 keyframes/track are hard bounds. Outside keyframes the edge value is held. Each array reference is evaluated once and its length is captured and validated before reading indexed entries. Only those initial positions are compiled; appended entries are ignored and missing or inherited positions are rejected. This bounds compiler iteration, not arbitrary work performed inside caller-supplied getters or proxies. Easing, when provided, must be a primitive string from linear, smooth, easeIn, easeOut or step; omission defaults to linear. Invalid specs fail during compilation, not during playback.
Example:
```js
const timeline = createTimeline({duration:30,chapters:[{id:'refugio',start:0},{id:'lar',start:24}],tracks:[{id:'camera',reduced:1,keyframes:[{at:0,value:1},{at:30,value:1.2,ease:'smooth'}]}]});
const player = createTimelinePlayer(timeline);
const state = player.seek(12); // state.values.camera; apply via a project-owned adapter
```
No automatic browser clock or rendering. The consumer must handle user play/pause, native scroll/manual navigation, prefers-reduced-motion changes, visibility/offscreen scheduling and teardown. Never accumulate hidden/paused time. Reduced motion stops autoplay and keeps explicit static track values; manual chapter navigation remains. No audio, WebGL, DOM changes or external resources are triggered. Integrate existing effects through adapters in later isolated work, not by copying or replacing them. Browser and physical-device validation remain required.
