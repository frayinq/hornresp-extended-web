import test from 'node:test';
import assert from 'node:assert/strict';
import {createGraphSettings} from '../graph-settings.js';
import {moveGraphOrder,GRAPH_CATALOG} from '../graph-catalog.js';
class Element{
  constructor(doc,tag){this.doc=doc;this.tag=tag;this.children=[];this.events=new Map();this.attrs={};this.dataset={};this.open=false;this.hidden=false;this.style={};}
  append(...items){for(const item of items)this.insertBefore(item,null)}
  prepend(item){this.insertBefore(item,this.children[0])}
  insertBefore(item,before){if(item.parent){const i=item.parent.children.indexOf(item);item.parent.children.splice(i,1)}const i=this.children.indexOf(before);this.children.splice(i<0?this.children.length:i,0,item);item.parent=this}
  setAttribute(k,v){this.attrs[k]=String(v)}
  addEventListener(k,fn,opts){const a=this.events.get(k)??[];a.push([fn,opts]);this.events.set(k,a)}
  dispatch(k,values={}){for(const [fn,opts] of [...(this.events.get(k)??[])]){fn({target:this,preventDefault(){},stopPropagation(){},...values});if(opts?.once)this.events.set(k,this.events.get(k).filter(x=>x[0]!==fn))}}
  focus(){this.doc.activeElement=this}
  click(){this.dispatch('click')}
  showModal(){this.open=true}
  close(){this.open=false;this.dispatch('close')}
}
const all=(node,p)=>[...(p(node)?[node]:[]),...node.children.flatMap(n=>all(n,p))];
const cls=(node,name)=>all(node,n=>(n.className??'').split(' ').includes(name))[0];
const btn=(node,label)=>all(node,n=>n.tag==='button'&&n.textContent===label)[0];
test('Graph settings entry presents scoped controls and retains visibility, reorder, axes, preferences and focus behavior',()=>{
 const doc={createElement(tag){return new Element(this,tag)},querySelector(sel){if(sel==='dialog[open]')return all(this.body,n=>n.tag==='dialog'&&n.open)[0]??null}};
 doc.body=doc.createElement('body');const trigger=doc.createElement('button');doc.body.append(trigger);
 let order=GRAPH_CATALOG.map(g=>g.id),visible=new Set(order.slice(0,2)),remember=true,sync=false,axes={frequency:{min:10,max:2000}},child,axisEdits=[];
 const defaults=()=>GRAPH_CATALOG.map(g=>g.id);
 const ui=createGraphSettings({document:doc,trigger,definitions:GRAPH_CATALOG,
   getVisibility:()=>[...visible],setVisible:(id,show)=>show?visible.add(id):visible.delete(id),restoreDefaults:()=>visible=new Set(defaults()),
   getAxisConfig:()=>axes,resetAxes:()=>axes={frequency:{min:10,max:2000}},editAxes:(...args)=>{axisEdits.push(args);child=doc.createElement('dialog');doc.body.append(child);child.showModal();return child},
   getOrder:()=>order,moveGraph:(id,delta)=>order=moveGraphOrder(order,id,delta),resetOrder:()=>order=defaults(),
   getRemember:()=>remember,setRemember:value=>remember=value,getSyncTrace:()=>sync,setSyncTrace:value=>sync=value});
 trigger.click();assert(ui.dialog.open);assert.equal(trigger.attrs['aria-controls'],'graph-settings-dialog');
 const layout=cls(ui.dialog,'hr-graph-settings-layout'),side=cls(ui.dialog,'hr-graph-settings-sidebar'),list=cls(layout,'hr-graph-settings-list');
 assert.equal(cls(layout,'hr-graph-settings-count').textContent,'2 of '+order.length);
 assert.ok(btn(layout,'Reset visibility'));assert.ok(btn(layout,'Reset order'));assert.equal(btn(layout,'Reset axis limits'),undefined);
 assert.ok(btn(side,'Reset axis limits'));assert.equal(cls(side,'hr-graph-settings-axis-status').textContent,'10 Hz – 2 kHz');
 const first=list.children[0],checkbox=cls(first,'hr-graph-settings-check').children[0],handle=cls(first,'hr-graph-settings-drag');
 checkbox.checked=false;checkbox.dispatch('change');assert(!visible.has(order[0]));
 const firstId=first.dataset.graphId;handle.dispatch('keydown',{key:'ArrowDown'});assert.equal(order[1],firstId);assert.equal(list.children[1],first);assert.equal(doc.activeElement,handle);
 btn(layout,'Reset order').click();assert.equal(order[0],firstId);assert(!visible.has(firstId));
 btn(layout,'Reset visibility').click();assert.equal(visible.size,order.length);assert.equal(order[0],firstId);
 const checks=all(side,n=>n.tag==='input');checks[0].checked=false;checks[0].dispatch('change');checks[1].checked=true;checks[1].dispatch('change');assert.equal(remember,false);assert.equal(sync,true);
 const edit=btn(side,'Edit range…');edit.click();assert(!ui.dialog.open);assert(child.open);assert.equal(axisEdits[0][3],'x');
 axes={frequency:{min:20,max:4000}};child.close();assert(ui.dialog.open);assert.equal(doc.activeElement,edit);assert.equal(cls(side,'hr-graph-settings-axis-status').textContent,'20 Hz – 4 kHz');
 btn(side,'Reset axis limits').click();assert.deepEqual(axes.frequency,{min:10,max:2000});assert.equal(visible.size,order.length);
 btn(ui.dialog,'Close').click();assert(!ui.dialog.open);assert.equal(doc.activeElement,trigger);
});

test('Unavailable graph is hidden and not counted; restoring availability retains preference and order',()=>{
 const doc={createElement(tag){return new Element(this,tag)},querySelector(){return null}};
 doc.body=doc.createElement('body');
 const trigger=doc.createElement('button'),hidden='acoustic-impedance';
 let order=['power',hidden,'excursion',...GRAPH_CATALOG.map(g=>g.id).filter(id=>!['power',hidden,'excursion'].includes(id))],available=false;
 let visible=new Set(order);
 const ui=createGraphSettings({document:doc,trigger,definitions:GRAPH_CATALOG,getVisibility:()=>[...visible],isAvailable:id=>id!==hidden||available,
   setVisible:(id,show)=>show?visible.add(id):visible.delete(id),restoreDefaults:()=>{},getAxisConfig:()=>({}),getOrder:()=>order,moveGraph:(id,delta)=>order=moveGraphOrder(order,id,delta)});
 const list=cls(ui.dialog,'hr-graph-settings-list'),entry=list.children.find(n=>n.dataset.graphId===hidden);
 assert.equal(entry.hidden,true);assert.equal(cls(ui.dialog,'hr-graph-settings-count').textContent,'9 of 9');assert(visible.has(hidden));
 const first=list.children.find(n=>n.dataset.graphId==='power');
 cls(first,'hr-graph-settings-drag').dispatch('keydown',{key:'ArrowDown'});
 assert.equal(order.indexOf('power'),2);assert(visible.has(hidden));
 available=true;ui.refresh();assert.equal(entry.hidden,false);assert.equal(cls(ui.dialog,'hr-graph-settings-count').textContent,'10 of 10');
 available=false;ui.refresh();assert.equal(entry.hidden,true);assert(visible.has(hidden));
});
