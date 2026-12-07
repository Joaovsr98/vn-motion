import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const section=html.slice(html.indexOf('<section id="timeline-studio"'),html.indexOf('<section id="agent-catalog"'));
test("TV-03: visual clock is not an output or live region and is outside the stable range label",()=>{
 const row=section.match(/<div class="vn-tl-time-row">([\s\S]*?)<\/div>/);
 assert.ok(row,"time row missing");
 assert.match(row[1],/<label for="vn-tl-range">Posição da sequência \(segundos\)<\/label>\s*<span data-tl-time aria-hidden="true">0,0 \/ 30 s<\/span>/);
 assert.doesNotMatch(row[1],/<output\b|\baria-live\b|\brole\s*=/);
 assert.equal((section.match(/\bdata-tl-time\b/g)??[]).length,1);
 assert.match(section,/<input id="vn-tl-range" data-tl-range type="range" min="0" max="30" step="\.1" value="0">/);
});
test("TV-03: only discrete chapter, playback, photo, atmosphere and export state retain intended live semantics in the pilot markup",()=>{
 assert.equal((section.match(/\baria-live\s*=/g)??[]).length,1);
 assert.equal((section.match(/\brole="status"/g)??[]).length,4);
 assert.match(section,/<div class="vn-tl-caption" aria-live="polite" aria-atomic="true">/);
 assert.match(section,/<p role="status" data-tl-status>Pausado<\/p>/);
 assert.match(section,/<p role="status" data-tl-photo-status>Nenhuma fotografia selecionada\.<\/p>/);
 assert.match(section,/<p role="status" data-tl-weather-status>Atmosfera desativada\.<\/p>/);
 assert.match(section,/<canvas class="vn-tl-weather" data-tl-weather data-ready="false" aria-hidden="true"><\/canvas>/);
 assert.match(section,/<p role="status" data-tl-export-status>Nenhuma exportação preparada\.<\/p>/);
 assert.match(section,/<a data-tl-export-link hidden>Baixar arquivo preparado<\/a>/);
 assert.doesNotMatch(section,/<output\b/);
});
