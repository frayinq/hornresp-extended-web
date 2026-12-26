import {test} from "node:test";
import assert from "node:assert/strict";
import {renderDriverTable,cmsFromCanonical,cmsToCanonical} from "../driver-table.js";
import {driverXmax,setDriverXmax,driverXmech,driverDimensions,setDriverDimension} from "../hornresp-driver-file.js";

class Element {
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.dataset={};this.style={};this.events={};this.validity={badInput:false};this._value="";this._validity="";}
  setAttribute(k,v){this.attrs[k]=String(v);}
  removeAttribute(k){delete this.attrs[k];}
  append(...items){this.children.push(...items);}
  prepend(...items){this.children.unshift(...items);}
  insertBefore(item,before){const i=this.children.indexOf(before);if(i<0)this.children.push(item);else this.children.splice(i,0,item);}
  addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
  dispatchEvent(e){for(const f of this.events[e.type]??[])f(e);}
  get value(){return this._value;}
  set value(v){this._value=String(v);}
  get valueAsNumber(){return this._value===""?NaN:Number(this._value);}
  setCustomValidity(s){this._validity=s;}
  checkValidity(){return !this._validity&&!this.validity.badInput;}
  focus(){}
}
const all=node=>[node,...node.children.flatMap(all)];
function runTable(body, units="metric", driverData=null) {
  const before=globalThis.document;
  globalThis.document={head:new Element("head"),getElementById(){return null;},createElement(tag){return new Element(tag);},querySelectorAll(){return [];}};
  try {
    const state={id:"sealed",values:{Sd:350,Re:6,Le:1,Mmd:100,Cms:.0003123456789012345,Bl:15,Rms:2},sections:{}};
    if(driverData)state.hornrespDriver=structuredClone(driverData);
    setDriverXmax(state,12.5);setDriverDimension(state,"diameter",30);setDriverDimension(state,"depth",15);
    const container=new Element("div"),changes=[],edits=[];
    renderDriverTable({container,state,template:{params:[]},units,onUnitChange:(...args)=>changes.push(args),changed:()=>edits.push(1)});
    const nodes=all(container);
    const bySuffix=suffix=>nodes.find(e=>typeof e.id==="string"&&e.id.endsWith(suffix));
    const selector=label=>nodes.find(e=>e.tagName==="SELECT"&&e.attrs["aria-label"]===label);
    const select=(label,value)=>{const e=selector(label);assert.ok(e,label);e.value=value;e.dispatchEvent({type:"change"});};
    const input=(suffix,value)=>{const e=bySuffix(suffix);assert.ok(e,suffix);e.value=value;e.dispatchEvent({type:"input"});};
    body({state,changes,edits,nodes,bySuffix,selector,select,input});
  } finally {globalThis.document=before;}
}

test("driver display unit changes leave canonical measurements untouched",()=>{
  runTable(({state,changes,edits,selector,select,bySuffix})=>{
    const original={...state.driverInputs.provided};
    assert.equal(selector("Re units"),undefined);
    assert.equal(selector("Qes units"),undefined);
    select("Sd units","mm²");assert.equal(Number(bySuffix("-Sd").value),35000);
    select("Cms units","µm/N");assert.equal(cmsToCanonical(bySuffix("-Cms").value,"µm/N"),original.Cms);
    select("Mmd units","kg");assert.equal(Number(bySuffix("-Mmd").value),.1);
    select("Xmax units","in");assert.ok(Math.abs(Number(bySuffix("-Xmax").value)-12.5/25.4)<1e-7);
    select("Driver diameter units","mm");assert.equal(Number(bySuffix("-dimension-diameter").value),300);
    select("Mounting depth units","ft");assert.ok(Math.abs(Number(bySuffix("-dimension-depth").value)-15/30.48)<1e-7);
    assert.deepEqual(state.driverInputs.provided,original);
    assert.equal(driverXmax(state),12.5);assert.deepEqual(driverDimensions(state),{diameter:30,depth:15});
    assert.deepEqual(changes.map(x=>x[1]),["driver:Sd","driver:Cms","driver:Mmd","driver:Xmax","driver:diameter","driver:depth"]);
    assert.equal(edits.length,0,"unit display changes do not dirty the record");
  });
});

test("driver editor converts input back to native data, with Le frequency separate from display units",()=>{
  runTable(({state,changes,edits,selector,select,input,bySuffix})=>{
    select("Sd units","mm²");input("-Sd",42000);assert.equal(state.driverInputs.provided.Sd,420);
    select("Le units and measurement frequency","mH|1000");
    assert.equal(Number(bySuffix("-Le").value),1);
    assert.equal(state.driverInputs.leFrequencyHz,1000);assert.equal(state.driverInputs.provided.Le,1);
    select("Le units and measurement frequency","mH|1000");
    assert.equal(Number(bySuffix("-Le").value),1);
    assert.equal(state.driverInputs.leFrequencyHz,1000);assert.equal(state.driverInputs.provided.Le,1);
    input("-Le",2.3);assert.equal(state.driverInputs.provided.Le,2.3);
    select("Cms units","mm/N");const n=.0003123456789012345;input("-Cms",cmsFromCanonical(n,"mm/N"));
    assert.equal(state.driverInputs.provided.Cms,n);
    select("Xmax units","cm");input("-Xmax",2);assert.equal(driverXmax(state),20);
    select("Mounting depth units","in");input("-dimension-depth",5);assert.ok(Math.abs(driverDimensions(state).depth-12.7)<1e-12);
    assert.ok(!changes.some(x=>x[1]==="driver:Le"));
    assert.ok(edits.length>0);
  });
});

test("driver table honors per-field preferences on render",()=>{
  runTable(({bySuffix,selector,state})=>{
    assert.equal(selector("Sd units").value,"mm²");
    assert.equal(Number(bySuffix("-Sd").value),35000);
    assert.equal(selector("Cms units").value,"µm/N");
    assert.equal(selector("Driver diameter units").value,"in");
    assert.ok(Math.abs(Number(bySuffix("-dimension-diameter").value)-30/2.54)<1e-6);
    assert.equal(state.driverInputs.provided.Sd,350);
  },{base:"metric",overrides:{"driver:Sd":"mm²","driver:Cms":"µm/N","driver:diameter":"in"}});
});

test("semi-inductance renders an enabled selected driver and preserves a manually disabled record",()=>{
  const extra={rePrime:0,Leb:0,semiLe:1,Ke:.2,Rss:4,SemiInductance:1};
  runTable(({nodes,state,edits})=>{
    const toggle=nodes.find(e=>e.tagName==="INPUT"&&e.type==="checkbox");
    assert.ok(toggle);assert.equal(toggle.checked,true);
    toggle.checked=false;toggle.dispatchEvent({type:"change"});
    assert.equal(state.hornrespDriver.extra.SemiInductance,0);
    assert.ok(edits.length>0);
  },"metric",{name:"Test SLE",extra});
  runTable(({nodes,state,edits})=>{
    const toggle=nodes.find(e=>e.tagName==="INPUT"&&e.type==="checkbox");
    assert.equal(toggle.checked,false);
    assert.equal(state.hornrespDriver.extra.SemiInductance,0);
    assert.equal(edits.length,0);
  },"metric",{name:"Test SLE",extra:{...extra,SemiInductance:0}});
});

test("optional Xmech can be edited and cleared in display units without changing Xmax",()=>{
  runTable(({state,input,select,bySuffix})=>{
    assert.equal(bySuffix("-Xmech").value,"");
    input("-Xmech",30);assert.equal(driverXmech(state),30);
    select("Xmech units","cm");assert.equal(Number(bySuffix("-Xmech").value),3);
    input("-Xmech",3.5);assert.equal(driverXmech(state),35);
    input("-Xmech",0);assert.equal(driverXmech(state),35);
    input("-Xmech","");assert.equal(driverXmech(state),undefined);
    assert.equal(driverXmax(state),12.5);
  });
});
