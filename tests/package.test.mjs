import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs";
const pkg=JSON.parse(fs.readFileSync(new URL("../package.json",import.meta.url)));
const catalog=JSON.parse(fs.readFileSync(new URL("../public/catalog.json",import.meta.url)));
const targets=e=>typeof e==="string"?[e]:Object.values(e).flatMap(targets);
test("every package export points to an existing file (or a non-empty folder for * patterns)",()=>{for(const [name,entry] of Object.entries(pkg.exports))for(const file of targets(entry)){if(file.endsWith("/*")){const dir=new URL("../"+file.slice(0,-1),import.meta.url);assert.ok(fs.existsSync(dir)&&fs.readdirSync(dir).length>0,name+" -> "+file)}else assert.ok(fs.existsSync(new URL("../"+file,import.meta.url)),name+" -> "+file)}});
test("package, catalog and changelog share the same version",()=>{assert.equal(catalog.version,pkg.version);assert.ok(fs.readFileSync(new URL("../CHANGELOG.md",import.meta.url),"utf8").includes("## "+pkg.version))});
test("library modules do not import studio code or external CDNs",()=>{const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(d+"/"+f.name):[d+"/"+f.name]);for(const f of walk("lib").filter(f=>/\.(m?js)$/.test(f))){const s=fs.readFileSync(f,"utf8");assert.ok(!/from\s*["'][./]*src\//.test(s),f);assert.ok(!/https?:\/\//.test(s.replace(/\/\/[^\n]*\n/g,"")),f)}});

const lock=JSON.parse(fs.readFileSync(new URL("../package-lock.json",import.meta.url)));
const index=JSON.parse(fs.readFileSync(new URL("../public/animations.json",import.meta.url)));
test("lock metadata matches package version and declared dependencies",()=>{assert.equal(lock.version,pkg.version);assert.equal(lock.packages[""].version,pkg.version);for(const field of ["dependencies","devDependencies","engines"])assert.deepEqual(lock.packages[""][field],pkg[field])});
test("compact index has exactly the catalog IDs and matching metadata",()=>{assert.equal(new Set(index.map(e=>e.id)).size,index.length);assert.deepEqual(index.map(e=>e.id).sort(),catalog.effects.map(e=>e.id).sort());const byId=new Map(catalog.effects.map(e=>[e.id,e]));const keys=["id","name","group","preset","tags","approval","demo","source"];for(const e of index){assert.deepEqual(Object.keys(e).sort(),[...keys].sort());for(const key of keys)assert.deepEqual(e[key],byId.get(e.id)[key],e.id+" "+key)}});
