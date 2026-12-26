import {test} from "node:test";
import assert from "node:assert/strict";
import {createConfirmationPopover} from "../confirmation-popover.js";

function fixture(){
 class Target {
   constructor(){this.events=new Map();}
   addEventListener(k,fn){const fns=this.events.get(k)||[];fns.push(fn);this.events.set(k,fns);}
   removeEventListener(k,fn){this.events.set(k,(this.events.get(k)||[]).filter(f=>f!==fn));}
   dispatch(k,props={}){for(const fn of [...(this.events.get(k)||[])])fn({target:this,preventDefault(){},stopPropagation(){},...props});}
 }
 class Node extends Target{
   constructor(tag){super();this.tagName=tag;this.children=[];this.attrs={};this.style={};this.ownerDocument=doc;this.isConnected=true;this.offsetWidth=200;this.offsetHeight=90;}
   append(...children){this.children.push(...children);}
   contains(n){return this===n||this.children.some(child=>child.contains(n));}
   setAttribute(k,v){this.attrs[k]=v;}
   focus(){doc.activeElement=this;doc.dispatch("focusin",{target:this});}
   getBoundingClientRect(){return {top:200,bottom:224,left:300,right:420};}
 }
 const doc=new Target();doc.defaultView=new Target();Object.assign(doc.defaultView,{innerWidth:900,innerHeight:600});
 doc.createElement=tag=>new Node(tag);
 const host=new Node("dialog"),anchor=new Node("button"),outside=new Node("button");host.append(anchor,outside);
 const errors=[],api=createConfirmationPopover(host,{report:e=>errors.push(e)}),popup=host.children.at(-1),[cancel,confirm,discard]=popup.children[1].children;
 return {api,popup,cancel,confirm,discard,anchor,outside,host,doc,errors};
}
test("safe default focus, explicit Confirm only, repeated trigger cancels",()=>{
 const {api,popup,cancel,confirm,anchor,doc}=fixture();
 let count=0;
 const options={text:"Remove record?",confirm:()=>count++};
 api.open(anchor,options);assert.equal(popup.hidden,false);assert.equal(api.isOpen,true);assert.equal(doc.activeElement,cancel);
 assert.equal(popup.children[0].textContent,"Remove record?");assert.equal(anchor.attrs["aria-expanded"],"true");
 api.open(anchor,options);assert.equal(count,0);assert.equal(api.isOpen,false);assert.equal(doc.activeElement,anchor);
 api.open(anchor,options);confirm.dispatch("click");assert.equal(count,1);assert.equal(api.isOpen,false);assert.equal(doc.activeElement,anchor);
 confirm.dispatch("click");assert.equal(count,1);
});
test("click-away, Escape, cancellation, stale selection, and dialog close never remove",()=>{
 const {api,cancel,confirm,anchor,outside,host,doc}=fixture();
 let count=0,valid=true;
 const options={text:"Remove driver?",stillValid:()=>valid,confirm:()=>count++};
 api.open(anchor,options);doc.dispatch("pointerdown",{target:outside});assert.equal(api.isOpen,false);
 api.open(anchor,options);doc.dispatch("keydown",{key:"Escape"});assert.equal(doc.activeElement,anchor);
 api.open(anchor,options);cancel.dispatch("click");assert.equal(api.isOpen,false);
 api.open(anchor,options);valid=false;confirm.dispatch("click");assert.equal(api.isOpen,false);
 valid=true;api.open(anchor,options);host.dispatch("close");assert.equal(api.isOpen,false);assert.equal(count,0);
});
test("failure uses existing reporting callback, and text remains plain",()=>{
 const {api,confirm,anchor,errors,popup}=fixture();
 api.open(anchor,{text:"Remove <record>?",confirm:()=>{throw new Error("Storage full")}});
 assert.equal(popup.children[0].textContent,"Remove <record>?");
 confirm.dispatch("click");assert.deepEqual(errors,["Storage full"]);
});

test("Save and Discard are separate explicit close actions, Cancel remains safest and ordinary confirm is unchanged",()=>{
 const {api,cancel,confirm,discard,anchor,doc}=fixture();
 const calls=[],options={text:"Close record?",confirmLabel:"Save",destructiveConfirm:false,confirm:()=>calls.push("save"),discard:()=>calls.push("discard")};
 api.open(anchor,options);assert.equal(confirm.textContent,"Save");assert.equal(confirm.className,"");assert.equal(discard.hidden,false);assert.equal(doc.activeElement,cancel);
 cancel.dispatch("click");assert.deepEqual(calls,[]);
 api.open(anchor,options);discard.dispatch("click");assert.deepEqual(calls,["discard"]);
 api.open(anchor,options);confirm.dispatch("click");assert.deepEqual(calls,["discard","save"]);
 api.open(anchor,{text:"Remove driver?",confirm:()=>calls.push("confirm")});assert.equal(confirm.textContent,"Confirm");assert.equal(discard.hidden,true);
 discard.dispatch("click");assert.deepEqual(calls,["discard","save"]);assert.equal(api.isOpen,true);
 confirm.dispatch("click");assert.deepEqual(calls,["discard","save","confirm"]);
});
