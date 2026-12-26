import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {roomThumbnailShape,roomThumbnail,recordThumbnail,driverThumbnail,driverThumbnailBrand,tileNavigationIndex,thumbnailLayoutToggle,libraryThumbnailsEnabled,LIBRARY_THUMBNAILS_KEY,LIBRARY_THUMBNAILS_CHANGE} from '../library-thumbnails.js';
import {createDriverPickerList} from '../driver-picker-list.js';
import {catalog} from '../solver-catalog.js';
class Node {
 constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.events={};this.classes=new Set;this.classList={toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k),contains:k=>this.classes.has(k)};this.offsetTop=0;this.offsetHeight=72;this.clientHeight=200;this.scrollTop=0;}
 append(...n){this.children.push(...n)} prepend(...n){this.children.unshift(...n)} replaceChildren(...nodes){this.children=nodes;nodes.forEach((n,i)=>n.offsetTop=Math.floor(i/2)*72);}
 setAttribute(k,v){this.attrs[k]=String(v)} removeAttribute(k){delete this.attrs[k]}
 addEventListener(k,f){(this.events[k]??=[]).push(f)} dispatchEvent(e){for(const f of this.events[e.type]??[])f(e)}
 querySelectorAll(){return this.children.filter(c=>c.className==='hr-driver-picker-option')}
 focus(){} contains(n){return this.children.includes(n)} closest(){return this}
}
const doc={createElement(tag){return new Node(doc,tag)},createElementNS(ns,tag){return new Node(doc,tag)}};
test('thumbnail shape uses actual logarithmic frequencies, preserves gaps, and follows saved records precedence',()=>{
 const shape=roomThumbnailShape({freq:[10,100,1000],gainDb:[-4,0,4]});
 assert.deepEqual(shape.points.map(p=>p.x),[7,80,153]);
 assert.deepEqual(shape.points.map(p=>p.gain),[-4,0,4]);
 const gaps=roomThumbnailShape({freq:[10,20,30,40,50],gainDb:[0,2,null,4,6]});
 assert.equal(gaps.points.filter(p=>p.move).length,2);
 assert.equal(roomThumbnailShape({freq:[10,20],gainDb:[null,null]}),null);
 const raw=roomThumbnailShape({freq:[10,100],gainDb:[100,100],records:[[20,-6],[30,2]]});assert.equal(raw.min,-6);assert.equal(raw.max,2);
 const rich=roomThumbnailShape({freq:Array.from({length:10000},(_,i)=>i+1),gainDb:Array.from({length:10000},(_,i)=>i===1234?100:i===4567?-70:0)});
 assert.ok(rich.points.length<=72*4);assert.ok(rich.points.some(p=>p.gain===100));assert.ok(rich.points.some(p=>p.gain===-70));
 const none=roomThumbnail(doc,{}, {none:true});assert.equal(none.children[0].textContent,"No room response");
});
test('record miniature uses verified topology rather than claiming dimensions; unknown state has honest fallback',()=>{
 let known=0;
 for(const template of catalog.templates){
  const card=recordThumbnail(doc,{state:{id:template.id},topology:template.id});
  if(card.children[0].tag==='svg'){
   known++;assert.match(card.children[0].children[0].textContent,/not to scale/);
   assert.ok(card.children[0].children.some(n=>n.tag==='g'));
  }
 }
 assert.ok(known>10);
 assert.equal(recordThumbnail(doc,{topology:'not-supported'}).children[0].textContent,'No topology preview');
});
test('driver banners use known metadata; existing exact dataset rows still drive selection',()=>{
 const rows=[{name:'a',driver:{hornrespDriver:{libraryMetadata:{brand:'Test',model:'X',series:'Family',coil:'D2'}}}},
 {name:'b',driver:{hornrespDriver:{libraryMetadata:{brand:'Test',model:'X',series:'Family',coil:'D4'}}}}];
 const card=driverThumbnail(doc,{preferred:rows[0],variants:rows});
 assert.equal(card.children[0].textContent,'Test');assert.equal(card.children[1].textContent,'Family');assert.equal(driverThumbnailBrand(rows[1]),'Test');
 const old=globalThis.document;globalThis.document=doc;
 try{
  const picker=createDriverPickerList(doc.createElement('div'),'Drivers',{thumbnail:driverThumbnail,describeRow:e=>({name:e.name})});
  picker.setRows(rows,1,'',true);
  assert.equal(picker.selectedIndex,1);assert.equal(picker.element.children[1].children[0].className,'hr-library-thumbnail hr-library-thumb-driver');
  assert.equal(picker.element.attrs['aria-activedescendant'],picker.element.children[1].id);
  picker.element.dispatchEvent({type:'keydown',key:'ArrowLeft',preventDefault(){}});assert.equal(picker.selectedIndex,0);
  picker.setRows(rows,1,'',false);assert.equal(picker.selectedIndex,1);assert.equal(picker.element.children[1].children[0].className,'hr-driver-picker-name');
 }finally{globalThis.document=old;}
});
test('list/thumbnail modes persist separately and default to list; keyboard traverses grid rows',()=>{
 const data=new Map,storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},host=doc.createElement('div');let changes=[];
 data.set(LIBRARY_THUMBNAILS_KEY,"true");
 const a=thumbnailLayoutToggle(host,{storage,key:'drivers',onChange:v=>changes.push(v)});
 assert.equal(a.tiles,false);assert.equal(host.children[0].children[0].attrs['aria-pressed'],'true');
 host.children[0].children[1].dispatchEvent({type:'click'});assert.equal(a.tiles,true);assert.deepEqual(changes,[true]);
 assert.equal(thumbnailLayoutToggle(doc.createElement('div'),{storage,key:'drivers'}).tiles,true);
 assert.equal(thumbnailLayoutToggle(doc.createElement('div'),{storage,key:'records'}).tiles,false);
 assert.equal(tileNavigationIndex('ArrowDown',1,6,2),3);assert.equal(tileNavigationIndex('ArrowUp',3,6,2),1);
 assert.equal(tileNavigationIndex('ArrowRight',1,6,2),2);assert.equal(tileNavigationIndex('ArrowLeft',1,6,2),0);
 assert.equal(tileNavigationIndex('ArrowRight',1,6,1),null);assert.equal(tileNavigationIndex('End',1,6,2),5);
});
test('three library integration points render the same experimental picker and leave actions attached',async()=>{
 const desktop=await readFile(new URL('../desktop-file-actions.js',import.meta.url),'utf8'),room=await readFile(new URL('../room-library.js',import.meta.url),'utf8');
 assert.match(desktop,/thumbnail:recordThumbnail/);assert.match(desktop,/thumbnail:driverThumbnail/);
 assert.match(desktop,/layout.tiles&&brandSelect.value\?eligible.filter/);
 assert.match(desktop,/picker.setRows\(shown,selectedIndex,entries.length\?"No matching drivers":"No drivers yet",layout.tiles\)/);
 assert.match(room,/if\(layout.tiles\)row.prepend\(roomThumbnail/);assert.match(room,/row.ondblclick=.*applySelected/);
});

test('experimental gate is off by default and hides existing saved thumbnail choices until explicitly enabled',()=>{
 const data=new Map([['drivers','tiles']]),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const events=new EventTarget(),localDoc={...doc,defaultView:events};
 localDoc.createElement=tag=>new Node(localDoc,tag);
 const host=localDoc.createElement('div'),dialog=new EventTarget(),changes=[];
 const toggle=thumbnailLayoutToggle(host,{storage,key:'drivers',dialog,hideHostWhenDisabled:true,onChange:v=>changes.push(v)});
 assert.equal(libraryThumbnailsEnabled(storage),false);assert.equal(toggle.tiles,false);
 assert.equal(host.hidden,true);assert.equal(host.children[0].hidden,true);
 // Hidden controls cannot overwrite the prior choice or enable the experiment.
 host.children[0].children[1].dispatchEvent({type:'click'});assert.equal(data.get('drivers'),'tiles');
 data.set(LIBRARY_THUMBNAILS_KEY,'true');events.dispatchEvent(new Event(LIBRARY_THUMBNAILS_CHANGE));
 assert.equal(toggle.tiles,true);assert.equal(host.hidden,false);assert.deepEqual(changes,[true]);
 data.set(LIBRARY_THUMBNAILS_KEY,'false');const changed=new Event('storage');Object.defineProperty(changed,'key',{value:LIBRARY_THUMBNAILS_KEY});events.dispatchEvent(changed);
 assert.equal(toggle.tiles,false);assert.equal(host.hidden,true);assert.deepEqual(changes,[true,false]);assert.equal(data.get('drivers'),'tiles');
 const reopened=thumbnailLayoutToggle(localDoc.createElement('div'),{storage,key:'drivers'});assert.equal(reopened.tiles,false);
 dialog.dispatchEvent(new Event('close'));
 data.set(LIBRARY_THUMBNAILS_KEY,'true');events.dispatchEvent(new Event(LIBRARY_THUMBNAILS_CHANGE));
 assert.deepEqual(changes,[true,false]);
 assert.equal(thumbnailLayoutToggle(localDoc.createElement('div'),{storage,key:'drivers'}).tiles,true);
 assert.equal(libraryThumbnailsEnabled({getItem(){throw Error('unavailable')}}),false);
});
test('Settings exposes independent default-off feature and each library observes the gate',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const desktop=await readFile(new URL('../desktop-file-actions.js',import.meta.url),'utf8'),room=await readFile(new URL('../room-library.js',import.meta.url),'utf8');
 assert.match(html,/<fieldset class="hr-settings-group(?: hr-format-group)?">\s*<legend>Libraries<\/legend>/);
 assert.doesNotMatch(html,/<input[^>]*id="settings-library-thumbnails"[^>]*checked/);
 assert.match(app,/saveLocal\(LIBRARY_THUMBNAILS_KEY,String\(e.target.checked\)\)/);
 assert.match(desktop,/key:"hornresp.record-library.display.v1",onChange:refresh,dialog:s.modal/);
 assert.match(desktop,/key:"hornresp.driver-library.display.v1",onChange:refresh,dialog:s.modal,hideHostWhenDisabled:true/);
 assert.match(room,/key:"hornresp.room-library.display.v1",onChange:render,dialog/);
});
