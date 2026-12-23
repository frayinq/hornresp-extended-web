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
      if(id==="h_frame"||id==="u_frame"){
        const stock=elements(picture).filter(n=>n.attrs["data-component"]==="joined-direct-stock");
        const driver=elements(picture).find(n=>n.attrs["data-component"]==="driver");
        assert.equal(stock.length,1,id+" uses one outlined silhouette");
        const loops=stock[0].attrs.d.split(" Z").filter(Boolean);
        assert.equal(loops.length,2,"only the driver aperture divides the upper and lower joined stock");
        const bounds=loops.map(d=>{
          const x=[...d.matchAll(/[ML]([\d.]+),/g)].map(m=>Number(m[1]));
          return [Math.min(...x),Math.max(...x)];
        });
        const center=Number(driver.attrs.transform.match(/translate\((\d+) /)[1]);
        if(id==="h_frame"){
          assert.deepEqual(bounds,[[145,423],[145,423]]);
          assert.equal(center,(145+423)/2,"equal duct depths around the central baffle");
        }else{
          assert.deepEqual(bounds,[[145,center+4],[145,center+4]],"the rails end flush with the outer face of the 8-unit baffle");
        }
      }
      const tees=elements(picture).filter(n=>n.attrs["data-component"]==="duct-junction");
      if(/^(?:th1?|front-loaded|rear-loaded|od[12]?)$/.test(id)){
        const air=elements(picture).find(n=>n.tag==="polygon");
        const [tl,tr,br,bl]=air.attrs.points.split(" ").map(p=>p.split(",").map(Number));
        assert.equal(tl[1],tr[1],id+" has a straight top rail");
        assert.equal(bl[1],br[1],id+" has a straight bottom rail");
        assert.equal(tr[0],br[0],id+" is a true square return");
        const dividers=elements(picture)
          .filter(n=>n.attrs["data-component"]==="shared-partition")
          .map(n=>n.attrs.points.split(" ").map(p=>p.split(",").map(Number)))
          .filter(p=>p.length===2&&p[1][0]-p[0][0]>20&&p.some(([,y])=>y>65));
        const slopes=dividers.map(([[a,b],[c,d]])=>(d-b)/(c-a));
        for(const slope of slopes)
          assert.ok(id.endsWith("-loaded")?slope<0:slope>0,id+" flares in its actual direction of travel");
        assert.ok(slopes.every(n=>Math.abs(n-slopes[0])<0.0001),id+" retains a straight flare at its driver cut");
      }
      if(/^sh[1-4]$/.test(id)){
        const profile=elements(picture).find(n=>n.attrs["data-component"]==="joined-cabinet");
        const [,stub]=profile.children.filter(n=>n.tag==="polygon");
        const [a,b,c,d]=stub.attrs.points.split(" ").map(p=>p.split(",").map(Number));
        assert.equal(a[0],d[0],"left stub wall is straight");
        assert.equal(b[0],c[0],"right stub wall is straight");
        assert.equal(c[1],d[1],"stub cap is square");
        assert.ok(!profile.children.some(n=>n.tag==="polyline"&&n.attrs.points===`${a.join(",")} ${b.join(",")}`),"no divider across a stub entrance");
      }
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
