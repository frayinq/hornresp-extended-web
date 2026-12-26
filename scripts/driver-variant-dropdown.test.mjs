import test from 'node:test';
import assert from 'node:assert/strict';
import {driverVariantChoices,pluralCount,createDriverVariantDropdown} from '../driver-variant-dropdown.js';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
import {enrichBundledDriver} from '../driver-library-metadata.js';
const seed=BUNDLED_DRIVERS.find(e=>e.name==='Dayton MX15 D2 (Series)');
const items=['Third source','First source','Second source'].map((name,i)=>({name,builtIn:false,driver:{...structuredClone(seed.driver),hornrespDriver:{...structuredClone(seed.driver.hornrespDriver),libraryMetadata:{brand:'Test brand',model:'Test model',size:'15',coil:'D2',wiring:i===2?'series':undefined}}}}));
test('variant labels never repeat family/alias, SLE is data-driven, identical configurations get stable set numbers',()=>{
 const rows=driverVariantChoices(items);
 assert.deepEqual(rows.map(({label,sle,set})=>({label,sle,set})),[
  {label:'D2 · Wiring unknown',sle:true,set:2},
  {label:'D2 · Wiring unknown',sle:true,set:1},
  {label:'D2 · Series',sle:true,set:undefined}
 ]);
 const reversed=driverVariantChoices([...items].reverse());
 assert.deepEqual(new Map(rows.map(r=>[r.key,r.set])),new Map(reversed.map(r=>[r.key,r.set])));
 assert.ok(rows.every(r=>!/source|brand|model/i.test(r.label)));
 const mx=BUNDLED_DRIVERS.filter(e=>['dayton mx15','Dayton MX15 D2 (Series)','Dayton MX15-22'].includes(e.name)).map(e=>({...enrichBundledDriver(e),builtIn:true}));
 const variants=driverVariantChoices(mx);
 assert.deepEqual(variants.map(v=>[v.label,v.sle]),[['D2 · Wiring unknown',true],['D2 · Series',true],['D2 · Wiring unknown',false]]);
 assert.ok(variants.every(v=>!v.set));
 assert.equal(pluralCount(1,'model'),'1 model');assert.equal(pluralCount(1,'measurement'),'1 measurement');
 assert.equal(pluralCount(0,'model'),'0 models');assert.equal(pluralCount(2,'measurement'),'2 measurements');
});
class Target{
 listeners=new Map();
 addEventListener(k,fn){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(fn)}
 removeEventListener(k,fn){this.listeners.get(k)?.delete(fn)}
 emit(k,event={}){for(const fn of [...(this.listeners.get(k)||[])])fn(event)}
}
class Node extends Target{
 constructor(doc,tag){super();this.ownerDocument=doc;this.tagName=tag;this.attrs={};this.children=[];this.dataset={};this.style={};this.scrollTop=0;this.offsetTop=0;this.offsetHeight=20;this.clientHeight=60;this.isConnected=true;}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes;nodes.forEach((n,i)=>n.offsetTop=i*20)}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k]}
 contains(n){return this===n||this.children.some(c=>c.contains(n))}
 focus(){this.ownerDocument.activeElement=this}
 remove(){this.isConnected=false}
}
test('combobox keyboard, click-away, pointer selection and close cleanup retain exact variant key',()=>{
 const doc=new Target();doc.defaultView=new Target();doc.createElement=tag=>new Node(doc,tag);
 const host=doc.createElement('div'),selected=[];
 const box=createDriverVariantDropdown(host,{onChange:key=>selected.push(key)});
 const trigger=box.trigger,popup=box.element.children[1],rows=driverVariantChoices(items);
 const press=key=>{const e={key,preventDefault(){this.prevented=true},stopPropagation(){this.stopped=true}};trigger.emit('keydown',e);return e;};
 box.setRows(rows,rows[0].key);
 assert.equal(trigger.attrs.role,'combobox');assert.equal(trigger.attrs['aria-expanded'],'false');
 assert.equal(popup.children[0].children.at(-1).textContent,'SLE');
 assert.ok(trigger.attrs['aria-label'].includes('Set 2'));
 press('ArrowDown');assert.equal(trigger.attrs['aria-expanded'],'true');
 assert.equal(trigger.attrs['aria-activedescendant'],popup.children[0].id);
 press('End');assert.equal(trigger.attrs['aria-activedescendant'],popup.children[2].id);
 press('Enter');assert.deepEqual(selected,[rows[2].key]);assert.equal(trigger.attrs['aria-expanded'],'false');assert.equal(doc.activeElement,trigger);
 box.setRows(rows,rows[2].key);press('ArrowUp');assert.equal(trigger.attrs['aria-activedescendant'],popup.children[2].id);
 const escape=press('Escape');assert.ok(escape.prevented&&escape.stopped);assert.equal(trigger.attrs['aria-expanded'],'false');
 press('ArrowDown');const outside=doc.createElement('button');outside.focus();doc.emit('pointerdown',{target:outside});
 assert.equal(doc.activeElement,outside);assert.equal(trigger.attrs['aria-expanded'],'false');
 press('ArrowDown');popup.children[1].emit('click');assert.deepEqual(selected,[rows[2].key,rows[1].key]);
 press('ArrowDown');press('Tab');assert.equal(trigger.attrs['aria-expanded'],'false');assert.equal(doc.listeners.get('pointerdown').size,0);
 box.setRows([],null);assert.equal(trigger.disabled,true);box.destroy();
});
