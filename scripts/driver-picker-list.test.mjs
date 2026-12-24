import test from 'node:test';
import assert from 'node:assert/strict';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
import {driverPickerRow,createDriverPickerList} from '../driver-picker-list.js';
const valid=BUNDLED_DRIVERS.filter(d=>driverPickerRow(d).sle);
test('badge is based on data and separate from the name, including unlabeled bundled and local drivers',()=>{
 assert.equal(valid.length,5);
 const d=valid.find(x=>x.name==='dayton mx15');
 assert.deepEqual(driverPickerRow(d),{name:'dayton mx15',sle:true});
 assert.deepEqual(driverPickerRow({...d,name:'Saved custom - [SLE]'}),{name:'Saved custom - [SLE]',sle:true});
 assert.deepEqual(driverPickerRow({name:'Invalid - [SLE]',driver:{hornrespDriver:{extra:{SemiInductance:1}}}}),{name:'Invalid - [SLE]',sle:false});
});

class Node {
 constructor(){this.children=[];this.attrs={};this.events={};this.dataset={};this.scrollTop=0;this.clientHeight=150;this.offsetTop=0;this.offsetHeight=24}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes;nodes.forEach((n,i)=>n.offsetTop=i*24)}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k]}
 addEventListener(k,f){(this.events[k]??=[]).push(f)}
 dispatchEvent(e){for(const f of this.events[e.type]??[])f(e)}
 focus(){}
 contains(n){return this.children.includes(n)}
 closest(){return this}
}
test('listbox selects and preserves visible active descendant, keyboard navigation, and selection on refresh',()=>{
 const old=globalThis.document;globalThis.document={createElement:()=>new Node()};
 try{
  const box=createDriverPickerList(new Node(),'Stored drivers');
  box.setRows(BUNDLED_DRIVERS,0);assert.equal(box.selectedIndex,0);
  assert.equal(box.element.attrs.role,'listbox');
  assert.equal(box.element.children.filter(o=>o.children.length===2).length,5);
  box.element.dispatchEvent({type:'keydown',key:'End',preventDefault(){}});
  assert.equal(box.selectedIndex,BUNDLED_DRIVERS.length-1);
  assert.ok(box.element.scrollTop>0);
  assert.equal(box.element.attrs['aria-activedescendant'],box.element.children.at(-1).id);
  box.setRows(valid,1);assert.equal(box.selectedIndex,1);
  box.element.dispatchEvent({type:'keydown',key:'ArrowUp',preventDefault(){}});
  assert.equal(box.selectedIndex,0);
  box.setRows([]);assert.equal(box.selectedIndex,-1);assert.equal(box.element.attrs['aria-activedescendant'],undefined);
 }finally{globalThis.document=old}
});
