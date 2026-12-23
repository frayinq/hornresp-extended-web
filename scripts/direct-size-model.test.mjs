import {test} from "node:test";
import assert from "node:assert/strict";
import {driverDimensions,setDriverDimension,hornrespDriverDownload,parseHornrespDriver} from "../hornresp-driver-file.js";
import {driverClipboardRecord,applyDriverToRecord} from "../desktop-file-actions.js";
import {renderSchematic} from "../visuals.js";
import {directSizeLayout} from "../direct-size-model.js";

const fixtures={
  sealed:{Vrc:60,Lrc:40},
  "bass-reflex":{Vrc:60,Lrc:40,Ap:100,Lpt:25},
  "passive-radiator":{Vrc:60,Lrc:40,Sp1:350},
  unbaffled:{},infinite_baffle:{},flat_baffle:{baffle_area:1600},
  h_frame:{baffle_area:1600,front_depth:30,rear_depth:25},
  u_frame:{baffle_area:1600,rear_depth:25},
  bp4:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Ap1:100,Lp1:20},
  bp6s:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Ap1:100,Lp1:20,Ap2:70,Lp2:30},
  bp6p:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Ap1:100,Lp1:20,Ap2:70,Lp2:30},
  bp8s:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Vc3:110,Lc3:60,Ap1:100,Lp1:20,Ap2:70,Lp2:30,Ap3:150,Lp3:40},
  bp8p:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Vc3:110,Lc3:60,Ap1:100,Lp1:20,Ap2:70,Lp2:30,Ap3:150,Lp3:40},
  bpa:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Ap1:100,Lp1:20,Ap2:70,Lp2:30,Ap3:150,Lp3:40},
  bpb:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Vc3:110,Lc3:60,Ap1:100,Lp1:20,Ap3:150,Lp3:40},
  bpc:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Vc3:110,Lc3:60,Ap1:100,Lp1:20,Ap2:70,Lp2:30,Ap3:150,Lp3:40},
  dbr:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Ap1:100,Lp1:20,Ap2:70,Lp2:30},
  abc:{Vc1:60,Lc1:40,Vc2:40,Lc2:30,Ap1:100,Lp1:20,Ap2:70,Lp2:30,Ap3:150,Lp3:40}
};
class Element{
  constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.classList={add(){}};}
  setAttribute(k,v){this.attrs[k]=String(v);}
  append(...n){this.children.push(...n);}
  replaceChildren(...n){this.children=n;}
}
const flatten=n=>[n,...n.children.flatMap(flatten)];
function render(id,extra={},units="metric",dimensionsCm={}){
  const values={Sd:350,...fixtures[id],...extra};
  const template={id,label:id,family:"direct",params:Object.entries(values).map(([key,value])=>({key,value})),sections:[]};
  const container=new Element("div");
  const before=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)};
  try{renderSchematic(container,{values,sections:{},hornrespDriver:{dimensionsCm}},template,units);}
  finally{globalThis.document=before;}
  const picture=flatten(container).find(x=>x.tag==="svg");
  assert.ok(picture,id+" renders an SVG");
  return {picture,nodes:flatten(picture),template,values};
}
const expectedPorts={
  "bass-reflex":[["rearport","rearchamber","air"]],
  bp4:[["port1","chamber1","air"]],
  bp6s:[["port1","chamber1","air"],["port2","chamber2","chamber1"]],
  bp6p:[["port1","chamber1","air"],["port2","chamber2","air"]],
  bp8s:[["port1","chamber1","chamber3"],["port2","chamber2","chamber1"],["port3","chamber3","air"]],
  bp8p:[["port1","chamber1","chamber3"],["port2","chamber2","chamber3"],["port3","chamber3","air"]],
  bpa:[["port1","chamber1","air"],["port2","chamber2","air"],["port3","chamber2","chamber1"]],
  bpb:[["port1","chamber1","chamber3"],["port3","chamber3","air"]],
  bpc:[["port1","chamber1","chamber3"],["port2","chamber2","air"],["port3","chamber3","air"]],
  dbr:[["port1","chamber1","chamber2"],["port2","chamber2","air"]],
  abc:[["port1","chamber1","air"],["port2","chamber2","air"],["port3","chamber1","chamber2"]]
};
test("all 18 direct cabinets use finite geometry, true scale and physically mounted components",()=>{
  for(const id of Object.keys(fixtures)){
    const {nodes,values,picture}=render(id);
    const scale=Number(picture.attrs["data-size-scale"]);
    assert.ok(scale>0&&Number.isFinite(scale),id);
    assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(picture)),id);
    const chambers=nodes.filter(x=>x.tag==="rect"&&x.attrs["data-depth-cm"]!==undefined);
    const expectedChambers=Object.keys(values).filter(k=>/^Vc\d+$|^Vrc$/.test(k)).length;
    assert.equal(chambers.length,expectedChambers,id);
    for(const c of chambers){
      const rotated=c.attrs["data-rotated"]==="true";
      assert.ok(Math.abs(Number(c.attrs[rotated?"height":"width"])/scale-Number(c.attrs["data-depth-cm"]))<1e-8,id);
      assert.ok(Math.abs(Number(c.attrs[rotated?"width":"height"])/scale-Number(c.attrs["data-diameter-cm"]))<1e-8,id);
      assert.ok(Number(c.attrs.x)>=0&&Number(c.attrs.y)>=0,id);
    }
    const mounts=nodes.filter(n=>n.attrs["data-mounted-from"]!==undefined);
    const driver=mounts.find(n=>n.attrs["data-component"]==="driver");
    assert.ok(driver,id);assert.ok(+driver.attrs["data-depth-cm"]>0);
    const cParts=chambers.map(n=>n.attrs["data-component"]);
    for(const m of mounts){
      for(const k of ["data-mounted-from","data-mounted-to"])assert.ok(m.attrs[k]==="air"||cParts.includes(m.attrs[k]),id);
      const lo=+m.attrs["data-wall-center"]-m.attrs["data-diameter-cm"]/2,hi=+m.attrs["data-wall-center"]+m.attrs["data-diameter-cm"]/2;
      for(const w of nodes.filter(n=>n.attrs["data-wall-at"]===m.attrs["data-wall-at"]&&n.attrs["data-wall-axis"]===m.attrs["data-wall-axis"]&&n.attrs["data-wall-lo"]!==undefined)){
        assert.ok(+w.attrs["data-wall-hi"]<=lo+1e-8||+w.attrs["data-wall-lo"]>=hi-1e-8,id+" solid wall through aperture");
      }
    }
    const ports=mounts.filter(n=>/port/.test(n.attrs["data-component"])).map(n=>[n.attrs["data-component"],n.attrs["data-mounted-from"],n.attrs["data-mounted-to"]]).sort();
    assert.deepEqual(ports,(expectedPorts[id]??[]).sort(),id);
    if(/^bp/.test(id))assert.deepEqual([driver.attrs["data-mounted-from"],driver.attrs["data-mounted-to"]],["chamber2","chamber1"],id);
    assert.ok(!nodes.some(n=>n.attrs["data-from"]||n.attrs["data-to"]),id+" has no floating topology lines");
  }
});
test("real chamber dimensions and driver outer diameter and depth control physical geometry",()=>{
  const first=render("bp4",{},"metric",{diameter:25,depth:14});
  const second=render("bp4",{Lc1:80},"metric",{diameter:32,depth:20});
  const comp=(r,id)=>r.nodes.find(n=>n.attrs["data-component"]===id);
  const a=comp(first,"chamber1"),b=comp(second,"chamber1");
  assert.equal(+a.attrs["data-depth-cm"],40);assert.equal(+b.attrs["data-depth-cm"],80);
  assert.ok(Math.abs(+b.attrs["data-diameter-cm"]/+a.attrs["data-diameter-cm"]-1/Math.sqrt(2))<1e-10);
  const d1=comp(first,"driver"),d2=comp(second,"driver");
  assert.equal(+d1.attrs["data-diameter-cm"],25);assert.equal(+d1.attrs["data-depth-cm"],14);
  assert.equal(+d2.attrs["data-diameter-cm"],32);assert.equal(+d2.attrs["data-depth-cm"],20);
  assert.notEqual(d1.children[0].attrs.points,d2.children[0].attrs.points);
  assert.ok(!render("bp6p",{Ap2:0,Lp2:0}).nodes.some(n=>n.attrs["data-component"]==="port2"));
  assert.ok(render("bp8p",{},"imperial").picture.attrs["data-size-scale"]);
});
test("driver size metadata survives saved driver copying, without modifying stock driver TXT",()=>{
  const state={id:"bp4",values:{Sd:350,Re:6,Le:1,Mmd:100,Cms:.0003,Bl:15,Rms:2},sections:{}};
  setDriverDimension(state,"diameter",30);setDriverDimension(state,"depth",18);
  assert.deepEqual(driverDimensions(state),{diameter:30,depth:18});
  assert.deepEqual(driverDimensions(applyDriverToRecord(state,driverClipboardRecord(state))),{diameter:30,depth:18});
  assert.deepEqual(driverDimensions(parseHornrespDriver(hornrespDriverDownload(state,"Test").text)),{});
  setDriverDimension(state,"depth",null);assert.deepEqual(driverDimensions(state),{diameter:30});
});

test("shallower third-chamber designs rotate the rear chamber to fit its actual driver",()=>{
  const r=render("bpb",{Vc1:80,Lc1:80,Vc2:60,Lc2:20,Vc3:120,Lc3:60,Ap1:400,Lp1:10,Ap3:500,Lp3:20});
  const c=r.nodes.find(n=>n.attrs["data-component"]==="chamber2");
  assert.equal(c.attrs["data-rotated"],"true");
  assert.equal(+c.attrs["data-depth-cm"],20);
  const d=r.nodes.find(n=>n.attrs["data-component"]==="driver");
  const wallPos=+d.attrs["data-wall-center"],scale=+r.picture.attrs["data-size-scale"];
  assert.ok(wallPos-Number(d.attrs["data-diameter-cm"])/2>=-Number(c.attrs.width)/scale-1e-8);
  assert.ok(wallPos+Number(d.attrs["data-diameter-cm"])/2<=1e-8);
});
