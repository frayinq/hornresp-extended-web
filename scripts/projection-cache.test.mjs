import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathCandidates} from '../direct-size-model.js';
import {drawOffsetBandpassProjection} from '../offset-bandpass-projection.js';
class Element{
 constructor(tag){this.tag=tag;this.attrs={};this.children=[];}
 setAttribute(k,v){this.attrs[k]=String(v)}
 removeAttribute(k){delete this.attrs[k]}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 cloneNode(deep){const node=new Element(this.tag);node.attrs={...this.attrs};node.textContent=this.textContent;if(deep)node.children=this.children.map(c=>typeof c==='string'?c:c.cloneNode(true));return node}
}
const svg=(tag,attrs={},txt)=>{const e=new Element(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.textContent=txt;return e};
const chamber=(id,v,d)=>({id,kind:'chamber',volume:v,depth:d,label:id});
const port=(id,area,depth)=>({id,kind:'port',area,depth,diam:2*Math.sqrt(area/Math.PI),label:id});
test('workspace projection returns identical SVG and does no routing on exact tab return; edits, other tabs and units invalidate',()=>{
 const chambers=[chamber('chamber1',125,45),chamber('chamber2',50,18)];
 const data={id:'bp6s',chambers,offsets:[0,0],parts:[...chambers,port('port1',650,38.4),port('port2',300,44.7)],driverArea:731.1,driverDimensions:{},zeroSource:true};
 let calls=0;
 const render=(input,recordId='record-projection-test',display='metric')=>{
  const model=new Element('svg'),start=performance.now();
  const height=drawOffsetBandpassProjection(model,input,{svg,lengthLabel:String,areaLabel:String,volumeLabel:String,routeCandidates:(...args)=>{calls++;return pathCandidates(...args)},projectionCacheKey:{recordId,display}});
  return {height,model,ms:performance.now()-start};
 };
 const cold=render(data),coldCalls=calls;assert(coldCalls>0);
 const warm=render({...data,previousProjection:data.projectionView});assert.equal(calls,coldCalls);assert.equal(warm.height,cold.height);assert.deepEqual(warm.model,cold.model);assert.notEqual(warm.model.children[0],cold.model.children[0]);
 console.log('projected geometry timings: cold='+cold.ms.toFixed(1)+'ms warm='+warm.ms.toFixed(1)+'ms route calls='+coldCalls+'/0');
 const other=render(data,'record-other');assert(calls>coldCalls);
 const afterOther=calls;render(data);assert.equal(calls,afterOther);
 render(data,'record-projection-test','imperial');assert(calls>afterOther);
 const afterUnits=calls;const edited=structuredClone(data);edited.parts.find(p=>p.id==='port1').depth+=1;render(edited,'record-projection-test','imperial');assert(calls>afterUnits);
 assert.equal(cold.model.attrs['data-illustrative'],'true');assert.match(cold.model.attrs['aria-label'],/no verified full-size 2D fit/);
});
test('fresh workspace creates both starter records then activates exactly one',async()=>{
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const block=app.slice(app.indexOf('if(!restored){',app.indexOf('if(restored&&!workspaceSession.switched)')),app.indexOf('if(!current && !activeTab())'));
 assert.match(block,/tabs\.push\(first\)/);
 assert.match(block,/tabs\.push\(nextTab\(cleanState\(starters\[1\]\)/);
 assert.equal([...block.matchAll(/selectRecordTab\(/g)].length,1);
 assert.doesNotMatch(block,/addRecordTab\(/);
});
