import test from "node:test";
import assert from "node:assert/strict";
import {mountTimelinePhotos} from "../src/timeline-photo.js";

// Issue #13: ao remover a foto, o botão focado fica desabilitado e o foco ia para o BODY.
// Dublês determinísticos de DOM: validam a lógica de foco, não o navegador real.
class El extends EventTarget{
 constructor(doc,tag){super();this.doc=doc;this.tag=tag;this.disabled=false;this.hidden=false;this.value="";this.textContent="";this.children=[];this.className="";this.attrs=new Map();}
 focus(){if(!this.disabled)this.doc.activeElement=this;}
 click(){if(!this.disabled)this.dispatchEvent(new Event("click"));}
 append(node){node.parentNode=this;this.children.push(node);}
 remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}}
 querySelector(){return this.children.find(n=>n.tag==="canvas")??null;}
 setAttribute(k,v){this.attrs.set(k,v);}removeAttribute(k){this.attrs.delete(k);}
 addEventListener(type,fn,opts){super.addEventListener(type,fn,opts);if(this.tag==="img"&&type==="load")queueMicrotask(()=>{if(this.src)this.dispatchEvent(new Event("load"));});}
 getContext(){return {clearRect(){},drawImage(){},fillRect(){},set fillStyle(v){}};}
}
function setup(){
 const doc={activeElement:null,defaultView:{URL:{createObjectURL:()=>"blob:teste",revokeObjectURL(){}},setTimeout,clearTimeout}};
 doc.body=new El(doc,"body");doc.activeElement=doc.body;
 doc.createElement=tag=>{const n=new El(doc,tag);if(tag==="img"){n.naturalWidth=800;n.naturalHeight=600;}return n;};
 const el=tag=>new El(doc,tag);
 const parts={"[data-tl-photo-chapter]":el("select"),"[data-tl-photo-file]":el("input"),"[data-tl-photo-remove]":el("button"),"[data-tl-photo-status]":el("p"),"[data-tl-photo-thumbnail]":el("canvas"),"[data-tl-photo-name]":el("p"),"[data-tl-photo-state]":el("p")};
 parts["[data-tl-photo-chapter]"].value="a";
 const root={ownerDocument:doc,querySelector:s=>parts[s]??null};
 const scenes=[{id:"a",title:"A"},{id:"b",title:"B"}],layers=[el("div"),el("div")];
 const driver={pause(){},select(){}};
 const api=mountTimelinePhotos(root,{scenes,layers,driver});
 const png=Uint8Array.of(137,80,78,71,13,10,26,10,0,0,0,0);
 async function load(){
  const input=parts["[data-tl-photo-file]"];
  input.files=[{name:"foto.png",type:"image/png",size:2048,slice:()=>({arrayBuffer:async()=>png.buffer})}];
  input.dispatchEvent(new Event("change"));
  for(let i=0;i<20&&parts["[data-tl-photo-state]"].textContent!=="Foto aplicada";i++)await new Promise(r=>setTimeout(r,0));
  assert.equal(parts["[data-tl-photo-state]"].textContent,"Foto aplicada");
 }
 return {doc,api,load,select:parts["[data-tl-photo-chapter]"],input:parts["[data-tl-photo-file]"],remove:parts["[data-tl-photo-remove]"],status:parts["[data-tl-photo-status]"]};
}
test("Timeline Photo devolve o foco ao seletor quando o botão focado é desabilitado",async()=>{
 const t=setup();await t.load();
 assert.equal(t.remove.disabled,false);
 t.remove.focus();t.remove.click();
 assert.equal(t.remove.disabled,true);
 assert.equal(t.doc.activeElement,t.select);
 assert.match(t.status.textContent,/Ilustração original restaurada/);
});
test("Timeline Photo não move o foco de quem está em outro controle",async()=>{
 const t=setup();await t.load();
 t.input.focus();t.remove.dispatchEvent(new Event("click"));
 assert.equal(t.remove.disabled,true);
 assert.equal(t.doc.activeElement,t.input);
});
test("Timeline Photo devolve o foco também ao cancelar uma foto pendente",async()=>{
 const t=setup();
 t.input.files=[{name:"lenta.png",type:"image/png",size:2048,slice:()=>({arrayBuffer:()=>new Promise(()=>{})})}];
 t.input.dispatchEvent(new Event("change"));
 assert.equal(t.remove.disabled,false);
 t.remove.focus();t.remove.click();
 assert.equal(t.remove.disabled,true);
 assert.equal(t.doc.activeElement,t.select);
});
test("Timeline Photo no descarte devolve o foco e não reage depois",async()=>{
 const t=setup();await t.load();
 t.remove.focus();t.api.dispose();
 assert.equal(t.doc.activeElement,t.select);
 t.doc.activeElement=t.doc.body;t.remove.disabled=false;t.remove.dispatchEvent(new Event("click"));
 assert.equal(t.doc.activeElement,t.doc.body);
});
