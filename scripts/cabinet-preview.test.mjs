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
      const shapes=picture.children.filter(child=>child.tag!=="title"&&child.tag!=="desc");
      assert.ok(shapes.every(p=>!(/NaN|Infinity|undefined/.test(JSON.stringify(p)))),id);
      drawings.add(JSON.stringify(shapes));
    }
    assert.equal(drawings.size,cabinetPreviewIds.length);
    assert.equal(renderCabinetPreview({id:"unsupported"}),null);
  }finally{
    if(before===undefined)delete globalThis.document;
    else globalThis.document=before;
  }
});
