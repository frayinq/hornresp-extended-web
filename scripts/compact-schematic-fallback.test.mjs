import {test} from "node:test";
import assert from "node:assert/strict";
import {catalog} from "../solver-catalog.js";
import {newEditorRecord} from "../editor.js";
import {drawStraightDirectFallback,drawDimensionedDirectReference} from "../straight-direct-fallback.js";
import {renderSchematic} from "../visuals.js";
import {directSizeLayout} from "../direct-size-model.js";
import {foldedSeriesReferenceGeometry,foldedPocketMeasure} from "../folded-series-reference.js";
import {referencePortCandidates,roomFootprint,overlaps} from "../reference-port-placement.js";
import {portCavities} from "../enclosure-port-topology.js";
class E{
 constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.classList={add(){}}}
 setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}removeAttribute(k){delete this.attrs[k]}
 append(...n){this.children.push(...n)}replaceChildren(...n){this.children=n}appendChild(n){this.append(n);return n}
 querySelectorAll(selector){return flatten(this).filter(n=>selector.split(",").some(s=>{const [tag,cl]=s.split(".");return (!tag||n.tag===tag)&&(!cl||(n.attrs.class||n.className||"").split(/\s+/).includes(cl))}))}
 querySelector(s){return this.querySelectorAll(s)[0]??null}
}
const flatten=n=>typeof n==="string"?[]:[n,...n.children.flatMap(flatten)];
const doc={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t),createTextNode:t=>t};
const svg=(t,a={},text)=>{const n=new E(t);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);if(text!=null)n.textContent=text;return n};
const diameter=a=>2*Math.sqrt(a/Math.PI);
const template=id=>catalog.templates.find(t=>t.id===id);
function parts(state){
 const v=state.values,geometry=[];
 for(const [k,n] of Object.entries(v)){
  if(/^Vc\d+$/.test(k)||k==="Vrc"){const id=k==="Vrc"?"rearchamber":"chamber"+k.slice(2),depth=v[k==="Vrc"?"Lrc":"Lc"+k.slice(2)];if(n>0&&depth>0)geometry.push({id,label:id,kind:"chamber",volume:n,depth,diam:diameter(n*1000/depth)})}
  if(/^Ap\d+$/.test(k)||k==="Ap"){const id=k==="Ap"?"rearport":"port"+k.slice(2);if(n>0)geometry.push({id,label:id,kind:"port",area:n,depth:v[k==="Ap"?"Lpt":"Lp"+k.slice(2)],diam:diameter(n)})}
 }
 return geometry;
}
function render(t,state,options){
 const orig=globalThis.document;globalThis.document=doc;
 const c=new E("div");try{renderSchematic(c,state,t,"metric",options)}finally{globalThis.document=orig}
 return c;
}
test("straight fallback preserves native numeric values and port incidence for all 13 assembled direct box types",()=>{
 for(const t of catalog.templates.filter(t=>portCavities[t.id]||["sealed","bass-reflex","passive-radiator"].includes(t.id))){
  const s=newEditorRecord(t),before=JSON.stringify(s),geometry=parts(s),root=new E("svg");
  assert.ok(drawStraightDirectFallback(root,{template:t,state:s,geometry,driverArea:s.values.Sd,driverOuter:30,driverDepth:14,passiveArea:s.values.Sp1,svg,lengthLabel:n=>n+" cm",areaLabel:n=>n+" cm²",volumeLabel:n=>n+" L",componentKeys:()=>[],units:"metric"}),t.id);
  assert.equal(root.attrs["data-schematic-fallback"],"straight");
  assert.equal(root.attrs["data-schematic-not-to-scale"],"true");
  assert.equal(root.attrs["data-size-scale"],undefined);
  const nodes=flatten(root);
  for(const p of geometry){
   const n=nodes.find(x=>x.attrs["data-acoustic-component"]===p.id);assert.ok(n,t.id+":"+p.id);
   assert.equal(+n.attrs["data-model-depth-cm"],p.depth);
   if(p.kind==="chamber")assert.equal(+n.attrs["data-model-volume-l"],p.volume);
   else {assert.equal(+n.attrs["data-model-area-cm2"],p.area);assert.equal(n.attrs["data-fold-count"],"0");
    const expected=p.id==="rearport"?["rearchamber"]:portCavities[t.id][+p.id.slice(4)-1].map(x=>"chamber"+x);
    assert.deepEqual([n.attrs["data-acoustic-from"],n.attrs["data-acoustic-to"]].filter(x=>x!=="air").sort(),expected.sort());
   }
  }
  assert.equal(JSON.stringify(s),before);
 }
});
test("failed compact uses fresh geometry and collapsed diagnostics, not rejected/stale layout",()=>{
 const t=template("bp6s"),s=newEditorRecord(t);
 Object.assign(s.values,{Vc1:110,Vc2:90,Lc1:45,Lc2:18,Ap1:250,Ap2:300,Lp1:38.4,Lp2:44.7,Sd:731.1,Lo1:0,Lo2:0});
 s.hornrespDriver={dimensionsCm:{diameter:38.1,depth:17}};
 const before=JSON.stringify(s);
 const c=render(t,s,{compactFallback:true});
 const root=c.querySelector("svg.hr-schematic-svg");
 assert.equal(root.attrs["data-schematic-fallback"],"straight");
 assert.equal(root.attrs["data-schematic-not-to-scale"],"true");
 assert.equal(c.querySelector(".hr-fit-overlay"),null);
 assert.ok(c.querySelector(".hr-schematic-fit-details"));
 assert.equal(c.querySelector(".hr-schematic-fit-details").children[0].textContent,"Not to scale · no cabinet fit");
 assert.equal(JSON.stringify(s),before);
 const changed={...s,values:{...s.values,Vc2:130,Lc2:12}};
 const d=render(t,changed,{compactFallback:true});
 const c2=flatten(d).find(n=>n.attrs["data-acoustic-component"]==="chamber2");
 assert.ok(c2);assert.equal(+c2.attrs["data-model-volume-l"],130);assert.equal(+c2.attrs["data-model-depth-cm"],12);
});
test("Free layout stays assembled at native proportions instead of aligning the chambers",()=>{
 const t=template("bp4"),s=newEditorRecord(t);
 Object.assign(s.values,{Vc1:120,Vc2:65,Lc1:90,Lc2:52,Ap1:30,Lp1:8,Sd:350,Lo1:0,Lo2:0});
 const geometry=parts(s),driverDimensions={diameter:20,depth:9};
 const layout=directSizeLayout({id:t.id,parts:geometry,driverArea:s.values.Sd,driverDimensions,preserveChamberShape:true});
 assert.ok(layout&&!layout.offsetProjection);
 assert.equal(layout.rectangularShared,false);
 for(const c of layout.chambers){const p=geometry.find(p=>p.id===c.part.id);assert.equal(c.part.depth,p.depth);assert.equal(c.part.volume,p.volume);assert.ok(Math.abs((c.rotated?c.w:c.h)-p.diam)<1e-7);}
 const c=render(t,{...s,hornrespDriver:{dimensionsCm:driverDimensions}},{freeLayout:true,autoLayout:true,compactCabinet:true});
 const root=c.querySelector("svg.hr-schematic-svg");assert.equal(root.attrs["data-free-layout"],"true");
 assert.equal(root.attrs["data-acoustic-view"],undefined);
 assert.ok(root.attrs["data-size-scale"]);
});

test("feasible Compact / Free comparison holds one exact scale and viewport across switching",()=>{
 const t=template("bp4"),s=newEditorRecord(t);
 Object.assign(s.values,{Vc1:120,Vc2:65,Lc1:90,Lc2:52,Ap1:30,Lp1:8,Sd:350,Lo1:0,Lo2:0});
 s.hornrespDriver={dimensionsCm:{diameter:20,depth:9}};
 const before=JSON.stringify(s);
 const opts={compactCabinet:true,autoLayout:true,compactFallback:true,layoutKey:"comparison-bp4",showEndSections:false,preferDriverDistance:true};
 const a=render(t,s,opts).querySelector("svg.hr-schematic-svg");
 const b=render(t,s,{...opts,compactFallback:false,freeLayout:true}).querySelector("svg.hr-schematic-svg");
 const c=render(t,s,opts).querySelector("svg.hr-schematic-svg");
 for(const model of [a,b,c]){
  assert.equal(model.attrs["data-comparison-scale"],"true");
  assert.ok(!flatten(model).some(n=>/hr-model-scale-(ruler|label)/.test(n.attrs.class||"")));
  assert.equal(model.attrs["data-size-scale"],a.attrs["data-size-scale"]);
  assert.equal(model.attrs.viewBox,a.attrs.viewBox);
  const scale=+model.attrs["data-size-scale"];
  for(const chamber of flatten(model).filter(n=>n.attrs.class==="hr-direct-chamber")){
   const depth=+chamber.attrs["data-depth-cm"],height=+chamber.attrs["data-section-height-cm"],rotated=chamber.attrs["data-rotated"]==="true";
   assert.ok(Math.abs(+chamber.attrs.width/scale-(rotated?height:depth))<1e-7);
   assert.ok(Math.abs(+chamber.attrs.height/scale-(rotated?depth:height))<1e-7);
  }
  const driver=flatten(model).find(n=>n.attrs["data-component"]==="driver");
  assert.ok(driver);assert.equal(+driver.attrs["data-diameter-cm"],20);assert.equal(+driver.attrs["data-depth-cm"],9);
 }
 assert.deepEqual(flatten(a).map(n=>n.attrs),flatten(c).map(n=>n.attrs));
 assert.equal(JSON.stringify(s),before);
});
test("Free remains physical at the exact same scale when entered BP6S proportions cannot fit but Compact succeeds",()=>{
 const t=template("bp6s"),s=newEditorRecord(t);
 Object.assign(s.values,{Vc1:110,Vc2:90,Lc1:45,Lc2:18,Ap1:250,Ap2:300,Lp1:38.4,Lp2:44.7,Sd:731.1,Lo1:0,Lo2:0});
 s.hornrespDriver={dimensionsCm:{diameter:38.1,depth:17}};
 const opts={autoLayout:true,compactCabinet:true,layoutKey:"compare-bp6s",showEndSections:false};
 const before=JSON.stringify(s);
 const compact=render(t,s,{...opts,compactFallback:true}).querySelector("svg.hr-schematic-svg");
 assert.ok(compact.attrs["data-size-scale"]);
 const c=render(t,s,{...opts,freeLayout:true}),root=c.querySelector("svg.hr-schematic-svg");
 assert.equal(root.attrs["data-free-fit"],"fitted");
 assert.equal(root.attrs["data-schematic-not-to-scale"],undefined);
 assert.equal(root.attrs["data-size-scale"],compact.attrs["data-size-scale"]);
 assert.equal(root.attrs.viewBox,compact.attrs.viewBox);
 assert.equal(c.querySelector(".hr-schematic-fit-details"),null);
 const relevant=model=>flatten(model).filter(n=>n.attrs["data-component"]).map(n=>n.attrs);
 assert.deepEqual(relevant(root),relevant(compact));
 assert.equal(JSON.stringify(s),before);
});
test("incompatible locked BP6S does not show a dimensioned collision as physical geometry",()=>{
 const t=template("bp6s"),s=newEditorRecord(t);
 Object.assign(s.values,{Vc1:110,Vc2:90,Lc1:45,Lc2:18,Ap1:250,Ap2:300,Lp1:38.4,Lp2:44.7,Sd:731.1,Lo1:0,Lo2:0});
 s.hornrespDriver={dimensionsCm:{diameter:38.1,depth:17}};
 const opts={autoLayout:false,compactCabinet:true,layoutKey:"locked-bp6s",showEndSections:false},before=JSON.stringify(s);
 for(const mode of [{compactFallback:true},{freeLayout:true}]){
  const c=render(t,s,{...opts,...mode}),root=c.querySelector("svg.hr-schematic-svg");
  assert.equal(root.attrs["data-schematic-fallback"],"straight");
  assert.equal(root.attrs["data-size-scale"],undefined);
  assert.equal(root.attrs["data-schematic-not-to-scale"],"true");
  assert.match(c.querySelector(".hr-schematic-fit-details").children[0].textContent,/^Not to scale/);
  for(const p of parts(s)){
   const n=flatten(root).find(x=>x.attrs["data-acoustic-component"]===p.id);
   assert.ok(n);assert.equal(+n.attrs["data-model-depth-cm"],p.depth);
  }
 }
 assert.equal(JSON.stringify(s),before);
});
test("dimensioned reference keeps exact physical sizes and known cavity incidence for feasible native projections across all 13 families",()=>{
 let count=0;
 for(const t of catalog.templates.filter(t=>portCavities[t.id]||["sealed","bass-reflex","passive-radiator"].includes(t.id))){
  const s=newEditorRecord(t);
  for(const k of Object.keys(s.values)){if(/^Vc\d+$/.test(k)||k==="Vrc")s.values[k]=150;else if(/^Lc\d+$/.test(k)||k==="Lrc")s.values[k]=60;else if(/^Ap\d+$/.test(k)||k==="Ap")s.values[k]=12;else if(/^Lp\d+$/.test(k)||k==="Lpt")s.values[k]=18;}
  if(s.values.Sp1!=null)s.values.Sp1=100;
  const before=JSON.stringify(s),root=new E("svg"),geometry=parts(s),driverOuter=10,driverDepth=5;
  assert.ok(drawDimensionedDirectReference(root,{template:t,state:s,geometry,driverArea:s.values.Sd,driverOuter,driverDepth,passiveArea:s.values.Sp1,svg,lengthLabel:n=>n+" cm",areaLabel:n=>n+" cm²",volumeLabel:n=>n+" L",componentKeys:()=>[],units:"metric"}),t.id);
  count++;const scale=+root.attrs["data-size-scale"];assert.ok(scale>0);
  const nodes=flatten(root);assert.equal(root.attrs["data-schematic-fallback"],"dimensioned");
  for(const p of geometry){
   const n=nodes.find(x=>x.attrs["data-acoustic-component"]===p.id);assert.ok(n,t.id+":"+p.id);
   assert.equal(+n.attrs["data-model-depth-cm"],p.depth);
   if(p.kind==="chamber"){const rect=n.children.find(c=>c.tag==="rect");near(+rect.attrs.width/scale,p.depth);near(+rect.attrs.height/scale,p.diam);near(+n.attrs["data-model-volume-l"],p.volume);}
   else{near(lengthPath(JSON.parse(n.attrs["data-reference-centerline-cm"])),p.depth);near(+n.attrs["data-model-area-cm2"],p.area);assert.equal(n.attrs["data-unverified-mount"],"true");
    const expected=p.id==="rearport"?["rearchamber"]:portCavities[t.id][+p.id.slice(4)-1].map(x=>"chamber"+x);
    assert.deepEqual([n.attrs["data-acoustic-from"],n.attrs["data-acoustic-to"]].filter(x=>x!=="air").sort(),expected.sort());
   }
  }
  assert.equal(JSON.stringify(s),before);
 }
 assert.equal(count,13);
});
test("unknown source geometry and missing dimensions do not become dimensioned cabinet claims",()=>{
 const t=template("bp6s"),s=newEditorRecord(t),geometry=parts(s),opts={template:t,state:s,geometry,driverArea:s.values.Sd,driverOuter:40,driverDepth:20,svg,lengthLabel:n=>n,areaLabel:n=>n,volumeLabel:n=>n,componentKeys:()=>[],units:"metric"};
 for(const changed of [
  {...opts,state:{...s,values:{...s.values,Lo1:4}}},
  {...opts,state:{...s,drivers:{rows:[{mount:"single"},{mount:"single"}]}}},
  {...opts,geometry:geometry.filter(p=>p.id!=="chamber2")},
  {...opts,state:{...s,drivers:{rows:[{mount:"isobaric"}]}}},
 ]){const root=new E("svg");assert.equal(drawDimensionedDirectReference(root,changed),false);assert.equal(root.attrs["data-size-scale"],undefined);}
});
test("challenging unresolved BR, BP4, BP6P and 8th order decline overlapping geometry and use explicit symbolic fallback in both views",()=>{
 for(const id of ["bass-reflex","bp4","bp6p","bp8p"]){
  const t=template(id),s=newEditorRecord(t);
  for(const k of Object.keys(s.values)){if(/^Vc\d+$/.test(k)||k==="Vrc")s.values[k]=5;else if(/^Lc\d+$/.test(k)||k==="Lrc")s.values[k]=5;else if(/^Ap\d+$/.test(k)||k==="Ap")s.values[k]=250;else if(/^Lp\d+$/.test(k)||k==="Lpt")s.values[k]=38.4;}
  s.hornrespDriver={dimensionsCm:{diameter:100,depth:80}};
  const before=JSON.stringify(s),opts={autoLayout:false,compactCabinet:true,compactRouting:true,showEndSections:false,layoutKey:"unresolved-"+id};
  const a=render(t,s,{...opts,compactFallback:true}),b=render(t,s,{...opts,freeLayout:true});
  const ar=a.querySelector("svg.hr-schematic-svg"),br=b.querySelector("svg.hr-schematic-svg");
  for(const [container,root] of [[a,ar],[b,br]]){
   assert.equal(root.attrs["data-schematic-fallback"],"straight",id);assert.equal(root.attrs["data-size-scale"],undefined,id);assert.equal(root.attrs["data-schematic-not-to-scale"],"true",id);
   assert.match(container.querySelector(".hr-schematic-fit-details").children[0].textContent,/^Not to scale/,id);
  }
  assert.equal(ar.attrs["data-size-scale"],br.attrs["data-size-scale"],id);
  assert.equal(ar.attrs.viewBox,br.attrs.viewBox,id);assert.equal(JSON.stringify(s),before);
 }
});

const ttl={Vc1:98.5,Lc1:50,Ap1:588.3,Lp1:55.7,Vc2:92.6,Lc2:273.4,Ap2:300,Lp2:.01,Lo1:25,Lo2:75.2,Sd:731.1};
const lengthPath=ps=>ps.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-ps[i][0],p[1]-ps[i][1]),0);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" != "+b);
const ttlRecord=changes=>{const t=template("bp6s"),state=newEditorRecord(t);Object.assign(state.values,ttl,changes);return [t,state]};
test("folded BP6S reference preserves actual source/end coupling, constant area, lengths and volumes for analogous elongated fixtures",()=>{
 for(const changes of [{},{Lc2:300,Vc2:105},{Lo2:65},{Lo1:22},{Vc1:112,Vc2:105},{Lc2:350,Lo2:85,Vc2:120}]){
  const [t,state]=ttlRecord(changes),v=state.values,before=JSON.stringify(state),driverOuter=diameter(v.Sd)*1.2;
  const ref=foldedSeriesReferenceGeometry({template:t,state,geometry:parts(state),driverOuter,driverDepth:driverOuter*.45});
  assert.ok(ref);near(lengthPath(ref.route),v.Lc2);near(lengthPath(ref.route.slice(0,ref.tapIndex+1)),v.Lc2-v.Lo2);near(lengthPath(ref.route.slice(ref.tapIndex)),v.Lo2);
  near(ref.route[ref.tapIndex][0],0);near(ref.route[ref.tapIndex][1]-ref.h2/2,0);
  near(ref.route[0][0],-v.Lo1-v.Lp2);near(ref.coupling.x,-v.Lo1);near(ref.exterior.x,v.Lc1-v.Lo1);
  near(ref.h1*ref.sectionWidth*v.Lc1/1000,v.Vc1);near(ref.h2*ref.sectionWidth*v.Lc2/1000,v.Vc2);
  assert.equal(JSON.stringify(state),before);
 }
});
test("actual elongated offset BP6S keeps the identical dimensioned Free reference when Compact has no verified fit",()=>{
 const [t,state]=ttlRecord({}),before=JSON.stringify(state);
 const opts={autoLayout:true,compactCabinet:true,compactRouting:true,preferInternalPorts:true,preferDriverDistance:true,layoutKey:"long-offset-fixture",showEndSections:false};
 const a=render(t,state,{...opts,compactFallback:true}),b=render(t,state,{...opts,freeLayout:true});
 const first=a.querySelector("svg.hr-schematic-svg"),second=b.querySelector("svg.hr-schematic-svg");
 for(const [container,root] of [[a,first],[b,second]]){
  assert.equal(root.attrs["data-schematic-fallback"],"dimensioned");
  assert.equal(root.attrs["data-folded-series-reference"],"true");
  assert.equal(root.attrs["data-schematic-not-to-scale"],undefined);assert.ok(+root.attrs["data-size-scale"]>0);
  assert.equal(container.querySelector(".hr-schematic-fit-details").children[0].textContent,"Dimensioned reference · no verified fit");
  const nodes=flatten(root),c1=nodes.find(n=>n.attrs["data-acoustic-component"]==="chamber1"),c2=nodes.find(n=>n.attrs["data-acoustic-component"]==="chamber2"),p1=nodes.find(n=>n.attrs["data-acoustic-component"]==="port1"),p2=nodes.find(n=>n.attrs["data-acoustic-component"]==="port2");
  near(+c1.attrs["data-model-volume-l"],98.5);near(+c1.attrs["data-model-depth-cm"],50);near(+c1.attrs["data-native-lo-cm"],25);
  near(+c2.attrs["data-model-volume-l"],92.6);near(+c2.attrs["data-model-depth-cm"],273.4);near(+c2.attrs["data-native-lo-cm"],75.2);
  near(+c2.attrs["data-reference-strip-area-cm2"]*+c2.attrs["data-section-width-cm"]/1000,92.6);
  const points=JSON.parse(c2.attrs["data-centerline-cm"]),i=+c2.attrs["data-reference-tap-index"];
  near(lengthPath(points.slice(0,i+1)),198.2);near(lengthPath(points.slice(i)),75.2);
  assert.equal(p2.attrs["data-acoustic-from"],"chamber2");assert.equal(p2.attrs["data-acoustic-to"],"chamber1");near(+p2.attrs["data-model-depth-cm"],.01);
  near(+p1.attrs["data-model-depth-cm"],55.7);assert.equal(p1.attrs["data-acoustic-to"],"air");
  assert.equal(p2.attrs["data-reference-aperture-plane"],"true");
  assert.ok(!p2.children.some(n=>n.tag==="line"&&n.attrs.x1===n.attrs.x2));
  assert.ok(!nodes.some(n=>/hr-model-scale-(ruler|label)/.test(n.attrs.class||"")));
  assert.equal(nodes.find(n=>n.attrs["data-component"]==="driver").attrs["data-unverified-mount"],"true");
 }
 assert.deepEqual(flatten(first).map(n=>n.attrs),flatten(second).map(n=>n.attrs));
 assert.equal(JSON.stringify(state),before);
});
test("unsupported offsets and ambiguous mounts refuse a fabricated folded path",()=>{
 for(const changes of [{Lo1:0},{Lo2:0},{Lc2:85,Lo2:75.2},{Lo2:400}]){
  const [t,state]=ttlRecord(changes);assert.equal(foldedSeriesReferenceGeometry({template:t,state,geometry:parts(state),driverOuter:36.61,driverDepth:16.48}),null);
 }
 const [t,state]=ttlRecord({});
 assert.equal(foldedSeriesReferenceGeometry({template:t,state:{...state,drivers:{rows:[{mount:"single"},{mount:"single"}]}},geometry:parts(state),driverOuter:36.61,driverDepth:16.48}),null);
});

test("zero and near-zero folded P2 are open apertures, never a transverse wall or phantom duct",()=>{
 for(const Lp2 of [0,.001,.01,.1,.195,.196,.5,.99,1,2]){
  const [t,state]=ttlRecord({Lp2}),before=JSON.stringify(state);
  const opts={compactFallback:true,autoLayout:false,layoutKey:"open-aperture-"+Lp2,showEndSections:false};
  const root=render(t,state,opts).querySelector("svg.hr-schematic-svg");
  assert.equal(root.attrs["data-folded-series-reference"],"true");
  const nodes=flatten(root),p2=nodes.find(n=>n.attrs["data-acoustic-component"]==="port2"),p2Label=nodes.find(n=>n.attrs["data-label-for"]==="port2");
  assert.equal(p2Label.textContent,"P2");near(+p2.attrs["data-model-depth-cm"],Lp2);near(+p2.attrs["data-model-area-cm2"],300);
  const rails=p2.children.filter(n=>n.tag==="line"),scale=+root.attrs["data-size-scale"];
  assert.equal(rails.length,Lp2===0?0:2);
  for(const rail of rails){
   assert.equal(rail.attrs.y1,rail.attrs.y2);
   near(Math.abs(+rail.attrs.x1-+rail.attrs.x2)/scale,Lp2);
  }
  const c1=nodes.find(n=>n.attrs["data-acoustic-component"]==="chamber1").children.find(n=>n.tag==="rect");
  const ref=foldedSeriesReferenceGeometry({template:t,state,geometry:parts(state),driverOuter:diameter(state.values.Sd)*1.2,driverDepth:diameter(state.values.Sd)*1.2*.45});
  const x=+c1.attrs.x,oy=+c1.attrs.y-ref.front[1]*scale;
  const throatLo=oy+Math.max(ref.coupling.y-ref.coupling.r,ref.route[0][1]-ref.h2/2)*scale,throatHi=oy+Math.min(ref.coupling.y+ref.coupling.r,ref.route[0][1]+ref.h2/2)*scale;
  // A width transition may have shoulder walls outside the shared throat.
  // Nothing may span or close the narrower physically connected airway.
  for(const l of nodes.filter(n=>n.tag==="line"&&Math.abs(+n.attrs.x1-x)<1e-6&&Math.abs(+n.attrs.x2-x)<1e-6)){
   const lo=Math.min(+l.attrs.y1,+l.attrs.y2),hi=Math.max(+l.attrs.y1,+l.attrs.y2);
   assert.ok(hi<=throatLo+1e-6||lo>=throatHi-1e-6,"aperture blocked at "+Lp2);
  }
  assert.equal(JSON.stringify(state),before);
 }
});

// Every completed fold must put one full strip on either side of
// the common baffle, with no residual sub-bore step at its lower edge.
function assertBaffleAlignedFold(d){
 const segments=d.route.slice(1).map((b,i)=>[d.route[i],b]);
 const horizontal=segments.filter(([a,b])=>Math.abs(a[1]-b[1])<1e-7&&Math.abs(a[0]-b[0])>1e-7);
 assert.ok(horizontal.some(([a])=>Math.abs(a[1]+d.h2/2)<1e-7),"inner return must end on C1 baffle");
 assert.ok(horizontal.some(([a])=>Math.abs(a[1]-d.h2/2)<1e-7),"last return must be a full width below");
 const tail=horizontal.filter(([a])=>a[1]>=-d.h2/2-1e-7);
 assert.ok(tail.every(([a])=>Math.abs(a[1]+d.h2/2)<1e-7||Math.abs(a[1]-d.h2/2)<1e-7),"no fractional bore jog");
 if(d.horizontalTracks>=2){
  const tracks=horizontal.slice(-(d.horizontalTracks+1),-1);
  assert.equal(tracks.length,d.horizontalTracks);
  for(let i=1;i<tracks.length;i++)near(tracks[i][0][1]-tracks[i-1][0][1],d.h2);
  near(tracks.at(-1)[0][1],d.h2/2);
 }
}
test("elongated reference considers reusable bounded serpentine passes while preserving exact lengths and volume",()=>{
 const variants=[{}, {Lc2:300,Vc2:105}, {Lo2:65}, {Lc2:350,Lo2:85,Vc2:120}, {Vc2:120,Lc2:350,Lo2:55}, {Vc2:150,Lc2:450,Lo2:95}, {Vc2:195,Lc2:550,Lo2:100}];
 const selected=[];
 for(const changes of variants){
  const [t,state]=ttlRecord(changes),v=state.values,before=JSON.stringify(state);
  const d=foldedSeriesReferenceGeometry({template:t,state,geometry:parts(state),driverOuter:diameter(v.Sd)*1.2,driverDepth:diameter(v.Sd)*1.2*.45});
  assert.ok(d);assert.ok(d.horizontalTracks>=2&&d.horizontalTracks%2===0||d.runs>=3&&d.runs%2===1);selected.push(d.horizontalTracks);
  assertBaffleAlignedFold(d);
  near(lengthPath(d.route.slice(0,d.tapIndex+1)),v.Lc2-v.Lo2);near(lengthPath(d.route.slice(d.tapIndex)),v.Lo2);
  near(d.route[0][0],-v.Lo1-v.Lp2);near(d.route[d.tapIndex][1],d.h2/2);near(d.h2*d.sectionWidth*v.Lc2/1000,v.Vc2);
  // Exact native area and all nonadjacent footprints remain independently audited by geometry.
  assert.equal(JSON.stringify(state),before);
 }
 assert.equal(selected[0],4);assert.ok(selected.every(n=>n>=2));
});

test("exact-length full-height vertical labyrinths retain three, five and seven passes without fractional steps",()=>{
 const driverOuter=36.61,driverDepth=16.48,h1=ttl.Vc1*1000/ttl.Lc1/driverOuter,h2=ttl.Vc2*1000/ttl.Lc2/driverOuter;
 for(const runs of [3,5,7]){
  const Lc2=ttl.Lo1+ttl.Lp2+h2+h1+(runs-1)*(h1+h2)+75.2;
  const [t,state]=ttlRecord({Lc2,Vc2:h2*driverOuter*Lc2/1000});
  const d=foldedSeriesReferenceGeometry({template:t,state,geometry:parts(state),driverOuter,driverDepth});
  assert.ok(d);assert.equal(d.runs,runs);assert.equal(d.horizontalTracks,0);
  assertBaffleAlignedFold(d);
  near(d.route[0][0]-d.route[1][0],h2/2);
  near(lengthPath(d.route.slice(0,d.tapIndex+1)),Lc2-state.values.Lo2);
  near(lengthPath(d.route.slice(d.tapIndex)),state.values.Lo2);
  near(d.pockets.area,0);
 }
});
test("exterior U bridge uses two actual cavity mouths, exact native length and no room/obstacle overlap",()=>{
 const a={key:"a",x:0,y:0,w:60,h:60},b={key:"b",x:60,y:0,w:60,h:60},rooms=[a,b],obstacles=[{x0:0,y0:-35,x1:45,y1:-5}];
 const choices=referencePortCandidates({rooms,from:a,to:b,diam:10,depth:100,obstacles});
 assert.ok(choices.length);
 for(const p of choices){
  assert.equal(p.external,true);assert.equal(p.bends,2);near(lengthPath(p.points),100);
  assert.deepEqual(p.ends.map(m=>m.room.key),["a","b"]);
  assert.ok(p.bodies.every(b=>rooms.every(r=>!overlaps(b,roomFootprint(r)))&&obstacles.every(o=>!overlaps(b,o))));
  for(const [i,m] of p.ends.entries()){const q=p.clearanceBoxes[i];assert.ok(q.x0>=m.room.x-1e-7&&q.y0>=m.room.y-1e-7&&q.x1<=m.room.x+m.room.w+1e-7&&q.y1<=m.room.y+m.room.h+1e-7);}
 }
 assert.equal(referencePortCandidates({rooms,from:a,to:b,diam:70,depth:100}).length,0);
 assert.ok(!referencePortCandidates({rooms,from:a,to:b,diam:10,depth:.01}).some(p=>p.external));
});
test("dimensioned BP6S long P2 uses exact exterior bridge when shared internal route is impossible",()=>{
 const [t,s]=[template("bp6s"),newEditorRecord(template("bp6s"))];
 Object.assign(s.values,{Vc1:150,Vc2:150,Lc1:60,Lc2:60,Ap1:12,Lp1:18,Ap2:Math.PI*25,Lp2:100,Lo1:0,Lo2:0});
 const root=new E("svg"),before=JSON.stringify(s),opts={template:t,state:s,geometry:parts(s),driverArea:s.values.Sd,driverOuter:10,driverDepth:5,svg,lengthLabel:n=>n+" cm",areaLabel:n=>n+" cm²",volumeLabel:n=>n+" L",componentKeys:()=>[],units:"metric"};
 assert.ok(drawDimensionedDirectReference(root,opts));
 const p2=flatten(root).find(n=>n.attrs["data-acoustic-component"]==="port2");
 assert.equal(p2.attrs["data-reference-exterior"],"true");assert.equal(p2.attrs["data-fold-count"],"2");
 assert.deepEqual([p2.attrs["data-acoustic-from"],p2.attrs["data-acoustic-to"]].sort(),["chamber1","chamber2"]);
 near(lengthPath(JSON.parse(p2.attrs["data-reference-centerline-cm"])),100);
 assert.equal(root.attrs["data-schematic-fallback"],"dimensioned");assert.equal(JSON.stringify(s),before);
});
test("long exterior BP8 port cannot run through unrelated chambers and retains native length or refuses the drawing",()=>{
 const t=template("bp8s"),s=newEditorRecord(t);
 Object.assign(s.values,{Vc1:150,Vc2:150,Vc3:150,Lc1:60,Lc2:60,Lc3:60,Ap1:12,Lp1:150,Ap2:12,Lp2:18,Ap3:12,Lp3:150,Lo1:0,Lo2:0});
 const root=new E("svg"),opts={template:t,state:s,geometry:parts(s),driverArea:s.values.Sd,driverOuter:10,driverDepth:5,svg,lengthLabel:n=>n+" cm",areaLabel:n=>n+" cm²",volumeLabel:n=>n+" L",componentKeys:()=>[],units:"metric"};
 assert.ok(drawDimensionedDirectReference(root,opts));
 const nodes=flatten(root);
 for(const p of nodes.filter(n=>n.attrs["data-reference-centerline-cm"])){
  const points=JSON.parse(p.attrs["data-reference-centerline-cm"]),expected=+p.attrs["data-model-depth-cm"];near(lengthPath(points),expected);
  assert.equal(p.attrs["data-reference-exterior"],p.attrs["data-acoustic-component"]==="port2"?"false":"true");
 }
 // Geometrically impossible enlarged driver must not yield any physical SVG.
 const rejected=new E("svg");assert.equal(drawDimensionedDirectReference(rejected,{...opts,driverOuter:100,driverDepth:80}),false);assert.equal(rejected.children.length,0);
});

test("folded reference packs genuine shared walls and keeps width-transition aperture open",()=>{
 for(const changes of [{Lp2:0},{Lp2:0,Lc2:300,Vc2:105},{Lp2:0,Lo2:65},{Lp2:.01,Lc2:350,Vc2:120,Lo2:85},{Lp2:0,Lc2:450,Vc2:150,Lo2:95}]){
  const [t,state]=ttlRecord(changes),v=state.values,driverOuter=diameter(v.Sd)*1.2,d=foldedSeriesReferenceGeometry({template:t,state,geometry:parts(state),driverOuter,driverDepth:driverOuter*.45});
  assert.ok(d&&d.horizontalTracks>=2);near(d.route[0][0]-d.route[1][0],d.h2/2);
  assertBaffleAlignedFold(d);
  near(lengthPath(d.route.slice(0,d.tapIndex+1)),v.Lc2-v.Lo2);near(lengthPath(d.route.slice(d.tapIndex)),v.Lo2);
  near(d.h2*d.sectionWidth*v.Lc2/1000,v.Vc2);
  const root=render(t,state,{freeLayout:true,layoutKey:"shared-rail-"+JSON.stringify(changes)}).querySelector("svg.hr-schematic-svg"),nodes=flatten(root),scale=+root.attrs["data-size-scale"],c1=nodes.find(n=>n.attrs["data-acoustic-component"]==="chamber1").children.find(n=>n.tag==="rect");
  const plane=+c1.attrs.x-v.Lp2*scale,oy=+c1.attrs.y-d.front[1]*scale;
  const a=oy+(d.route[0][1]-d.h2/2)*scale,b=oy+(d.route[0][1]+d.h2/2)*scale,c=oy+(d.coupling.y-d.coupling.r)*scale,e=oy+(d.coupling.y+d.coupling.r)*scale;
  const throatLo=Math.max(a,c),throatHi=Math.min(b,e);
  const walls=nodes.filter(n=>n.tag==="line"&&Math.abs(+n.attrs.x1-plane)<1e-6&&Math.abs(+n.attrs.x2-plane)<1e-6).map(n=>[Math.min(+n.attrs.y1,+n.attrs.y2),Math.max(+n.attrs.y1,+n.attrs.y2)]);
  if(Math.abs(a-c)>1e-6)assert.ok(walls.some(([lo,hi])=>lo<=Math.min(a,c)+1e-6&&hi>=Math.max(a,c)-1e-6));
  if(Math.abs(b-e)>1e-6)assert.ok(walls.some(([lo,hi])=>lo<=Math.min(b,e)+1e-6&&hi>=Math.max(b,e)-1e-6));
  for(const [lo,hi] of walls)assert.ok(hi<=throatLo+1e-6||lo>=throatHi-1e-6);
  assert.equal(d.edgeAligned,true);near(d.route[0][1]-d.h2/2,d.front[1]);near(d.coupling.y-d.coupling.r,d.front[1]);
  // The common baffle is represented once along its overlapping length.
  const midpoint=oy;
  const sharedWalls=nodes.filter(n=>n.tag==="line"&&Math.abs(+n.attrs.y1-midpoint)<1e-6&&Math.abs(+n.attrs.y2-midpoint)<1e-6);
  assert.ok(sharedWalls.length>=1);
  // A full-width return may create another disjoint wall interval
  // on this same physical coordinate. It must never double-paint overlap.
  const intervals=sharedWalls.map(n=>[Math.min(+n.attrs.x1,+n.attrs.x2),Math.max(+n.attrs.x1,+n.attrs.x2)]).sort((a,b)=>a[0]-b[0]);
  for(let i=1;i<intervals.length;i++)assert.ok(intervals[i][0]>=intervals[i-1][1]-1e-6);
 }
});

test("folded references reject actual pockets and reroute Lo2 edits without changing native acoustic dimensions",()=>{
 // Independent pocket measurement checks a fully enclosed hole and
 // genuine three-sided exterior recess, not arbitrary unused bounding area.
 const front=[100,100,110,110],U=[[0,0],[10,0],[10,10],[8,10],[8,2],[2,2],[2,10],[0,10]];
 assert.ok(foldedPocketMeasure(U,front,2).area>0);
 const L=[[0,0],[10,0],[10,2],[2,2],[2,10],[0,10]];
 near(foldedPocketMeasure(L,front,2).area,0);
 for(const Lo2 of [10,25,40,50,59,60,65,70,75.2,80,90,99,100,110,120,130,135,140,150,160,170,175,180,185,190,195,200,205,210,215,220]){
   const [t,state]=ttlRecord({Lo2}),v=state.values,before=JSON.stringify(state),driverOuter=diameter(v.Sd)*1.2;
   const d=foldedSeriesReferenceGeometry({template:t,state,geometry:parts(state),driverOuter,driverDepth:driverOuter*.45});
   assert.ok(d,"Lo2="+Lo2);near(d.pockets.area,0);near(d.pockets.closedArea,0);
   near(d.h2*d.sectionWidth*v.Lc2/1000,v.Vc2);
   near(lengthPath(d.route.slice(0,d.tapIndex+1)),v.Lc2-Lo2);near(lengthPath(d.route.slice(d.tapIndex)),Lo2);
   assert.equal(JSON.stringify(state),before);
   // Both user screenshot offsets keep the bottom shared rail exactly flush.
   if(d.horizontalTracks>=2||d.runs>=3)assertBaffleAlignedFold(d);
   if(Lo2===75.2||Lo2===99){assert.equal(d.horizontalTracks,4);assert.equal(d.route.length,11);assert.ok(d.edgeAligned);}
 }
 const [t,state]=ttlRecord({Lo2:260}),v=state.values,driverOuter=diameter(v.Sd)*1.2;
 assert.equal(foldedSeriesReferenceGeometry({template:t,state,geometry:parts(state),driverOuter,driverDepth:driverOuter*.45}),null,"Insufficient length must not invent a pocket-free path");
});

test("exact-zero BR and series BP6S ports retain positive aperture area and no physical duct in reference drawing",()=>{
 for(const [id,key] of [["bass-reflex","rearport"],["bp6s","port2"]]){
  const t=template(id),state=newEditorRecord(t);
  if(id==="bass-reflex")Object.assign(state.values,{Vrc:150,Lrc:60,Ap:12,Lpt:0});
  else Object.assign(state.values,{Vc1:150,Vc2:150,Lc1:60,Lc2:60,Ap1:12,Lp1:18,Ap2:12,Lp2:0,Lo1:0,Lo2:0});
  const geometry=parts(state),root=new E("svg"),before=JSON.stringify(state);
  assert.ok(drawDimensionedDirectReference(root,{template:t,state,geometry,driverArea:state.values.Sd,driverOuter:10,driverDepth:5,svg,lengthLabel:n=>n,areaLabel:n=>n,volumeLabel:n=>n,componentKeys:()=>[],units:"metric"}));
  const p=flatten(root).find(n=>n.attrs["data-acoustic-component"]===key);
  assert.equal(+p.attrs["data-model-depth-cm"],0);assert.equal(+p.attrs["data-model-area-cm2"],12);
  assert.equal(JSON.parse(p.attrs["data-reference-centerline-cm"]).length,1);
  assert.ok(!p.children.some(n=>n.tag==="line"),"zero port must not become a transverse cap or phantom duct");
  assert.equal(JSON.stringify(state),before);
 }
});
