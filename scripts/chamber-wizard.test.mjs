import assert from "node:assert/strict";
import {test} from "node:test";
import {wizardRoute} from "../editor.js";
import {getTopologyDiagram,hasThroatChamber,hasRearChamber,topologyDiagrams} from "../topology-diagram-data.js";
import {renderCabinetPreview} from "../cabinet-preview.js";

const param=key=>({key,group:"chambers"});
test("compact wizard keeps placement, type, topology and review only",()=>{
  assert.deepEqual(wizardRoute({family:"horn",params:["Vtc","Atc","Vrc","Lrc","rear_kind","Ap1","Lp","Ap","Lpt"].map(param)}),[0,1,2,8]);
  assert.deepEqual(wizardRoute({family:"horn",params:["Vtc","Atc","Ap1","Lp","throat_flare"].map(param)}),[0,1,2,8]);
  assert.deepEqual(wizardRoute({family:"horn",params:["Vtc","Atc","Vrc","Lrc","rear_kind","horn_filling","fill_fr","fill_tal"].map(param)}),[0,1,2,8]);
  assert.deepEqual(wizardRoute({family:"horn",params:[]}),[0,1,2,8]);
  assert.deepEqual(wizardRoute({family:"direct",params:[param("Vrc")]}),[0,1,2,8]);
});
class Element{
  constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];}
  setAttribute(k,v){this.attrs[k]=String(v);}
  appendChild(n){this.children.push(n);return n;}
  append(...n){this.children.push(...n);}
}
const flat=node=>typeof node==="string"?[]:[node,...node.children.flatMap(flat)];
test("both previews respond to each chamber independently for every horn with optional chambers",()=>{
  const before=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),createTextNode:x=>x};
  try{
    const ids=["front-loaded","rear-loaded","th","th1","od","od1","od2","sh1","sh2","sh3","sh4","ch","ch1","ch2","ch3"];
    for(const id of ids){
      const template={id};
      for(const front of [false,true])for(const rear of [false,true]){
        if(id==="rear-loaded"&&rear)continue;
        const state={values:{Vtc:front?1200:0,Atc:front?500:0,rear_kind:rear?"closed":"none",Vrc:10,Lrc:15}};
        assert.equal(hasThroatChamber(template,state),front);
        assert.equal(hasRearChamber(template,state),rear);
        const topo=getTopologyDiagram(template,state);
        const frontNodes=topo.nodes.filter(n=>n.id==="throat-chamber");
        const rearNodes=topo.nodes.filter(n=>["rear","back","rear-chamber"].includes(n.id));
        assert.equal(frontNodes.length,Number(front),id);
        assert.equal(rearNodes.length,Number(rear),id);
        assert.equal(topo.nodes.filter(n=>n.kind==="closed").length,topologyDiagrams[id].nodes.filter(n=>n.kind==="closed").length,id);
        assert.ok(topo.edges.every(e=>topo.nodes.some(n=>n.id===e.from)&&topo.nodes.some(n=>n.id===e.to)),id);
        const parts=flat(renderCabinetPreview(template,state));
        assert.equal(parts.filter(n=>n.attrs["data-component"]==="throat-chamber").length,Number(front),id);
        assert.equal(parts.filter(n=>n.attrs["data-component"]==="rear-chamber").length,Number(rear),id);
        assert.ok(!JSON.stringify(parts).match(/NaN|Infinity|undefined/),id);
      }
    }
    const vented={values:{Vtc:0,Atc:0,rear_kind:"vented",Vrc:10,Lrc:15,Ap:100,Lpt:10}};
    const diagram=getTopologyDiagram({id:"front-loaded"},vented);
    assert.ok(diagram.nodes.some(n=>n.id==="rear-port"&&n.kind==="port"));
    assert.ok(diagram.nodes.some(n=>n.id==="rear-air"&&n.kind==="air"));
  }finally{if(before===undefined)delete globalThis.document;else globalThis.document=before;}
});

test("chamber topology follows custom tap and stub stations instead of stock numbering",()=>{
  const main=Array.from({length:7},()=>({a:100,b:100,l:15,profile:"Con"}));
  const values={Vtc:1200,Atc:500,rear_kind:"closed",Vrc:10,Lrc:15};
  const first=getTopologyDiagram({id:"th"},{values,taps:[3,7],sections:{main}});
  assert.ok(first.nodes.some(n=>n.label==="S3 · tap 1"));
  assert.ok(first.nodes.some(n=>n.label==="S7 · tap 2"));
  assert.ok(first.edges.some(e=>e.from==="throat-chamber"&&e.to==="s3"));
  assert.ok(first.edges.some(e=>e.from==="rear-chamber"&&e.to==="s7"));
  const moved=getTopologyDiagram({id:"th"},{values,taps:[2,5],sections:{main}});
  assert.ok(moved.edges.some(e=>e.from==="throat-chamber"&&e.to==="s2"));
  assert.ok(moved.edges.some(e=>e.from==="rear-chamber"&&e.to==="s5"));
  const stub=getTopologyDiagram({id:"sh1"},{values:{...values,stub_station:8},sections:{main}});
  assert.ok(stub.edges.some(e=>e.from==="s8"&&e.to==="stub"));
  assert.ok(stub.nodes.some(n=>n.label==="S8 · mouth"));
});

test("compound and loaded topology diagrams preserve actual draft segment counts and connections",()=>{
  const segments=n=>Array.from({length:n},()=>({a:100,b:150,l:20,profile:"Con"}));
  const compound={id:"ch2",values:{front_entry_station:4,rear_entry_station:1,Vtc:1000,Atc:100},sections:{front:segments(6),rear:segments(3)}};
  const result=getTopologyDiagram({id:compound.id},compound);
  assert.match(result.description,/Front horn: 6 segments, entry S4/);
  assert.match(result.description,/Rear horn: 3 segments, entry S1/);
  assert.ok(result.nodes.some(n=>n.id==="fin"&&n.label.includes("S4")));
  assert.ok(result.edges.some(e=>e.from==="fin"&&e.to==="fdead"&&e.label==="3 closed segments"));
  assert.ok(result.edges.some(e=>e.from==="throat-chamber"&&e.to==="fin"));
  const moved=getTopologyDiagram({id:"ch2"},{...compound,values:{...compound.values,front_entry_station:2}});
  assert.ok(moved.nodes.some(n=>n.id==="fin"&&n.label.includes("S2")));
  for(const n of [1,2,7]){
    const front=getTopologyDiagram({id:"front-loaded"},{values:{rear_kind:"none"},sections:{main:segments(n)}});
    assert.ok(front.nodes.some(node=>node.id==="mouth"&&node.label.includes("S"+(n+1))));
    assert.equal(front.edges.filter(e=>e.kind==="duct").length,n===1?1:2);
  }
  const stub=getTopologyDiagram({id:"sh1"},{values:{stub_station:2},sections:{main:segments(3),stub:segments(4)}});
  assert.ok(stub.edges.some(e=>e.to==="stub"&&e.label==="4 stub segments"));
});
