import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRecordTabs,duplicateRecordSnapshot} from '../record-tabs.js';
class Element {
  constructor(){this.children=[];this.attrs={};this.dataset={};this.events={};this.value='';}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]}
  removeAttribute(k){delete this.attrs[k]}
  addEventListener(k,fn){(this.events[k]??=[]).push(fn)}
  click(){this.events.click?.forEach(fn=>fn({}))}
  append(...nodes){nodes.forEach(n=>{n.parent=this;this.children.push(n)})}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  insertBefore(n,after){if(n.parent)n.remove();const i=this.children.indexOf(after);this.children.splice(i<0?this.children.length:i,0,n);n.parent=this}
  remove(){const c=this.parent.children;c.splice(c.indexOf(this),1);this.parent=null}
  get firstElementChild(){return this.children[0]??null}
  get nextElementSibling(){return this.parent?.children[this.parent.children.indexOf(this)+1]??null}
  contains(n){return this===n||this.children.some(c=>c.contains(n))}
  getBoundingClientRect(){return {left:0,right:100}}
}
const byClass=(node,cls)=>node.className===cls?node:node.children.map(c=>byClass(c,cls)).find(Boolean);
test('record names toggle comparison inclusion without changing the active record',()=>{
 const original=globalThis.document;globalThis.document={createElement:()=>new Element(),activeElement:null};
 try{
   const host=new Element(),info=new Element(),comparison=new Element(),selected=[],toggled=[];
   const tabs=[{id:'a',name:'First'},{id:'b',name:'Second'}];
   const ui=createRecordTabs({tabsHost:host,infoHost:info,compareHost:comparison,onSelect:id=>selected.push(id),onNew(){},onClose(){},onMeta(){},onCompareRecord:(id,include)=>toggled.push([id,include])});
   const render=(compareEnabled,compareIds=[])=>ui.render({tabs,activeId:'a',compareEnabled,compareIds});
   render(false);const list=byClass(host,'hr-record-tablist');
   const b=byClass(list.children[1],'hr-record-tab');
   b.click();assert.deepEqual(selected,['b']);
   render(true,['a']);assert.equal(b.children[0].className,'hr-record-tab-include');assert.equal(b.children[0].hidden,false);assert.equal(b.children[0].dataset.checked,'false');b.click();assert.deepEqual(toggled,[['b',true]]);
   render(true,['a','b']);assert.equal(b.children[0].dataset.checked,'true');b.click();assert.deepEqual(toggled,[['b',true],['b',false]]);
   assert.equal(list.children[0].dataset.selected,'true');assert.deepEqual(selected,['b']);
   render(false);b.click();assert.deepEqual(selected,['b','b']);
 }finally{globalThis.document=original}
});
test('Notes is a single active-record action and toggles the existing editor',()=>{
 const original=globalThis.document;globalThis.document={createElement:()=>new Element(),activeElement:null};
 try{
   const host=new Element(),info=new Element(),comparison=new Element(),changes=[];
   const tabs=[{id:'a',name:'First',comments:'one'},{id:'b',name:'Second',comments:'two'}];
   const ui=createRecordTabs({tabsHost:host,infoHost:info,compareHost:comparison,onSelect(){},onNew(){},onClose(){},onMeta:(id,meta)=>changes.push([id,meta])});
   const list=byClass(host,'hr-record-tablist');
   const notesA=()=>byClass(list.children[0],'hr-record-tab-notes');
   const notesB=()=>byClass(list.children[1],'hr-record-tab-notes');
   const metadata=()=>byClass(info,'hr-record-info-details');
   ui.render({tabs,activeId:'a'});assert.equal(notesA().hidden,false);assert.equal(notesB().hidden,true);
   notesA().click();assert.equal(metadata().open,true);assert.equal(notesA().getAttribute('aria-expanded'),'true');
   const comments=byClass(info,'hr-record-info-comments');
   assert.equal(comments.value,'one');comments.value='updated';comments.events.input[0]();
   assert.equal(changes[0][0],'a');assert.equal(changes[0][1].comments,'updated');
   notesA().click();assert.equal(metadata().open,false);
   ui.render({tabs,activeId:'b'});assert.equal(notesA().hidden,true);assert.equal(notesB().hidden,false);
   notesB().click();assert.equal(comments.value,'two');assert.equal(notesB().getAttribute('aria-expanded'),'true');
 }finally{globalThis.document=original}
});

test('duplication creates an independent unsaved record with no library linkage or history',()=>{
 const source={id:'r1',name:'Bandpass',comments:'design notes',record:{id:'bp6s',values:{Eg:2.83},sections:{main:[{a:100}]},drivers:{rows:[{count:1}]},signal:{filters:[{gain:2}]},hornrespDriver:{extra:{Xmech:30}}},roomGain:{freq:[20],gainDb:[3]},libraryLink:{id:'saved'},history:{undo:[1]},cached:{result:1}};
 const {record,options}=duplicateRecordSnapshot(source,['Bandpass']);
 assert.equal(options.name,'Bandpass - Copy');assert.equal(options.defaultName,options.name);
 assert.equal(options.dirty,true);assert.equal(options.libraryLink,null);assert.equal(options.comments,source.comments);
 assert.deepEqual(record,source.record);assert.deepEqual(options.roomGain,source.roomGain);
 record.values.Eg=12;record.sections.main[0].a=50;record.drivers.rows[0].count=2;record.signal.filters[0].gain=8;record.hornrespDriver.extra.Xmech=40;options.roomGain.gainDb[0]=9;
 assert.equal(source.record.values.Eg,2.83);assert.equal(source.record.sections.main[0].a,100);assert.equal(source.record.drivers.rows[0].count,1);assert.equal(source.record.signal.filters[0].gain,2);assert.equal(source.record.hornrespDriver.extra.Xmech,30);assert.equal(source.roomGain.gainDb[0],3);
 assert.equal(duplicateRecordSnapshot(source,['Bandpass - Copy']).options.name,'Bandpass - Copy (2)');
 assert.equal(duplicateRecordSnapshot({record:{},defaultName:'Example'}).options.name,'Example - Copy');
 assert.equal(duplicateRecordSnapshot({record:{},name:'a'.repeat(120)}).options.name.length,120);
 assert.throws(()=>duplicateRecordSnapshot({kind:'comparison'}));
});
