import assert from "node:assert/strict";
import { test } from "node:test";
import { cabinetPreviewIds, renderCabinetPreview } from "../cabinet-preview.js";
import { topologyDiagrams } from "../topology-diagram-data.js";

class Element {
  constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];}
  setAttribute(key,value){this.attrs[key]=String(value);}
  appendChild(item){this.children.push(item);return item;}
  append(...items){this.children.push(...items);}
}
const documentStub={
  createElement:tag=>new Element(tag),
  createElementNS:(_,tag)=>new Element(tag),
  createTextNode:text=>text
};
const elements=node=>typeof node==="string"?[]:[node,...node.children.flatMap(elements)];

test("each existing topology has a distinct finite cabinet cutaway",()=>{
  const before=globalThis.document;
  globalThis.document=documentStub;
  try{
    assert.deepEqual([...cabinetPreviewIds].sort(),Object.keys(topologyDiagrams).sort());
    const drawings=new Set();
    for(const id of cabinetPreviewIds){
      const template=Object.freeze({id,label:topologyDiagrams[id].label});
      const view=renderCabinetPreview(template);
      assert.equal(view.dataset.enclosure,id);
      const [picture,caption]=view.children;
      assert.equal(picture.attrs.role,"img");
      assert.equal(picture.attrs.viewBox,"0 0 600 280");
      assert.match(caption.children[0].textContent,/not to scale/i);
      assert.equal(elements(picture).filter(part=>part.attrs["data-component"]==="driver").length,1,id);
      const shapes=picture.children.filter(child=>!["title","desc","defs"].includes(child.tag));
      const body=JSON.stringify(shapes);
      assert.ok(!/NaN|Infinity|undefined/.test(body),id);
      drawings.add(body);
      for(const piece of elements(picture).filter(n=>n.attrs["data-wall-thickness"]!=null)){
        assert.equal(piece.attrs["data-wall-thickness"],"8",id);
        if(piece.tag==="rect")assert.ok(piece.attrs.width==="8"||piece.attrs.height==="8",id);
      }
      for(const vent of elements(picture).filter(n=>n.attrs["data-component"]==="port")){
        assert.equal(vent.children.filter(n=>n.attrs.height==="8").length,2,id);
      }
      if(/^(?:th1?|front-loaded|rear-loaded|od[12]?|sh[1-4]|ch[1-3]?|ph[1-4])$/.test(id)){
        const profile=elements(picture).find(n=>n.attrs["data-component"]==="joined-cabinet");
        assert.ok(profile,id+" draws joined physical panels");
        assert.ok(!elements(profile).some(n=>n.tag==="rect"),id+" lacks a fictitious outer box");
        assert.ok(elements(profile).some(n=>n.attrs["data-component"]==="shared-partition"),id+" has a shared internal partition");
      }
      const tees=elements(picture).filter(n=>n.attrs["data-component"]==="duct-junction");
      if(id==="sh4"){
        assert.equal(tees.length,1);
        const marker=elements(tees[0]).find(n=>n.tag==="circle");
        assert.equal(marker.attrs.cx,"532","SH4 stub shares the mouth");
      }
      if(id==="ch3")assert.equal(tees.length,2);
      if(/^ph[1-4]$/.test(id))assert.equal(tees.length,1);
      if(id==="passive-radiator"){
        const p=elements(picture).find(n=>n.attrs["data-component"]==="passive-radiator");
        const diaphragm=elements(p).find(n=>n.attrs["data-part"]==="passive-diaphragm");
        assert.match(diaphragm.attrs.d,/M0,-35[\s\S]*0,35/, "passive diaphragm meets both baffle edges");
        assert.equal(elements(p).filter(n=>n.attrs["data-part"]==="mount-flange").length,2);
        assert.ok(elements(picture).some(n=>n.attrs["fill-rule"]==="evenodd"),"outer cabinet has one continuous profile");
        assert.ok(!elements(p).some(n=>["magnet","basket"].includes(n.attrs["data-part"])));
        assert.ok(elements(picture).some(n=>n.tag==="text"&&n.textContent==="Passive radiator"));
        assert.ok(elements(picture).some(n=>n.tag==="text"&&n.textContent==="Powered driver"));
      }
    }
    assert.equal(drawings.size,cabinetPreviewIds.length);
    assert.equal(renderCabinetPreview({id:"unsupported"}),null);
    assert.equal(renderCabinetPreview({id:"__proto__"}),null);
  }finally{
    if(before===undefined)delete globalThis.document;
    else globalThis.document=before;
  }
});
