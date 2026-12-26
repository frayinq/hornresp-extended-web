import {test} from "node:test";
import assert from "node:assert/strict";
import {createMenuSurface,bindMenuDismissal,positionMenu} from "../menu-surface.js";
function fixture(){
 class Target{
  constructor(){this.handlers=new Map();}
  addEventListener(k,fn){const arr=this.handlers.get(k)||[];arr.push(fn);this.handlers.set(k,arr);}
  removeEventListener(k,fn){this.handlers.set(k,(this.handlers.get(k)||[]).filter(x=>x!==fn));}
  dispatch(k,props={}){const e={target:this,preventDefault(){this.prevented=true;},stopPropagation(){},...props};for(const f of [...(this.handlers.get(k)||[])])f(e);return e;}
 }
 class Element extends Target{
  constructor(tag){super();this.tag=tag;this.ownerDocument=doc;this.children=[];this.attrs={};this.style={};this.hidden=false;this.className="";this.classList={add:(...xs)=>this.className=[...new Set([...this.className.split(" ").filter(Boolean),...xs])].join(" ")};this.rect={width:180,height:120,left:0,right:180,top:0,bottom:120};}
  setAttribute(k,v){this.attrs[k]=String(v);}
  append(...items){items.forEach(x=>{if(x.parent)x.parent.children=x.parent.children.filter(y=>y!==x);x.parent=this;this.children.push(x);});}
  contains(x){return x===this||this.children.some(y=>y.contains(x));}
  focus(){doc.activeElement=this;}
  getBoundingClientRect(){return this.rect;}
  closest(selector){if(selector===".hr-menu-surface"&&this.className.split(" ").includes("hr-menu-surface"))return this;if(selector==="[hidden]"&&this.hidden)return this;return this.parent?.closest(selector)||null;}
  querySelectorAll(){return this.children.flatMap(n=>[...(n.tag==="button"&&n.attrs.role?.startsWith("menuitem")&&!n.disabled?[n]:[]),...n.querySelectorAll()]);}
 }
 const doc=new Target(),win=new Target();doc.defaultView=win;win.innerWidth=400;win.innerHeight=300;doc.createElement=tag=>new Element(tag);
 return {doc,win,Element};
}
test("all popup commands share item roles, shortcuts, separators and disabled-aware focus",()=>{
 const {doc,Element}=fixture(),surface=createMenuSurface(doc,{label:"File"}),calls=[];
 const a=surface.appendItem({label:"Save",accessory:"Ctrl+S",onSelect:()=>calls.push("save")});
 const disabled=surface.appendItem({label:"Unavailable",disabled:true,onSelect:()=>calls.push("bad")});
 const check=surface.appendItem({label:"Show",checked:true,onSelect:()=>calls.push("show")});
 const sep=surface.appendSeparator();
 assert.equal(a.button.attrs.role,"menuitem");assert.equal(a.accessory.textContent,"Ctrl+S");assert.equal(check.button.attrs.role,"menuitemcheckbox");assert.equal(check.button.attrs["aria-checked"],"true");assert.equal(sep.attrs.role,"separator");
 const anchor=new Element("button");anchor.rect={left:350,right:380,top:265,bottom:290};
 surface.openAt({anchor},{focusItem:"first"});
 assert.equal(doc.activeElement,a.button);assert.equal(surface.element.style.left,"212px");assert.equal(surface.element.style.top,"142px");
 const e={key:"ArrowDown",preventDefault(){this.prevented=true;},stopPropagation(){}};
 assert.equal(surface.navigation(e),true);assert.equal(doc.activeElement,check.button);assert.equal(e.prevented,true);
 disabled.button.dispatch("click");a.button.dispatch("click");assert.deepEqual(calls,["save"]);
 const nested=createMenuSurface(doc,{label:"Export"});surface.element.append(nested.element);
 nested.appendItem({label:"CSV"});nested.openAt({anchor,placement:"submenu"});
 assert.equal(nested.element.style.left,"170px");
 surface.focusItem("last");assert.equal(doc.activeElement,check.button);
});
test("shared dismissal responds only while open and only outside the actual popup",()=>{
 const {doc,win,Element}=fixture(),surface=createMenuSurface(doc),inside=surface.appendItem({label:"Edit"}).button,outside=new Element("button");
 let closes=0;
 const off=bindMenuDismissal(doc,{isOpen:()=>!surface.element.hidden,contains:t=>surface.element.contains(t),close:()=>{closes++;surface.close();}});
 surface.openAt({x:0,y:0});doc.dispatch("pointerdown",{target:inside});assert.equal(closes,0);
 doc.dispatch("focusin",{target:outside});assert.equal(closes,1);
 doc.dispatch("pointerdown",{target:outside});assert.equal(closes,1);
 surface.openAt({x:0,y:0});win.dispatch("resize");assert.equal(closes,2);
 off();surface.openAt({x:0,y:0});doc.dispatch("pointerdown",{target:outside});assert.equal(closes,2);
});

test("leading command icons retain accessible labels and shortcut spacing",()=>{
 const {doc}=fixture(),surface=createMenuSurface(doc);
 const {button,name,accessory}=surface.appendItem({label:"New record",icon:"add",accessory:"Ctrl+N",ariaLabel:"Create new record"});
 assert.equal(button.children[0].className,"hr-command-icon");
 assert.equal(button.children[0].attrs["data-icon"],"add");
 assert.equal(button.children[0].attrs["aria-hidden"],"true");
 assert.equal(button.attrs["aria-label"],"Create new record");
 assert.equal(button.children[1],name);assert.equal(button.children[2],accessory);
});

test("a bounded anchored help surface stays inside its modal and flips above as required",()=>{
 const {doc,Element}=fixture(),surface=createMenuSurface(doc,{role:"dialog",label:"About imports"});
 const dialog=new Element("dialog");dialog.rect={left:40,right:360,top:50,bottom:250};
 const anchor=new Element("button");anchor.rect={left:300,right:330,top:200,bottom:225};
 surface.openAt({anchor,boundary:dialog,placement:"below-end"});
 assert.equal(surface.element.attrs.role,"dialog");
 assert.equal(surface.element.style.maxWidth,"304px");
 assert.equal(surface.element.style.maxHeight,"184px");
 assert.equal(surface.element.style.left,"150px");
 assert.equal(surface.element.style.top,"77px");
 assert.equal(surface.element.hidden,false);
 surface.close();assert.equal(surface.element.hidden,true);
});
