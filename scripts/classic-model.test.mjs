import test from 'node:test';
import assert from 'node:assert/strict';
import {topologyDiagrams,getClassicTopologyDiagram} from '../topology-diagram-data.js';
import {renderTopologyDiagram} from '../topology-diagram.js';
class E{
 constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];}
 setAttribute(k,v){this.attrs[k]=String(v);}
 append(...nodes){this.children.push(...nodes);}
}
const flatten=n=>[n,...n.children.flatMap(flatten)];
function render(data,classic=true){
 const before=globalThis.document;globalThis.document={createElement:tag=>new E(tag),createElementNS:(_,tag)=>new E(tag)};
 try{return flatten(renderTopologyDiagram(data,{classic}));}
 finally{globalThis.document=before;}
}
test('classic schematic is a neutral circle-symbol presentation of all verified family connections',()=>{
 for(const [id,diagram] of Object.entries(topologyDiagrams)){
  const nodes=render(diagram),source=diagram.nodes.filter(n=>n.kind==='driver');
  assert.ok(nodes.some(n=>n.attrs['data-model-style']==='classic'),id);
  assert.equal(nodes.filter(n=>n.attrs['data-classic-driver']).length,source.length,id);
  assert.ok(nodes.every(n=>n.attrs.class!=='hr-topo-driver-cone'),id);
  const connections=nodes.filter(n=>n.attrs['data-from']).map(n=>n.attrs['data-from']+':'+n.attrs['data-to']);
  assert.ok(diagram.edges.every(e=>connections.includes(e.from+':'+e.to)),id);
  assert.ok(!/NaN|Infinity/.test(JSON.stringify(nodes)),id);
 }
 const stock=render(topologyDiagrams.bp6s,false);
 assert.ok(stock.some(n=>n.attrs.class==='hr-topo-driver-cone'),'wizard illustration unchanged');
});
test('classic tapped-horn marks follow selected stations and distinguish multiple independent mounts',()=>{
 const sections={main:Array.from({length:8},()=>({a:100,b:200,l:30,profile:'Con'}))};
 const template={id:'th',mode:'tapped',family:'horn'};
 for(const taps of [[2,4],[3,7],[2,8]]){
  const data=getClassicTopologyDiagram(template,{sections,taps,values:{}});
  assert.deepEqual(render(data).filter(n=>n.attrs['data-classic-tap-station']).map(n=>+n.attrs['data-classic-tap-station']),taps);
 }
 const multi=getClassicTopologyDiagram(template,{sections,taps:[2,4],values:{},drivers:{rows:[{taps:[2,4]},{taps:[3,7]}]}});
 const marked=render(multi).filter(n=>n.attrs['data-classic-tap-station']).map(n=>+n.attrs['data-classic-tap-station']);
 assert.deepEqual(marked,[2,3,4,7]);
 assert.ok(multi.edges.some(e=>e.from==='drive2'&&e.to==='s7'));
});
