import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRecordTabs,duplicateRecordSnapshot} from '../record-tabs.js';
class Element {
  constructor(){this.children=[];this.attrs={};this.dataset={};this.events={};this.value='';}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]}
  removeAttribute(k){delete this.attrs[k]}
  addEventListener(k,fn){(this.events[k]??=[]).push(fn)}
  click(){if(this.type==='checkbox'){this.checked=!this.checked;this.events.change?.forEach(fn=>fn({}))}this.events.click?.forEach(fn=>fn({}))}
  focus(){document.activeElement=this}
  append(...nodes){nodes.forEach(n=>{n.parent=this;this.children.push(n)})}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  insertBefore(n,after){if(n.parent)n.remove();const i=this.children.indexOf(after);this.children.splice(i<0?this.children.length:i,0,n);n.parent=this}
  remove(){const c=this.parent.children;c.splice(c.indexOf(this),1);this.parent=null}
  get firstElementChild(){return this.children[0]??null}
  get nextElementSibling(){return this.parent?.children[this.parent.children.indexOf(this)+1]??null}
  contains(n){return this===n||this.children.some(c=>c.contains(n))}
  getBoundingClientRect(){return {left:0,right:100}}
}
const byClass=(node,cls)=>(node.className||'').split(' ').includes(cls)?node:node.children.map(c=>byClass(c,cls)).find(Boolean);
test('comparison checkboxes include traces independently of record-name activation',()=>{
 const original=globalThis.document;globalThis.document={createElement:()=>new Element(),activeElement:null};
 try{
   const host=new Element(),info=new Element(),comparison=new Element(),selected=[],toggled=[];
   const tabs=[{id:'a',name:'First'},{id:'b',name:'Second'},{id:'legacy',name:'Old comparison',kind:'comparison'}];
   let activeId='a',compareEnabled=false,compareIds=['a'],ui;
   const render=()=>ui.render({tabs,activeId,compareEnabled,compareIds});
   ui=createRecordTabs({tabsHost:host,infoHost:info,compareHost:comparison,onSelect:id=>{selected.push(id);activeId=id;render()},onNew(){},onClose(){},onMeta(){},onCompareRecord:(id,include)=>{toggled.push([id,include]);compareIds=include?[...compareIds,id]:compareIds.filter(value=>value!==id);render()}});
   render();const list=byClass(host,'hr-record-tablist');
   const a=byClass(list.children[0],'hr-record-tab'),b=byClass(list.children[1],'hr-record-tab');
   const checkA=byClass(list.children[0],'hr-record-tab-include'),checkB=byClass(list.children[1],'hr-record-tab-include');
   const legacy=byClass(list.children[2],'hr-record-tab-include');
   assert.equal(checkB.hidden,true);assert.equal(checkB.tabIndex,-1);
   b.click();assert.deepEqual(selected,['b']);a.click();
   compareEnabled=true;render();
   assert.equal(list.getAttribute('role'),'tablist');assert.equal(b.getAttribute('role'),'tab');
   assert.equal(checkB.type,'checkbox');assert.equal(checkB.hidden,false);assert.equal(checkB.parent,b.parent);assert.equal(checkB.tabIndex,0);assert.equal(checkB.checked,false);
   assert.equal(checkB.getAttribute('aria-label'),'Include Second in comparison');assert.equal(legacy.hidden,true);
   checkB.focus();checkB.click();assert.deepEqual(toggled,[['b',true]]);
   assert.equal(activeId,'a');assert.equal(checkA.checked,true);assert.equal(checkB.checked,true);assert.equal(document.activeElement,checkB);
   b.click();assert.deepEqual(selected,['b','a','b']);assert.equal(activeId,'b');assert.equal(b.getAttribute('aria-selected'),'true');assert.equal(b.getAttribute('aria-label'),'Second');
   assert.equal(checkA.checked,true);assert.equal(checkB.checked,true);
   checkB.click();assert.deepEqual(toggled,[['b',true],['b',false]]);assert.equal(activeId,'b');assert.equal(checkB.checked,false);
   b.events.keydown[0]({key:'ArrowLeft',preventDefault(){}});assert.equal(activeId,'a');assert.equal(document.activeElement,a);
   assert.equal(checkA.checked,true);assert.equal(checkB.checked,false);
   compareEnabled=false;render();assert.equal(checkB.hidden,true);b.click();assert.equal(activeId,'b');
   compareEnabled=true;render();assert.equal(checkA.checked,true);assert.equal(checkB.checked,false);
 }finally{globalThis.document=original}
});
test('no visible notes action or tab-only mini editor remains',()=>{
 const original=globalThis.document;globalThis.document={createElement:()=>new Element(),activeElement:null};
 try{
   const host=new Element(),record=new Element(),comparison=new Element();
   const ui=createRecordTabs({tabsHost:host,recordHost:record,compareHost:comparison,onSelect(){},onNew(){},onClose(){},onMeta(){}});
   ui.render({tabs:[{id:'a',name:'First',comments:'one'},{id:'b',name:'Second',comments:'two'}],activeId:'a'});
   assert.equal(byClass(host,'hr-record-tab-notes'),undefined);
   assert.equal(record.children.length,0);
   assert.equal(byClass(host,'hr-record-tab').getAttribute('aria-controls'),record.id);
 }finally{globalThis.document=original}
});
test('double-click, F2 and context Rename share one inline name-only editor',()=>{
 const original=globalThis.document;globalThis.document={createElement:()=>new Element(),activeElement:null};
 try {
  const host=new Element(),info=new Element(),comparison=new Element(),changes=[];
  const tabs=[{id:'a',name:'First',comments:'one'},{id:'b',name:'Second',comments:'two'}];
  let ui;ui=createRecordTabs({tabsHost:host,infoHost:info,compareHost:comparison,onSelect:id=>ui.render({tabs,activeId:id}),onNew(){},onClose(){},onMeta:(id,meta)=>changes.push([id,meta])});
  ui.render({tabs,activeId:'a'});
  const list=byClass(host,'hr-record-tablist'),item=list.children[1],caption=byClass(item,'hr-record-tab-caption');
  const event={preventDefault(){},stopPropagation(){}};
  caption.events.dblclick[0](event);
  let input=byClass(item,'hr-record-tab-rename');assert.equal(input.value,'Second');
  input.value='Revised';input.events.keydown[0]({...event,key:'Enter'});
  assert.deepEqual(changes,[['b',{name:'Revised',comments:'two'}]]);
  caption.events.dblclick[0](event);
  input=byClass(item,'hr-record-tab-rename');input.value='Cancelled';input.events.keydown[0]({...event,key:'Escape'});assert.equal(changes.length,1);
  assert.equal(ui.renameTab('b'),true);
  input=byClass(item,'hr-record-tab-rename');assert.equal(document.activeElement,input);
  input.value='Context name';input.events.keydown[0]({...event,key:'Enter'});
  assert.deepEqual(changes.at(-1),['b',{name:'Context name',comments:'two'}]);
  byClass(item,'hr-record-tab').events.keydown[0]({...event,key:'F2'});
  input=byClass(item,'hr-record-tab-rename');assert.ok(input);input.events.keydown[0]({...event,key:'Escape'});
  assert.equal(ui.renameTab('missing'),false);assert.equal(changes.length,2);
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

test("add-tab menu disambiguates New and Open saved, leaving normal selection untouched",()=>{
 const original={document:globalThis.document,window:globalThis.window};
 class MenuElement extends Element{
   constructor(){super();this.style={};this.offsetWidth=160;this.offsetHeight=64;this.ownerDocument=globalThis.document;this.classList={add:(...names)=>{this.className=[...(this.className||"").split(" ").filter(Boolean),...names].join(" ");}};}
   focus(){globalThis.document.activeElement=this;}
   getBoundingClientRect(){return {left:10,right:50,top:10,bottom:40,width:160,height:64};}
   querySelectorAll(){return this.children.filter(n=>n.attrs.role==="menuitem"&&!n.disabled);}
   closest(selector){if(selector==="[hidden]")return this.hidden?this:this.parent?.closest(selector)||null;if(selector===".hr-menu-surface")return (this.className||"").split(" ").includes("hr-menu-surface")?this:this.parent?.closest(selector)||null;return null;}
 }
 globalThis.window={innerWidth:1000,innerHeight:700,addEventListener(){},removeEventListener(){}};
 globalThis.document={createElement:()=>new MenuElement(),activeElement:null,defaultView:globalThis.window,addEventListener(){},removeEventListener(){}};
 try{
  const host=new MenuElement(),info=new MenuElement(),calls=[];
  const ui=createRecordTabs({tabsHost:host,infoHost:info,onNew:()=>calls.push("new"),onOpenSaved:()=>calls.push("open"),onSelect:id=>calls.push(id),onClose(){},onMeta(){}});
  ui.render({tabs:[{id:"a",name:"A"}],activeId:"a"});
  const plus=byClass(host,"hr-record-tab-new"),menu=byClass(host,"hr-record-add-menu");
  assert.equal(menu.hidden,true);plus.click();assert.equal(menu.hidden,false);assert.equal(plus.getAttribute("aria-expanded"),"true");
  assert.equal(menu.children[0].children[1].textContent,"New record");assert.equal(menu.children[1].children[1].textContent,"Open saved record");
  menu.children[1].click();assert.deepEqual(calls,["open"]);assert.equal(menu.hidden,true);
  plus.click();menu.children[0].click();assert.deepEqual(calls,["open","new"]);
  plus.click();menu.events.keydown[0]({key:"Escape",preventDefault(){},stopPropagation(){}});
  assert.equal(menu.hidden,true);assert.equal(globalThis.document.activeElement,plus);
 }finally{Object.assign(globalThis,original);}
});

test("X click and Delete key use the same guarded close callback with an exact tab anchor",()=>{
 const original=globalThis.document;globalThis.document={createElement:()=>new Element(),activeElement:null};
 try{
  const host=new Element(),workspace=new Element(),calls=[];
  const ui=createRecordTabs({tabsHost:host,recordHost:workspace,onSelect(){},onNew(){},onClose:(id,anchor)=>calls.push([id,anchor]),onMeta(){}});
  ui.render({tabs:[{id:"a",name:"A"},{id:"b",name:"B",dirty:true}],activeId:"a"});
  const list=byClass(host,"hr-record-tablist"),row=list.children[1],close=byClass(row,"hr-record-tab-close");
  close.click();byClass(row,"hr-record-tab").events.keydown[0]({key:"Delete",preventDefault(){}});
  assert.deepEqual(calls,[["b",close],["b",close]]);assert.equal(ui.closeAnchor("b"),close);
 }finally{globalThis.document=original}
});
