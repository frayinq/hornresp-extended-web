import {test} from "node:test";
import assert from "node:assert/strict";
import {showSignal} from "../signal.js";
class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.dataset={};this.style={};this.events={};this._value="";this.className="";this.disabled=false;this.classList={add:name=>{this.className+=" "+name;},remove:name=>{this.className=this.className.replace(name,"");}};}
  append(...items){for(const item of items){if(item&&typeof item==="object"){if(item.parentElement)item.parentElement.children=item.parentElement.children.filter(n=>n!==item);item.parentElement=this;this.children.push(item);}}}
  replaceChildren(...items){for(const old of this.children)old.parentElement=null;this.children=[];this.append(...items);}
  setAttribute(key,value){this.attrs[key]=String(value);}
  add(item){this.append(item);}
  addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
  dispatch(type,extra={}){for(const fn of this.events[type]??[])fn({type,preventDefault(){},...extra});}
  set value(v){this._value=String(v);}
  get value(){return this._value;}
  get valueAsNumber(){return this._value===""?NaN:Number(this._value);}
  checkValidity(){return true;}
  reportValidity(){return true;}
  focus(){}
  querySelectorAll(selector){
    const attr=selector.match(/^\[([^=]+)="([^"]+)"\]$/),cls=selector.startsWith(".")?selector.slice(1):null;
    return flatten(this).filter(node=>node!==this&&(cls?node.className.split(" ").includes(cls):attr?node.attrs[attr[1]]===attr[2]:node.tagName===selector));
  }
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
}
const flatten=node=>[node,...node.children.flatMap(flatten)];
function withDom(body){
  const doc=globalThis.document,Option=globalThis.Option;
  globalThis.document={activeElement:null,createElement:tag=>new Element(tag),createTextNode:text=>Object.assign(new Element("#text"),{textContent:text})};
  globalThis.Option=function(label,value){return Object.assign(new Element("option"),{textContent:label,value});};
  try{return body();}finally{globalThis.document=doc;globalThis.Option=Option;}
}
const original={system:{delayMs:1.234567,highpass:{profile:"custom",hz:23,slope:12,qs:[.707106781]},filters:[{type:"peaking",hz:45.123456,db:2,q:.987654,enabled:false},{type:"lowpass",hz:80,profile:"linkwitzRiley",slope:24,enabled:true}]},independent:true,
  mounts:{"2":{delayMs:5,filters:[{type:"notch",hz:53,q:6,enabled:true}]}}};
function mountSignal(record,options={}){
  const host=new Element("div"),changes=[];
  showSignal(host,{record,embedded:true,getCurrentSignal:()=>record.signal,apply:signal=>{
    changes.push(structuredClone(signal));if(signal===undefined)delete record.signal;else record.signal=structuredClone(signal);
  },...options});
  const clear=()=>host.querySelector(".hr-signal-clear");
  const openMount=()=>{const select=host.querySelector(".hr-signal-target").children[1];select.value="2";select.dispatch("change");};
  return {host,changes,clear,openMount};
}
test("Clear all filters becomes neutral Undo, restores exact raw chain/routing/delay, then new entry invalidates the backup",()=>withDom(()=>{
  const record={drivers:{rows:[{mount:"single"},{mount:"single"}]},signal:structuredClone(original),values:{Eg:2}};
  const ui=mountSignal(record);ui.openMount();
  assert.equal(ui.clear().textContent,"Clear all filters");
  ui.clear().dispatch("click");assert.equal(ui.clear().textContent,"Undo");
  assert.doesNotMatch(ui.clear().className,/hr-destructive-action/);
  assert.deepEqual(record.signal,{system:{delayMs:0,filters:[]},independent:true,mounts:{}});
  record.values.Eg=7;
  ui.clear().dispatch("click");
  assert.deepEqual(record.signal,original);assert.equal(record.values.Eg,7);
  assert.equal(ui.clear().textContent,"Clear all filters");assert.match(ui.clear().className,/hr-destructive-action/);
  assert.equal(ui.host.querySelector(".hr-signal-target").children[1].value,"2","restored original selected channel");
  ui.clear().dispatch("click");
  const add=flatten(ui.host).find(node=>node.tagName==="button"&&node.textContent==="Add filter");add.dispatch("click");
  assert.equal(ui.clear().textContent,"Clear all filters");
  assert.equal(record.signal.system.filters.length,1);
  assert.deepEqual(record.signal.mounts,{});
}));
test("empty signal cannot create a backup; same identity rerender retains it; fresh record does not",()=>withDom(()=>{
  const record={drivers:{rows:[{mount:"single"},{mount:"single"}]},signal:structuredClone(original)};
  const first=mountSignal(record);first.clear().dispatch("click");assert.equal(first.clear().textContent,"Undo");
  const copy=structuredClone(record),other=mountSignal(copy);
  assert.equal(other.clear().textContent,"Clear all filters");assert.equal(other.clear().disabled,true);
  other.clear().dispatch("click");assert.equal(other.clear().textContent,"Clear all filters");
  const same=mountSignal(record);assert.equal(same.clear().textContent,"Undo");
  same.clear().dispatch("click");assert.deepEqual(record.signal,original);
}));
test("a stale modal/record guard prevents restoration even if a button was previously armed",()=>withDom(()=>{
  const record={drivers:{rows:[{mount:"single"},{mount:"single"}]},signal:structuredClone(original)};
  let active=true;const ui=mountSignal(record,{isCurrent:()=>active});
  ui.clear().dispatch("click");assert.equal(ui.clear().textContent,"Undo");
  active=false;ui.clear().dispatch("click");
  assert.equal(ui.clear().textContent,"Clear all filters");assert.equal(ui.clear().disabled,true);
  assert.equal(record.signal.system.filters.length,0);
}));
