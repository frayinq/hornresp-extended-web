import {test} from "node:test";
import assert from "node:assert/strict";
import {driverDimensions,setDriverDimension,hornrespDriverDownload,parseHornrespDriver} from "../hornresp-driver-file.js";
import {driverClipboardRecord,applyDriverToRecord} from "../desktop-file-actions.js";
import {renderSchematic} from "../visuals.js";
import {directSizeLayout,pathCandidates,forwardMouthClearance} from "../direct-size-model.js";
import {drawOffsetBandpassProjection} from "../offset-bandpass-projection.js";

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
  removeAttribute(k){delete this.attrs[k];}
  append(...n){this.children.push(...n);}
  replaceChildren(...n){this.children=n;}
}
const flatten=n=>[n,...n.children.flatMap(flatten)];
function render(id,extra={},units="metric",dimensionsCm={},options={}){
  const values={Sd:350,...fixtures[id],...extra};
  const template={id,label:id,family:"direct",params:Object.entries(values).map(([key,value])=>({key,value})),sections:[]};
  const container=new Element("div");
  const before=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)};
  try{renderSchematic(container,{values,sections:{},hornrespDriver:{dimensionsCm}},template,units,options);}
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
      assert.ok(Math.abs(Number(c.attrs[rotated?"width":"height"])/scale-Number(c.attrs["data-section-height-cm"]))<1e-8,id);
      assert.ok(Number(c.attrs.x)>=0&&Number(c.attrs.y)>=0,id);
    }
    const mounts=nodes.filter(n=>n.attrs["data-mounted-from"]!==undefined);
    const driver=mounts.find(n=>n.attrs["data-component"]==="driver");
    assert.ok(driver,id);assert.ok(+driver.attrs["data-depth-cm"]>0);
    const cParts=chambers.map(n=>n.attrs["data-component"]);
    for(const m of mounts){
      for(const k of ["data-mounted-from","data-mounted-to"])assert.ok(m.attrs[k]==="air"||cParts.includes(m.attrs[k]),id);
      if(m.attrs["data-aperture-fits"]==="false"||m.attrs["data-component"]?.startsWith('port')&&m.attrs["data-route-fits"]==='false')continue;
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
  const cone1=flatten(d1).find(n=>n.attrs["data-driver-detail"]==="cone"),cone2=flatten(d2).find(n=>n.attrs["data-driver-detail"]==="cone");
  assert.ok(cone1&&cone2);assert.notEqual(cone1.attrs.d,cone2.attrs.d);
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

test("series bandpass chamber edits keep dimensions and honest aperture state",()=>{
  const dims={diameter:38.1,depth:17};
  const mounts=(r)=>r.nodes.filter(n=>n.attrs["data-mounted-from"]!==undefined);
  const seed={Vc1:125,Lc1:45,Ap1:250,Lp1:38.4,Vc2:50,Lc2:18,Ap2:300,Lp2:44.7,Sd:731.1};
  const start=render("bp6s",seed,"metric",dims);
  // 17cm motor inside 18cm rear box leaves less than the assumed rear margin.
  assert.ok(mounts(start).some(n=>n.attrs["data-component"]==="driver"&&n.attrs["data-depth-fits"]==="false"));
  for(const Vc1 of [30,60,100,125,175])for(const Vc2 of [10,20,30,40,50,75,125]){
    const r=render("bp6s",{...seed,Vc1,Vc2},"metric",dims);
    assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(r.picture)));
    const scale=+r.picture.attrs["data-size-scale"];
    if(r.picture.attrs['data-connected-projection']==='true'){
      assert.equal(r.picture.attrs['data-size-scale'],undefined);
      for(const c of r.nodes.filter(n=>n.attrs['data-volume-litres'])){const i=c.attrs['data-component'].slice(-1);assert.equal(+c.attrs['data-volume-litres'],r.values['Vc'+i]);assert.equal(+c.attrs['data-depth-cm'],r.values['Lc'+i]);}
      assert.ok(mounts(r).every(m=>m.attrs['data-route-fits']==='false'));continue;
    }
    for(const c of r.nodes.filter(n=>n.tag==="rect"&&n.attrs["data-volume-litres"])){
      const rotated=c.attrs["data-rotated"]==="true";
      const depth=+c.attrs["data-depth-cm"],span=+c.attrs["data-section-height-cm"];
      assert.ok(Math.abs((rotated?+c.attrs.height:+c.attrs.width)/scale-depth)<1e-7);
      assert.ok(Math.abs((rotated?+c.attrs.width:+c.attrs.height)/scale-span)<1e-7);
      const volume=+(c.attrs["data-gross-volume-litres"]??c.attrs["data-volume-litres"]);
      if(r.picture.attrs["data-cabinet-assumption"]==="rectangular"){
        assert.ok(Math.abs(span*Number(c.attrs["data-section-width-cm"])*depth/1000-volume)<1e-7);
      }else assert.ok(Math.abs(Math.PI*(span/2)**2*depth/1000-volume)<1e-7);
    }
    for(const m of mounts(r)){
      assert.equal(m.attrs["data-aperture-fits"]==="false"||m.attrs["data-depth-fits"]==="false"||m.attrs["data-route-fits"]==="false",m.attrs.class==="hr-direct-mount-unfitted");
      if(m.attrs["data-aperture-fits"]==="false"||m.attrs["data-component"]?.startsWith('port')&&m.attrs["data-route-fits"]==='false')continue;
      const lo=+m.attrs["data-wall-center"]-m.attrs["data-diameter-cm"]/2,hi=+m.attrs["data-wall-center"]+m.attrs["data-diameter-cm"]/2;
      assert.ok(r.nodes.filter(n=>n.attrs["data-wall-at"]===m.attrs["data-wall-at"]&&n.attrs["data-wall-axis"]===m.attrs["data-wall-axis"]&&n.attrs["data-wall-lo"]!==undefined)
        .every(w=>+w.attrs["data-wall-hi"]<=lo+1e-8||+w.attrs["data-wall-lo"]>=hi-1e-8));
    }
  }
  const rectangle=render("bp6s",{...seed,Vc1:60,Vc2:60,Lc1:25,Lc2:25},"metric",dims);
  assert.ok(rectangle.picture.attrs["data-cabinet-assumption"]==="rectangular"||rectangle.picture.attrs["data-connected-projection"]==="true");
  // The old renderer called this valid despite obstructed duct mouths.
  assert.ok(mounts(rectangle).some(n=>n.attrs["data-route-fits"]==="false"));
  const impossible=render("bp6s",{...seed,Vc2:10},"metric",dims);
  assert.ok(mounts(impossible).some(n=>["hr-direct-mount-unfitted","hr-direct-mount-projected"].includes(n.attrs.class)));
});

test("series-tuned driver and ducts have correct acoustic endpoints without intersecting valid bodies",()=>{
  for(const Vc1 of [60,90,125,180])for(const Vc2 of [30,40,50,75,100]){
    const r=render("bp6s",{Vc1,Lc1:45,Ap1:250,Lp1:38.4,Vc2,Lc2:18,Ap2:300,Lp2:44.7,Sd:731.1},"metric",{diameter:38.1,depth:17});
    const mounts=r.nodes.filter(n=>n.attrs["data-mounted-from"]!==undefined);
    const endpoints=Object.fromEntries(mounts.map(m=>[m.attrs["data-component"],[m.attrs["data-mounted-from"],m.attrs["data-mounted-to"]]]));
    assert.deepEqual(endpoints,{driver:["chamber2","chamber1"],port2:["chamber2","chamber1"],port1:["chamber1","air"]});
    const box=m=>{
      const p=+m.attrs["data-wall-at"],s=+m.attrs["data-mount-direction"],b=+m.attrs["data-port-back-cm"],f=+m.attrs["data-port-forward-cm"];
      const n=[Math.min(p+s*b,p-s*f),Math.max(p+s*b,p-s*f)],c=+m.attrs["data-wall-center"],d=+m.attrs["data-diameter-cm"]/2,t=[c-d,c+d];
      return m.attrs["data-wall-axis"]==="x"?[n,t]:[t,n];
    };
    const valid=mounts.filter(m=>!m.attrs.class);
    for(const [i,m] of valid.entries())for(const n of valid.slice(i+1)){
      const footprints=m=>m.attrs["data-footprint-cm"]?JSON.parse(m.attrs["data-footprint-cm"]).map(b=>[[b.x0,b.x1],[b.y0,b.y1]]):[box(m)];
      for(const a of footprints(m))for(const b of footprints(n)){
      assert.ok([0,1].some(axis=>Math.min(a[axis][1],b[axis][1])-Math.max(a[axis][0],b[axis][0])<1e-8),`Vc1=${Vc1}, Vc2=${Vc2}: ${m.attrs["data-component"]} overlaps ${n.attrs["data-component"]}`);
      }
    }
  }
});


test("auto-fitted BP6S keeps equal rectangular cross sections and exact acoustic volumes without changing modeled depths",()=>{
  const source={Vc1:125,Lc1:45,Ap1:250,Lp1:38.4,Vc2:50,Lc2:18,Ap2:300,Lp2:44.7,Sd:731.1};
  let fits=0,folds=0,blocked=0;
  for(const Vc1 of [30,60,90,125,150,220])for(const Vc2 of [10,30,50,80,125,200]){
    const inputs={...source,Vc1,Vc2};
    const r=render("bp6s",inputs,"metric",{diameter:38.1,depth:17},{autoLayout:true});
    assert.equal(r.picture.attrs["data-preview-auto-layout"],"true");
    const chambers=r.nodes.filter(n=>n.tag==="rect"&&n.attrs["data-volume-litres"]);
    assert.equal(chambers.length,2);assert.equal(chambers[0].attrs["data-section-height-cm"],chambers[1].attrs["data-section-height-cm"]);
    for(const c of chambers){const idx=c.attrs["data-component"].slice(-1);assert.equal(+c.attrs["data-entered-depth-cm"],inputs["Lc"+idx]);assert.equal(+c.attrs["data-volume-litres"],inputs["Vc"+idx]);assert.ok(Math.abs(+c.attrs["data-depth-cm"]*+c.attrs["data-section-width-cm"]*+c.attrs["data-section-height-cm"]/1000-+(c.attrs["data-gross-volume-litres"]??c.attrs["data-volume-litres"]))<1e-8);}
    assert.equal(inputs.Lc1,45);assert.equal(inputs.Lc2,18);
    const mounts=r.nodes.filter(n=>n.attrs["data-mounted-from"]!==undefined);
    const ports=mounts.filter(n=>n.attrs["data-component"].startsWith("port"));
    if(ports.every(n=>n.attrs["data-centerline-cm"])){fits++;for(const p of ports){const points=JSON.parse(p.attrs["data-centerline-cm"]),length=points.slice(1).reduce((l,b,i)=>l+Math.abs(b[0]-points[i][0])+Math.abs(b[1]-points[i][1]),0);assert.ok(Math.abs(length-+p.attrs["data-depth-cm"])<1e-7);assert.ok(+p.attrs["data-bends"]<=2);folds+=+p.attrs["data-bends"];}}
    else{blocked++;assert.ok(ports.some(n=>n.attrs["data-route-fits"]==="false"));}
  }
  assert.ok(fits>=12,{fits,blocked});assert.ok(folds>0);assert.ok(blocked>0);
  const real=render("bp6s",source,"metric",{diameter:39.4,depth:29.4},{autoLayout:true});
  assert.ok(real.nodes.some(n=>n.attrs["data-component"]==="driver"&&n.attrs["data-depth-fits"]==="false"));
});


test("perimeter port rails share one actual enclosure wall and driver half-diameter corridors stay clear",()=>{
  const r=render("bp6s",{Vc1:110,Vc2:90,Lc1:45,Lc2:18,Ap1:250,Lp1:38.4,Ap2:300,Lp2:44.7,Sd:731.1,Xmax:30},"metric",{},{autoLayout:true});
  const mounts=r.nodes.filter(n=>n.attrs["data-mounted-from"]!==undefined);
  const driver=mounts.find(m=>m.attrs["data-component"]==="driver"),ports=mounts.filter(m=>m.attrs["data-component"].startsWith("port"));
  assert.ok(mounts.every(m=>m.attrs["data-route-fits"]==="true"&&m.attrs["data-depth-fits"]==="true"));
  const d=+driver.attrs["data-diameter-cm"],front=+driver.attrs["data-front-clearance-cm"],rear=+driver.attrs["data-rear-clearance-cm"];
  assert.equal(front,d/2);assert.equal(rear,d/2);
  const cx=+driver.attrs["data-wall-at"],cy=+driver.attrs["data-wall-center"],depth=+driver.attrs["data-depth-cm"];
  const reserve={x0:cx-depth-rear,x1:cx+front,y0:cy-d/2,y1:cy+d/2};
  for(const p of ports){
    for(const b of JSON.parse(p.attrs["data-footprint-cm"]))assert.ok(Math.min(b.x1,reserve.x1)<=Math.max(b.x0,reserve.x0)+1e-8||Math.min(b.y1,reserve.y1)<=Math.max(b.y0,reserve.y0)+1e-8);
  }
  assert.ok(ports.some(p=>+p.attrs["data-shared-wall-rails"]>0),"at least one validated rail is shared");
  // No rendered standalone duct rail coincides with any outer/shared board
  // interval. The common board is the single line defining both cavities.
  const boards=r.nodes.filter(n=>n.attrs["data-wall-axis"]&&n.attrs["data-wall-lo"]!==undefined);
  const rails=r.nodes.filter(n=>n.attrs["data-duct-rail"]==="true");
  for(const a of rails)for(const b of boards){const vert=Math.abs(+a.attrs.x1-+a.attrs.x2)<1e-7;
    if(vert!== (b.attrs["data-wall-axis"]==="x"))continue;
    const fixed=vert?"x1":"y1",lo=vert?"y1":"x1",hi=vert?"y2":"x2";
    if(Math.abs(+a.attrs[fixed]-+b.attrs[fixed])<1e-7)assert.ok(Math.min(Math.max(+a.attrs[lo],+a.attrs[hi]),Math.max(+b.attrs[lo],+b.attrs[hi]))-Math.max(Math.min(+a.attrs[lo],+a.attrs[hi]),Math.min(+b.attrs[lo],+b.attrs[hi]))<=1e-7);
  }
});
test("every native small duct has an identifier and free chamber IDs prioritize the true center",()=>{
  for(const id of ["bp6s","bpa","dbr"]){
    const extra={Vc1:80,Lc1:80,Ap1:400,Lp1:10,Vc2:60,Lc2:20,Ap2:100,Lp2:20,...(id==="bpa"?{Ap3:500,Lp3:20}:{})};
    const {nodes}=render(id,extra);
    for(const n of expectedPorts[id]){
      const label=nodes.find(x=>x.attrs["data-label-for"]===n[0]);assert.ok(label,id+" "+n[0]);
      assert.ok(["center","nearest-segment","leader"].includes(label.attrs["data-label-placement"]));
    }
    for(const chamber of nodes.filter(x=>x.tag==="rect"&&x.attrs["data-volume-litres"]!==undefined)){
      const label=nodes.find(n=>n.attrs["data-label-for"]===chamber.attrs["data-component"]);assert.ok(label);
      if(label.attrs["data-label-placement"]==="center"){
        assert.ok(Math.abs(+label.attrs.x-(+chamber.attrs.x + +chamber.attrs.width/2))<.001);
        assert.ok(Math.abs(+label.attrs.y-(+chamber.attrs.y + +chamber.attrs.height/2))<.001);
      }
    }
  }
});

test("BP4/BP6S/BP6P offset changes actually reassemble both chambers at one shared driver tap",()=>{
 for(const id of ["bp4","bp6s","bp6p"]){
  const zero=render(id,{Lo1:0,Lo2:0}),a=render(id,{Lo1:4,Lo2:3}),b=render(id,{Lo1:10,Lo2:7.5});
  assert.equal(zero.picture.attrs['data-offset-assembly'],undefined);
  assert.ok(['fitted','projected'].includes(a.picture.attrs['data-offset-assembly']));
  assert.ok(!a.nodes.some(n=>n.attrs['data-acoustic-offset']));
  const ch=(r,i)=>r.nodes.find(n=>n.attrs['data-component']==='chamber'+i),driver=r=>r.nodes.find(n=>n.attrs['data-component']==='driver');
  assert.equal(a.nodes.filter(n=>n.attrs['data-component']==='driver').length,1);
  assert.equal(b.nodes.filter(n=>n.attrs['data-component']==='driver').length,1);
  for(const i of [1,2]){
   const depth=a.values['Lc'+i],reverse=id==='bp6p'&&i===2,near=reverse?depth*.25:depth*.75;
   const old=ch(a,i),next=ch(b,i);assert.ok(old&&next);
   assert.equal(+next.attrs['data-modeled-near-depth-cm'],near);
   assert.equal(+next.attrs['data-depth-cm'],depth);assert.equal(+next.attrs['data-volume-litres'],b.values['Vc'+i]);
   assert.equal(+next.attrs['data-shared-source-axis-cm'],0);
   assert.notEqual(JSON.stringify([old.attrs.x,old.attrs.y,old.attrs.width,old.attrs.height]),JSON.stringify([next.attrs.x,next.attrs.y,next.attrs.width,next.attrs.height]),id+' actual chamber reassembly');
  }
  const ports=r=>r.nodes.filter(n=>n.attrs['data-component']==='port1'||n.attrs['data-component']==='port2');
  assert.equal(ports(b).length,id==='bp4'?1:2);
  for(const p of ports(b)){const i=p.attrs['data-component'].slice(4);assert.equal(+p.attrs['data-depth-cm'],b.values['Lp'+i]);if(p.attrs['data-actual-area-cm2'])assert.equal(+p.attrs['data-actual-area-cm2'],b.values['Ap'+i]);}
  assert.ok(driver(b));
  if(b.picture.attrs['data-offset-assembly']==='projected')assert.equal(b.picture.attrs['data-size-scale'],undefined);
 }
});
test("large valid offset chambers can mount actual-size driver at the native planes with a real scale",()=>{
 const r=render('bp6s',{Vc1:200,Lc1:80,Vc2:200,Lc2:80,Lo1:35,Lo2:40,Ap1:45,Lp1:25,Ap2:45,Lp2:25,Sd:220},'metric',{diameter:21,depth:10});
 assert.equal(r.picture.attrs['data-offset-assembly'],'fitted');assert.ok(+r.picture.attrs['data-size-scale']>0);
 const driver=r.nodes.find(n=>n.attrs['data-component']==='driver');assert.equal(driver.attrs['data-wall-axis'],'y');assert.equal(+driver.attrs['data-wall-center'],0);
 const scale=+r.picture.attrs['data-size-scale'],planes=[];
 for(const [i,v] of [[1,45],[2,40]]){const c=r.nodes.find(n=>n.attrs['data-component']==='chamber'+i);assert.equal(+c.attrs['data-modeled-near-depth-cm'],v);assert.ok(Math.abs(+c.attrs.width/scale-80)<1e-7);planes.push(c.attrs['data-native-first-end']==='low'?+c.attrs.x+v*scale:+c.attrs.x+ +c.attrs.width-v*scale);}
 assert.ok(Math.abs(planes[0]-planes[1])<1e-7,'both actual rendered source planes aligned');
 assert.ok(r.nodes.filter(n=>n.attrs['data-component']?.startsWith('port')).every(p=>p.attrs['data-route-fits']==='true'));
});
test("all four three-chamber cases show true varying end-section width on a common scale",()=>{
 for(const id of ["bp8s","bp8p","bpb","bpc"]){
  const a=render(id,{Vc3:120}),b=render(id,{Vc3:162});
  for(const r of [a,b]){
   const sections=r.nodes.filter(n=>n.attrs["data-chamber-end-section"]);
   assert.equal(sections.length,3,id);
   assert.equal(new Set(sections.map(n=>n.attrs["data-section-scale"])).size,1,id);
   for(const g of sections){
    const c=r.nodes.find(n=>n.attrs["data-component"]===g.attrs["data-chamber-end-section"]),w=+g.attrs["data-section-width-cm"],h=+g.attrs["data-section-height-cm"],s=+g.attrs["data-section-scale"];
    assert.equal(w,+c.attrs["data-section-width-cm"]);assert.equal(h,+c.attrs["data-section-height-cm"]);
    const shape=g.children[0];
    assert.ok(Math.abs((shape.tag==="rect"?+shape.attrs.width:2*+shape.attrs.rx)/s-w)<1e-8,id);
    assert.ok(Math.abs((shape.tag==="rect"?+shape.attrs.height:2*+shape.attrs.ry)/s-h)<1e-8,id);
   }
  }
  const shape=r=>r.nodes.find(n=>n.attrs["data-chamber-end-section"]==="chamber3").children[0].attrs;
  assert.notDeepEqual(shape(a),shape(b),id+" responsive third chamber end section");
 }
});

 test("folded route ranking values exact perimeter contact on every leg, including after a bend",()=>{
  const room={x:0,y:0,w:40,h:40};
  const routes=pathCandidates([40,5],[-1,0],50,5,room,[]);assert.ok(routes.length);const best=routes[0];
  assert.equal(best.bends,1);assert.ok(Math.abs(best.contact-1)<1e-9);
  assert.deepEqual(best.points,[[40,5],[5,5],[5,20]]);
  assert.ok(Math.abs(best.length-50)<1e-6);
 });

 test('directional mouth clearance rejects near-wall straight termination and preserves length after a necessary wall turn',()=>{
  const room={x:0,y:0,w:35,h:40};const routes=pathCandidates([0,5],[1,0],30,5,room,[]);assert.ok(routes.length);assert.ok(!routes.some(r=>r.bends===0));const chosen=routes[0];assert.ok(chosen.bends>=1);assert.equal(chosen.length,30);assert.ok(chosen.mouthClearance>=10-1e-8);
  const roomy={x:0,y:0,w:60,h:40},straight=pathCandidates([0,5],[1,0],30,5,roomy,[])[0];assert.equal(straight.bends,0);assert.equal(straight.mouthClearance,30);
  const barrier={x0:37,x1:40,y0:0,y1:12};assert.equal(forwardMouthClearance([30,5],[1,0],5,roomy,[barrier]),7);
  const side={x0:37,x1:40,y0:10,y1:20};assert.equal(forwardMouthClearance([30,5],[1,0],5,roomy,[side]),30);
 });
 test('every claimed usable routed mouth meets the selected bore-relative clearance on both termini',()=>{
  for(const factor of [.75,1.5])for(const id of Object.keys(fixtures)){const r=render(id,{},'metric',{}, {routing:{mouthClearance:factor}});for(const m of r.nodes.filter(n=>n.attrs['data-component']?.startsWith('port')||n.attrs['data-component']==='rearport')){if(m.attrs['data-route-fits']!=='true'||!m.attrs['data-centerline-cm'])continue;const required=+m.attrs['data-diameter-cm']*factor;assert.ok(+m.attrs['data-forward-mouth-clearance-cm']>=required-1e-6,id+' '+m.attrs['data-component']);assert.ok(+m.attrs['data-mouth-clearance-ratio']>=factor-1e-6);if(m.attrs['data-external-port']==='true'){assert.equal(+m.attrs['data-bends'],0,id+' straight exterior');assert.equal(JSON.parse(m.attrs['data-centerline-cm']).length,2);}assert.ok(+m.attrs['data-mouth-clearance-from-cm']>=required-1e-6,id+' from mouth');if(m.attrs['data-mounted-to']!=='air')assert.ok(+m.attrs['data-mouth-clearance-to-cm']>=required-1e-6,id+' to mouth');}}
 });
 test('optional Compact cabinet aligns native BP6S/BP6P rectangles without changing modeled depth/volume or claiming false fit',()=>{
  const values={Vc1:80,Lc1:80,Vc2:60,Lc2:20,Ap1:400,Lp1:10,Ap2:300,Lp2:20};
  const waste=r=>{const cs=r.nodes.filter(n=>n.attrs['data-volume-litres']);const l=Math.min(...cs.map(c=>+c.attrs.x)),right=Math.max(...cs.map(c=>+c.attrs.x+ +c.attrs.width)),t=Math.min(...cs.map(c=>+c.attrs.y)),b=Math.max(...cs.map(c=>+c.attrs.y+ +c.attrs.height));return 1-cs.reduce((a,c)=>a+(+c.attrs.width)*(+c.attrs.height),0)/((right-l)*(b-t));};
  for(const id of ['bp6s','bp6p']){const free=render(id,values,'metric',{}, {routing:{mouthClearance:.75}}),compact=render(id,values,'metric',{}, {compactCabinet:true,routing:{mouthClearance:.75}});assert.equal(free.picture.attrs['data-compact-cabinet'],undefined);assert.equal(compact.picture.attrs['data-compact-cabinet'],'true');assert.ok(waste(compact)<1e-6,id+' aligned rectangle');assert.ok(waste(free)>=waste(compact)-1e-6,id+' compact never worsens the outline');
   const s=+compact.picture.attrs['data-size-scale'];for(const c of compact.nodes.filter(n=>n.attrs['data-volume-litres'])){const i=c.attrs['data-component'].slice(-1);assert.equal(+c.attrs['data-volume-litres'],values['Vc'+i]);assert.ok(Math.abs((c.attrs['data-rotated']==='true'?+c.attrs.height:+c.attrs.width)/s-values['Lc'+i])<1e-7);}
   assert.ok(compact.nodes.filter(n=>n.attrs['data-component']?.startsWith('port')).every(n=>n.attrs['data-route-fits']==='true'));
   assert.equal(compact.nodes.find(n=>n.attrs['data-component']==='driver').attrs['data-depth-fits'],free.nodes.find(n=>n.attrs['data-component']==='driver').attrs['data-depth-fits']);
  }
 });

test('failed-fit zero-offset BP6S projection responds visibly to both chamber volumes and actual modeled axial depths',()=>{
 const base={Vc1:125,Lc1:45,Vc2:50,Lc2:18,Ap1:250,Lp1:38.4,Ap2:300,Lp2:44.7,Sd:731.1};
 const s=render('bp6s',base,'metric',{diameter:38.1,depth:17}),shape=(r,i)=>{const c=r.nodes.find(n=>n.attrs['data-component']==='chamber'+i);return [c.attrs.x,c.attrs.y,c.attrs.width,c.attrs.height];};
 for(const i of [1,2])for(const k of ['Vc','Lc']){const t=render('bp6s',{...base,[k+i]:base[k+i]*1.35},'metric',{diameter:38.1,depth:17});assert.notDeepEqual(shape(s,i),shape(t,i),k+i+' actual geometry changes even at failed physical fit');}
});

test('compact two-chamber end sections reveal volume changes perpendicular to the aligned side',()=>{
 const values={Vc1:80,Lc1:80,Vc2:60,Lc2:20,Ap1:400,Lp1:10,Ap2:300,Lp2:20};
 for(const id of ['bp6s','bp6p','dbr']){const a=render(id,values,'metric',{}, {compactCabinet:true,routing:{mouthClearance:.75}}),b=render(id,{...values,Vc2:81},'metric',{}, {compactCabinet:true,routing:{mouthClearance:.75}});
  for(const r of [a,b]){if(r.picture.attrs['data-compact-cabinet']!=='true'||r.picture.attrs['data-connected-projection']==='true')continue;const end=r.nodes.filter(n=>n.attrs['data-chamber-end-section']);assert.equal(end.length,2,id+' real end sections');for(const n of end){const c=r.nodes.find(c=>c.attrs['data-component']===n.attrs['data-chamber-end-section']);assert.ok(Math.abs(+n.attrs['data-section-width-cm']-+c.attrs['data-section-width-cm'])<1e-7);}}
  const shape=r=>r.nodes.filter(n=>n.attrs['data-chamber-end-section']).map(n=>n.children[0]?.attrs);assert.notDeepEqual(shape(a),shape(b),id+' changed actual perpendicular width shape');
 }
});

test("mixed zero/nonzero offsets take direct connected projection, never a fabricated zero-source fit",()=>{
 for(const id of ["bp4","bp6s","bp6p"]){
   const state={Vc1:200,Lc1:80,Vc2:200,Lc2:80,Lo1:0,Lo2:40,Ap1:45,Lp1:25,Ap2:45,Lp2:25,Sd:220};
   const current=render(id,state,"metric",{diameter:21,depth:10},{compactCabinet:true,autoLayout:true});
   assert.equal(current.picture.attrs["data-offset-assembly"],"projected",id);
   assert.equal(current.picture.attrs["data-size-scale"],undefined,id);
   const rooms=current.nodes.filter(n=>/^chamber[12]$/.test(n.attrs["data-component"]||""));
   assert.equal(rooms.length,2,id);
   assert.deepEqual(rooms.map(n=>+n.attrs["data-modeled-near-depth-cm"]),[80,40],id);
   assert.ok(current.nodes.some(n=>n.attrs["data-component"]==="driver"),id);
 }
});

test("zero/nonzero transitions discard incompatible cached fit hints but preserve current native geometry",()=>{
 const fixture={Vc1:200,Lc1:80,Vc2:200,Lc2:80,Ap1:45,Lp1:25,Ap2:45,Lp2:25,Sd:220};
 const options={compactCabinet:true,autoLayout:true,layoutKey:"offset-transition-regression"};
 for(const [x,y] of [[35,40],[0,40],[25,40],[25,25],[50,25],[50,50],[0,50],[0,0]]){
   const r=render("bp6s",{...fixture,Lo1:x,Lo2:y},"metric",{diameter:21,depth:10},options);
   assert.equal(r.nodes.filter(n=>n.attrs["data-component"]==="driver").length,1);
   for(const id of ["chamber1","chamber2"])assert.equal(+r.nodes.find(n=>n.attrs["data-component"]===id).attrs["data-volume-litres"],200);
   const mode=r.picture.attrs["data-offset-assembly"];
   if(r.picture.attrs["data-stale-layout"]==="true"){assert.equal(r.picture.attrs["data-size-scale"],undefined);assert.ok(r.picture.attrs["aria-label"].includes("Last feasible"));continue;}
   if(x===0&&y===0)assert.equal(mode,undefined);else if(x===0||y===0)assert.equal(mode,"projected");else assert.equal(mode,"fitted");
 }
});

test("large BP6S projected apertures grow without clipping; exact requested lengths and areas remain visible",()=>{
 const chamber=(id,v,d)=>({id,kind:'chamber',volume:v,depth:d,label:id});
 const port=(id,area,depth)=>({id,kind:'port',area,depth,diam:2*Math.sqrt(area/Math.PI),label:id});
 const chambers=[chamber('chamber1',125,45),chamber('chamber2',50,18)];
 const svg=(tag,attrs={},txt)=>{const e=new Element(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.textContent=txt;return e;};
 let previousBore=0,previousProjection;
 for(const area of [250,650,679,967,1000,1500,2500,5000,10000,15000]){
  const data={id:'bp6s',chambers,offsets:[0,0],parts:[...chambers,port('port1',area,38.4),port('port2',300,44.7)],driverArea:731.1,driverDimensions:{},zeroSource:true,previousProjection};
  const model=new Element('svg');drawOffsetBandpassProjection(model,data,{svg,lengthLabel:String,areaLabel:String,volumeLabel:String,routeCandidates:pathCandidates});
  previousProjection=data.projectionView;
  const p=flatten(model).find(n=>n.attrs['data-component']==='port1'&&n.attrs['data-mounted-from']);
  assert.ok(p,'must never omit requested port');assert.equal(+p.attrs['data-actual-area-cm2'],area);
  assert.ok(Math.abs(+p.attrs['data-projected-bore']/1.2-2*Math.sqrt(area/Math.PI))<1e-8);
  assert.ok(+p.attrs['data-projected-bore']>previousBore);previousBore=+p.attrs['data-projected-bore'];
  assert.ok(Math.abs(+p.attrs['data-projected-length']/1.2-38.4)<1e-8);
  assert.equal(p.attrs['data-route-fits'],'false');assert.equal(model.attrs['data-size-scale'],undefined);
  assert.ok(p.children.some(n=>n.tag==='path'&&+n.attrs['stroke-width']===+p.attrs['data-projected-bore'])||p.attrs['data-unplaced']==='true');
 }
});
test("BP6S P2 projection extends, folds and switches rooms without altering unchanged cabinet",()=>{
 const seed={Vc1:125,Lc1:45,Vc2:50,Lc2:18,Sd:731.1,Ap1:250,Lp1:38.4,Ap2:300,Lp2:20};
 const chamber=(id,v,d)=>({id,kind:'chamber',volume:v,depth:d,label:id});
 const port=(id,area,depth)=>({id,kind:'port',area,depth,diam:2*Math.sqrt(area/Math.PI),label:id});
 const chambers=[chamber('chamber1',seed.Vc1,seed.Lc1),chamber('chamber2',seed.Vc2,seed.Lc2)];
 const svg=(tag,attrs={},txt)=>{const e=new Element(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.textContent=txt;return e;};
 let initial=null,side,switched=false,previousProjection;
 for(const l of [20,40,60,80,100,120,140,160,180,220,250]){
  const data={id:'bp6s',chambers,offsets:[0,0],parts:[...chambers,port('port1',250,38.4),port('port2',300,l)],driverArea:731.1,driverDimensions:{},zeroSource:true,previousProjection,routing:{mouthClearance:.75}};
  const model=new Element('svg');
  drawOffsetBandpassProjection(model,data,{svg,lengthLabel:String,areaLabel:String,volumeLabel:String,routeCandidates:pathCandidates});
  previousProjection=data.projectionView;
  const shape=JSON.stringify(previousProjection.room);
  if(!initial)initial=shape;assert.equal(shape,initial,'same projected room through feasible route changes');
  const p=flatten(model).find(n=>n.attrs['data-component']==='port2'&&n.attrs['data-mounted-from']);
  const points=JSON.parse(p.attrs['data-projected-centerline']);
  assert.ok(Math.abs(points.slice(1).reduce((sum,b,i)=>sum+Math.abs(b[0]-points[i][0])+Math.abs(b[1]-points[i][1]),0)/1.2-l)<1e-7);
  assert.equal(p.attrs['data-mounted-from'],'chamber2');assert.equal(p.attrs['data-mounted-to'],'chamber1');
  const current=previousProjection.ports.port2.room;if(side!==undefined&&current!==side)switched=true;side=current;
 }
 assert.equal(switched,true,"validated alternate side within identical projected room");
});
test("every direct port type shows requested full physical equivalent diameter at oversized areas",()=>{
 for(const [id,ports] of Object.entries(expectedPorts))for(const [component] of ports){
  const key=component==='rearport'?'Ap':'Ap'+component.slice(4);
  for(const area of [967,1500]){
   const r=render(id,{[key]:area});
   const p=r.nodes.find(n=>n.attrs['data-component']===component&&n.attrs['data-mounted-from']);
   assert.ok(p,id+' '+component+' visible');
   assert.ok(Math.abs(+p.attrs['data-diameter-cm']-2*Math.sqrt(area/Math.PI))<1e-7,id+' '+component);
   if(p.attrs['data-projected-bore']!==undefined){
    assert.ok(Math.abs(+p.attrs['data-projected-bore']/1.2-2*Math.sqrt(area/Math.PI))<1e-7);
    assert.equal(p.attrs['data-route-fits'],'false');
   }else{
    const scale=+r.picture.attrs['data-size-scale']; assert.ok(scale>0);
    const bore=2*Math.sqrt(area/Math.PI)*scale;
    const path=p.children.find(n=>n.tag==='path'&&n.attrs['stroke-width']);
    if(path)assert.ok(Math.abs(+path.attrs['stroke-width']-bore)<1e-7);
    else{
     const poly=p.children.find(n=>n.tag==='polygon'&&n.attrs.class==='hr-direct-port-air');
     assert.ok(poly);
     const points=poly.attrs.points.split(' ').map(v=>v.split(',').map(Number));
     assert.ok(Math.abs(Math.hypot(points[3][0]-points[0][0],points[3][1]-points[0][1])-bore)<1e-7);
    }
   }
  }
 }
});
