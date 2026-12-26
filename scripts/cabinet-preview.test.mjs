import assert from "node:assert/strict";
import { test } from "node:test";
import { cabinetPreviewIds, renderCabinetPreview, foldedStations } from "../cabinet-preview.js";
import { getTopologyDiagram, hasRearChamber, topologyDiagrams } from "../topology-diagram-data.js";
import { renderTopologyDiagram } from "../topology-diagram.js";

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
      assert.match(picture.children[1].textContent,/not to scale/i); // accessible, not a visible boilerplate caption
      assert.equal(typeof caption.children[0],"string");
      assert.doesNotMatch(caption.children[0],/not to scale/i);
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

test("offset and stubbed cabinet and topology previews agree on the optional rear chamber",()=>{
  const before=globalThis.document;
  globalThis.document=documentStub;
  try{
    for(const id of ["od","od1","od2","sh1","sh2","sh3","sh4"]){
      const keyValues={rear_kind:"lined",Vrc:10,Lrc:15};
      const template={id,params:Object.entries(keyValues).map(([key,value])=>({key,value}))};
      const enabled={values:keyValues};
      const disabled={values:{...keyValues,rear_kind:"none"}};
      const zero={values:{...keyValues,Vrc:0,Lrc:0}};
      assert.equal(hasRearChamber(template),true,id);
      assert.equal(hasRearChamber(template,disabled),false,id);
      assert.equal(hasRearChamber(template,zero),false,id);
      const on=getTopologyDiagram(template,enabled),off=getTopologyDiagram(template,disabled);
      assert.equal(on.nodes.filter(n=>n.id==="rear"&&n.kind==="chamber").length,1,id);
      assert.ok(on.edges.some(e=>e.from==="d"&&e.to==="rear"),id);
      assert.ok(!off.nodes.some(n=>n.id==="rear"),id);
      assert.deepEqual(off.edges,topologyDiagrams[id].edges,id+" retains the original horn connections");
      assert.equal(on.edges.length,off.edges.length+1,id);
      assert.ok(on.nodes.some(n=>n.kind==="closed"),id+" retains its closed horn branch");
      assert.equal(getTopologyDiagram(template,enabled),on,id+" stable render cache");
      assert.equal(getTopologyDiagram(template,zero),off,id+" zero dimensions disable the chamber");
      for(const diagram of [on,off]){
        const rendered=elements(renderTopologyDiagram(diagram));
        const root=rendered.find(n=>n.tag==="svg");
        const [, , width,height]=root.attrs.viewBox.split(" ").map(Number);
        for(const node of rendered.filter(n=>n.attrs["data-label-box"])){
          const [l,t,r,b]=node.attrs["data-label-box"].split(" ").map(Number);
          assert.ok(l>=0&&t>=0&&r<=width&&b<=height,id+" topology labels stay inside the figure");
        }
        assert.equal(rendered.filter(n=>n.attrs["data-node"]==="rear").length,diagram===on?1:0,id);
      }
      const cabinetOn=elements(renderCabinetPreview(template,enabled));
      const cabinetOff=elements(renderCabinetPreview(template,disabled));
      assert.equal(cabinetOn.filter(n=>n.tag==="polygon").length,cabinetOff.filter(n=>n.tag==="polygon").length+1,id+" draws one extra chamber");
      assert.equal(cabinetOn.filter(n=>n.tag==="polyline").length,cabinetOff.filter(n=>n.tag==="polyline").length+2,id+" only adds the chamber walls");
      assert.equal(cabinetOn.find(n=>n.attrs["data-component"]==="driver").attrs.transform,
        cabinetOff.find(n=>n.attrs["data-component"]==="driver").attrs.transform,id+" preserves the driver position");
      assert.match(cabinetOn.find(n=>n.tag==="desc").textContent,/Rear chamber enabled/);
      assert.match(cabinetOff.find(n=>n.tag==="desc").textContent,/Rear chamber disabled/);
    }
  } finally {
    if(before===undefined)delete globalThis.document;
    else globalThis.document=before;
  }
});

test("folded tapped horn moves the driver and draws the actual selected station boundaries",()=>{
 const previous=globalThis.document;globalThis.document=documentStub;
 try{
  for(const [n,taps] of [[3,[2,3]],[7,[2,6]],[7,[3,7]],[256,[2,255]]]){
    const points=foldedStations(n,taps),selected=points.filter(p=>p.tap);
    assert.equal(points.length,n+1);assert.equal(selected.length,2);assert.notEqual(selected[0].first,selected[1].first);assert.ok(Math.abs(selected[0].x-selected[1].x)<1e-8);
  }
  const draw=(n,taps)=>elements(renderCabinetPreview({id:"th"},{values:{rear_kind:"none",Vtc:0,Atc:0},sections:{main:Array.from({length:n},()=>({profile:"Con"}))},taps}));
  const a=draw(5,[2,4]),b=draw(7,[3,7]);
  assert.equal(a.filter(n=>n.attrs["data-segment-station"]).length,4);assert.equal(b.filter(n=>n.attrs["data-segment-station"]).length,6);
  assert.ok(a.some(n=>n.attrs["aria-label"]==="S2 · driver tap"));assert.ok(b.some(n=>n.attrs["aria-label"]==="S7 · driver tap"));
  assert.notEqual(a.find(n=>n.attrs["data-component"]==="driver").attrs.transform,b.find(n=>n.attrs["data-component"]==="driver").attrs.transform);
  assert.ok(a.some(n=>n.attrs["stroke-dasharray"]==="4 4"));
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
