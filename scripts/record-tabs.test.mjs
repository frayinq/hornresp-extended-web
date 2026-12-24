import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRecordTabs} from '../record-tabs.js';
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
