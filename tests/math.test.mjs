import test from "node:test";import assert from "node:assert/strict";import {clamp,smooth,chapterAt,normalize,pixelRatio,stepTime,defaults,acceptsPhoto} from "../lib/three/math.mjs";
test("clamp bounds",()=>{assert.equal(clamp(-1),0);assert.equal(clamp(2),1);assert.equal(clamp(.4),.4)});
test("smooth endpoints",()=>{assert.equal(smooth(0),0);assert.equal(smooth(.5),.5);assert.equal(smooth(1),1)});
test("chapter boundaries",()=>{assert.equal(chapterAt(0),0);assert.equal(chapterAt(1/3),1);assert.equal(chapterAt(2/3),2);assert.equal(chapterAt(1),2)});
test("normalizes invalid presets",()=>{assert.deepEqual(normalize({preset:"bad",speed:NaN,intensity:Infinity,accent:"red",quality:"bad"}),defaults)});
test("clamps controls",()=>{const x=normalize({speed:99,intensity:-2,accent:"#ff0000",quality:"low",preset:"terrain"});assert.deepEqual(x,{speed:2,intensity:.25,accent:"#ff0000",quality:"low",preset:"terrain"})});
test("mobile GPU cap",()=>{assert.equal(pixelRatio("auto",3,390),1.25);assert.equal(pixelRatio("low",3,390),1);assert.equal(pixelRatio("high",3,390),2)});
test("large dt does not jump",()=>{assert.equal(stepTime(2),.05);assert.equal(stepTime(-1),0)});

test("new presets",()=>{for(const preset of ["shader","model","photo"])assert.equal(normalize({preset}).preset,preset)});
test("five chapter boundaries",()=>{assert.equal(chapterAt(.4,5),2);assert.equal(chapterAt(.99,5),4);assert.equal(chapterAt(1,5),4)});
test("photo input restrictions",()=>{assert.equal(acceptsPhoto("image/jpeg",1024),true);assert.equal(acceptsPhoto("image/svg+xml",100),false);assert.equal(acceptsPhoto("image/png",16*1024*1024),false);assert.equal(acceptsPhoto("image/webp",0),false)});

test("non-finite frame delta does not corrupt animation clock",()=>{for(const dt of [NaN,Infinity,-Infinity])assert.equal(stepTime(dt),0)});
