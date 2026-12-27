import test from 'node:test';
import assert from 'node:assert/strict';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
import {driverPickerRow,createDriverPickerList} from '../driver-picker-list.js';
const valid=BUNDLED_DRIVERS.filter(d=>driverPickerRow(d).sle);
test('badge is based on data and separate from the name, including unlabeled bundled and local drivers',()=>{
 assert.equal(valid.length,4);
 const d=valid.find(x=>x.name==='Dayton MX15 D2 (Series)');
 assert.deepEqual(driverPickerRow(d),{name:'Dayton MX15 D2 (Series)',sle:true});
 assert.deepEqual(driverPickerRow({...d,name:'Saved custom - [SLE]'}),{name:'Saved custom - [SLE]',sle:true});
 assert.deepEqual(driverPickerRow({name:'Invalid - [SLE]',driver:{hornrespDriver:{extra:{SemiInductance:1}}}}),{name:'Invalid - [SLE]',sle:false});
});

class Node {
 constructor(){this.children=[];this.attrs={};this.events={};this.dataset={};this.scrollTop=0;this.clientHeight=150;this.offsetTop=0;this.offsetHeight=24}
 append(...nodes){this.children.push(...nodes)}
 prepend(...nodes){this.children.unshift(...nodes)}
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
  assert.equal(box.element.children.filter(o=>o.children.length===2).length,4);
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

test('shared listbox supports record labels and topology badges without driver-only decoration',()=>{
 const old=globalThis.document;globalThis.document={createElement:()=>new Node()};
 try{
  const box=createDriverPickerList(new Node(),'Local records',{hideCaption:true,describeRow:entry=>({name:entry.name,badge:entry.topology,badgeTitle:'Topology '+entry.topology})});
  box.setRows([{name:'One',topology:'TH'},{name:'Two',topology:'BP6S'}],1);
  assert.equal(box.selectedIndex,1);assert.equal(box.element.children[1].children[1].textContent,'BP6S');
  assert.equal(box.element.children[1].children[1].title,'Topology BP6S');
  box.element.dispatchEvent({type:'keydown',key:'Home',preventDefault(){}});
  assert.equal(box.selectedIndex,0);
 }finally{globalThis.document=old}
});

test('empty-list message is inside the results, accessible, and never selectable; real results clear it',()=>{
 const old=globalThis.document;globalThis.document={createElement:()=>new Node()};
 try{
  const box=createDriverPickerList(new Node(),'Saved records');
  box.setRows([],-1,'No records yet');
  const message=box.element.children[0];
  assert.equal(message.textContent,'No records yet');assert.equal(message.attrs.role,'status');
  assert.equal(box.element.attrs['aria-describedby'],message.id);
  assert.equal(box.selectedIndex,-1);assert.equal(box.element.attrs['aria-activedescendant'],undefined);
  box.element.dispatchEvent({type:'keydown',key:'ArrowDown',preventDefault(){}});
  assert.equal(box.selectedIndex,-1);
  box.setRows(BUNDLED_DRIVERS,0,'No matching drivers');
  assert.equal(box.element.attrs['aria-describedby'],undefined);assert.equal(box.element.children.length,BUNDLED_DRIVERS.length);
 }finally{globalThis.document=old}
});

import {driverPickerMatchesBadges} from "../driver-picker-list.js";
test("source and SLE badge filters combine without inventing SLE flags",()=>{
 const sle={builtIn:true,driver:{hornrespDriver:{extra:{rePrime:0,Leb:0,semiLe:1,Ke:.3,Rss:4}}}};
 const ordinary={builtIn:true,driver:{hornrespDriver:{extra:{SemiInductance:1}}}};
 const local={...sle,builtIn:false};
 assert.equal(driverPickerMatchesBadges(sle,{source:"bundled",sle:"sle"}),true);
 assert.equal(driverPickerMatchesBadges(ordinary,{source:"bundled",sle:"sle"}),false);
 assert.equal(driverPickerMatchesBadges(local,{source:"bundled",sle:"sle"}),false);
 assert.equal(driverPickerMatchesBadges(local,{source:"local",sle:"sle"}),true);
 assert.equal(driverPickerMatchesBadges(ordinary,{}),true);
});

test("record row secondary label remains within the same selectable option and keeps topology badge",()=>{
 const old=globalThis.document;globalThis.document={createElement:()=>new Node()};
 try{
  const box=createDriverPickerList(new Node(),"Local records",{describeRow:entry=>entry});
  box.setRows([{name:"My record",secondary:"2 × SQL 12 · Series",badge:"TH"}]);
  const option=box.element.children[0],labels=option.children[0];
  assert.equal(option.attrs.role,"option");assert.equal(labels.children[0].children[0].textContent,"TH");
  assert.equal(labels.children[0].children[1].textContent,"My record");
  assert.equal(labels.children[1].textContent,"2 × SQL 12 · Series");assert.equal(labels.children[1].title,"2 × SQL 12 · Series");
  assert.equal(box.selectedIndex,0);
 }finally{globalThis.document=old}
});

test("exclusion combines with other driver filter families and only respects actual flags",()=>{
 const bundled={builtIn:true,driver:{hornrespDriver:{extra:{rePrime:0,Leb:0,semiLe:1,Ke:.3,Rss:4}}}};
 const local={...bundled,builtIn:false};
 assert.equal(driverPickerMatchesBadges(bundled,{source:{include:"all",exclude:["local"]},sle:"sle"}),true);
 assert.equal(driverPickerMatchesBadges(local,{source:{include:"all",exclude:["local"]},sle:"sle"}),false);
 assert.equal(driverPickerMatchesBadges(bundled,{source:"bundled",sle:{include:"all",exclude:["sle"]}}),false);
});
test("record room badge follows enabled state without becoming a separate option",()=>{
 const old=globalThis.document;globalThis.document={createElement:()=>new Node()};
 try{
  const box=createDriverPickerList(new Node(),"Records",{describeRow:entry=>entry});
  box.setRows([{name:"One",secondary:"SQL 12",badge:"TH",roomBadge:{text:"ROOM",title:"Room response off · Cabin",enabled:false}}]);
  const row=box.element.children[0],badge=row.children[0].children[0].children.at(-1);
  assert.equal(badge.textContent,"ROOM off");assert.equal(badge.dataset.enabled,"false");assert.equal(badge.title,"Room response off · Cabin");
  assert.equal(row.attrs.role,"option");
 }finally{globalThis.document=old}
});
