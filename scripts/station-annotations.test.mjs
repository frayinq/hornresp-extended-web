import test from "node:test";import assert from "node:assert/strict";
import {annotateStations} from "../station-annotations.js";
import {pathScope,pathHeading,stationControlLabel} from "../model-labels.js";
class E{constructor(tag,attrs={},text=""){Object.assign(this,{tag,attrs,text,children:[]});}append(...el){this.children.push(...el);}}
const svg=(...args)=>new E(...args),flat=n=>[n,...n.children.flatMap(flat)];
test("station labels use exact cross-section center without ticks or leaders when free",()=>{
 const host=new E("g"),items=[{id:1,label:"S1",outer:{x:70,y:40},inner:{x:70,y:100}},{id:2,label:"S2",outer:{x:100,y:150},inner:{x:100,y:90}}];
 annotateStations(host,items,svg,{width:500});
 const nodes=flat(host),labels=nodes.filter(n=>n.tag==="text");
 assert.deepEqual(labels.map(n=>[n.attrs.x,n.attrs.y,n.attrs["data-label-placement"]]),[[70,70,"center"],[100,120,"center"]]);
 assert.equal(nodes.filter(n=>n.tag==="line").length,0);
});
test("crowded station labels slide along the same plane before adding any leader",()=>{
 const host=new E("g"),items=[
  {id:1,label:"S1",outer:{x:32,y:42},inner:{x:32,y:95},priority:2},
  {id:2,label:"S2",outer:{x:38,y:42},inner:{x:38,y:95},priority:3},
  {id:3,label:"S3",outer:{x:38,y:148},inner:{x:38,y:95},priority:3},
  {id:4,label:"S4",outer:{x:42,y:147},inner:{x:42,y:95},priority:1},
  {id:5,label:"S5",outer:{x:32,y:147},inner:{x:32,y:95},priority:2},
 ];
 annotateStations(host,items,svg,{width:500});
 const nodes=flat(host),labels=nodes.filter(n=>n.tag==="text");assert.equal(labels.length,5);
 for(const st of items){
  const label=labels.find(n=>n.attrs["data-station-label"]===st.id);assert.ok(label);
  if(label.attrs["data-label-placement"]!=="leader")assert.equal(label.attrs.x,st.outer.x);
  else assert.ok(nodes.find(n=>n.attrs.class==="hr-station-leader"&&n.attrs["data-station-anchor"]===st.id));
 }
 assert.equal(nodes.filter(n=>n.attrs.class==="hr-station-tick").length,0);
});
test("a driver glyph shifts a label rather than obscuring it, and never generates a decorative tick",()=>{
 const host=new E("g"),st={id:2,label:"S2",outer:{x:100,y:60},inner:{x:100,y:110},priority:3};
 annotateStations(host,[st],svg,{width:500,avoid:[{l:77,r:123,t:79,b:130}]});
 const nodes=flat(host),label=nodes.find(n=>n.tag==="text");
 assert.ok(label);assert.equal(label.attrs.x,100);assert.equal(label.attrs["data-label-placement"],"on-plane");
 assert.ok(label.attrs.y<75);assert.equal(nodes.filter(n=>n.tag==="line").length,0);
});
test("shared group names identify exact local editor stations without altering numbering",()=>{
 const t={mode:"paraflex"};assert.equal(pathScope(t,"mainBetween"),"H23");
 assert.equal(pathHeading(t,"mainBetween","Main path"),"H23 · Main path");
 assert.equal(stationControlLabel(pathScope(t,"mainBetween"),2),"H23:S2");
 assert.equal(stationControlLabel(pathScope({mode:"tapped"},"main"),2),"S2");
 assert.equal(stationControlLabel(pathScope({mode:"stubbed"},"stub"),2),"B:S2");
});
