import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
const pkg=JSON.parse(readFileSync(new URL("../package.json",import.meta.url)));
const catalog=JSON.parse(readFileSync(new URL("../public/catalog.json",import.meta.url)));
const report=JSON.parse(execFileSync("npm",["pack","--dry-run","--json","--ignore-scripts"],{encoding:"utf8",cwd:new URL("..",import.meta.url),maxBuffer:4*1024*1024}));
assert.equal(report.length,1);
const pack=report[0];
assert.equal(pack.name,pkg.name);assert.equal(pack.version,pkg.version);
const paths=new Set(pack.files.map(f=>f.path));
const targets=value=>typeof value==="string"?[value]:Object.values(value).flatMap(targets);
for(const entry of Object.values(pkg.exports))for(const file of targets(entry)){const p=file.replace(/^\.\//,"");if(p.endsWith("/*"))assert.ok([...paths].some(x=>x.startsWith(p.slice(0,-1))),p);else assert.ok(paths.has(p),p)}
for(const e of catalog.effects)for(const source of e.source)assert.ok(paths.has(source.path),e.id+": "+source.path);
for(const file of ["package.json","README.md","AGENTS.md","CHANGELOG.md","docs/INTEGRATION.md","public/catalog.json","public/animations.json","textures/CREDITS.md"])assert.ok(paths.has(file),file);
const allowed=/^(?:lib\/|textures\/|public\/models\/|public\/(?:catalog|animations)\.json$|docs\/INTEGRATION\.md$|(?:package\.json|README\.md|AGENTS\.md|CHANGELOG\.md)$)/;
for(const p of paths){assert.ok(allowed.test(p),"Unexpected package path: "+p);assert.ok(!/(^|\/)(?:\.env(?:\.|$)|\.git(?:\/|$)|\.npmrc$|\.DS_Store$)|(?:\.map|\.bak|~)$/.test(p),"Sensitive or backup path: "+p)}
console.log(JSON.stringify({name:pack.name,version:pack.version,files:paths.size,bytes:pack.size,unpackedBytes:pack.unpackedSize,catalogEffects:catalog.effects.length},null,2));
