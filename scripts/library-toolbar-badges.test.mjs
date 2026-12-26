import {test} from "node:test";
import assert from "node:assert/strict";
import {createLibraryToolbar,badgeMatches} from "../library-toolbar.js";
class Element{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.dataset={};this.events={};this.className="";this.classList={add:cls=>{if(!this.className.split(" ").includes(cls))this.className+=(this.className?" ":"")+cls;}};}
  append(...nodes){for(const n of nodes){if(n.parentElement)n.parentElement.children=n.parentElement.children.filter(x=>x!==n);n.parentElement=this;this.children.push(n);}}
  replaceChildren(...nodes){for(const n of this.children)n.parentElement=null;this.children=[];this.append(...nodes);}
  setAttribute(k,v){this.attrs[k]=String(v);}
  addEventListener(kind,fn){(this.events[kind]??=[]).push(fn);}
  dispatch(kind,props={}){for(const fn of this.events[kind]??[])fn({type:kind,preventDefault(){},...props});}
}
const option=(key,text,extra={})=>({key,text,className:"hr-badge",...extra});
function fixture(){
 const doc={createElement:tag=>new Element(tag)},container=doc.createElement("div"),search=doc.createElement("input");container.ownerDocument=doc;
 const changes=[],toolbar=createLibraryToolbar(container,{search,modes:[["name","Alphabetical"],["environment","Environment"]],mode:"environment",filters:[{id:"room",label:"Room response",options:[["all","All"],["on","On"]],value:"all"}],badgeFilters:[
  {id:"source",label:"Filter source",options:[option("bundled","Bundled"),option("local","Local")]},
  {id:"sle",label:"Filter SLE",options:[option("sle","SLE",{className:"hr-badge hr-driver-picker-sle"})]}
 ],onChange:s=>changes.push(s)});
 const strip=toolbar.element.children[1];
 const get=(family,key)=>strip.children[family].children.find(b=>b.dataset.badge===key);
 return {toolbar,changes,strip,get};
}
test("badge strip is immediately below search and distinct from sort controls",()=>{
 const {toolbar,strip,get}=fixture();
 assert.equal(toolbar.element.children[0].className,"hr-library-search");
 assert.equal(strip.className,"hr-library-badge-strip");
 assert.equal(toolbar.element.children[2].className,"hr-library-toolbar-controls");
 assert.equal(get(1,"sle").children[0].className,"hr-badge hr-driver-picker-sle");
 assert.equal(get(1,"sle").attrs["aria-pressed"],"false");
 assert.equal(toolbar.state().mode,"environment");
 assert.deepEqual(toolbar.state().filters,{room:"all",source:"all",sle:"all"});
});
test("click toggles one badge per family; independent families AND with ordinary filters",()=>{
 const {toolbar,changes,get}=fixture();
 get(0,"bundled").dispatch("click");get(1,"sle").dispatch("click");
 assert.deepEqual(toolbar.state().filters,{room:"all",source:"bundled",sle:"sle"});
 assert.equal(get(0,"bundled").attrs["aria-pressed"],"true");
 assert.equal(get(1,"sle").attrs["aria-pressed"],"true");
 get(0,"local").dispatch("click");assert.equal(toolbar.filterValue("source"),"local");
 assert.equal(get(0,"bundled").attrs["aria-pressed"],"false");
 assert.equal(get(0,"local").attrs["aria-pressed"],"true");
 get(0,"local").dispatch("click");assert.equal(toolbar.filterValue("source"),"all");
 assert.equal(toolbar.filterValue("sle"),"sle");
 get(1,"sle").dispatch("click");assert.equal(toolbar.filterValue("sle"),"all");
 assert.equal(toolbar.state().mode,"environment","badge filtering never alters sort choice");
 assert.equal(changes.length,5);
});
test("badge families update from the unfiltered dataset and reset removed selections",()=>{
 const {toolbar,get,strip}=fixture();
 get(0,"local").dispatch("click");
 toolbar.setBadgeOptions("source",[option("bundled","Bundled")]);
 assert.equal(toolbar.filterValue("source"),"all");assert.equal(get(0,"local"),undefined);
 toolbar.setBadgeOptions("source",[]);toolbar.setBadgeOptions("sle",[]);
 assert.equal(strip.hidden,true);
 toolbar.setBadgeOptions("sle",[option("sle","SLE")]);assert.equal(strip.hidden,false);
});

test("plain click includes, shift click or context menu excludes, and exclusions survive an independent include",()=>{
 const {toolbar,get,strip}=fixture();
 assert.match(strip.children.at(-1).textContent,/Right-click to exclude/);
 get(0,"bundled").dispatch("click");
 get(0,"local").dispatch("click",{shiftKey:true});
 const selected=toolbar.badgeSelection("source");
 assert.deepEqual(selected,{include:"bundled",exclude:["local"]});
 assert.equal(get(0,"local").dataset.badgeState,"exclude");
 assert.equal(get(0,"local").attrs["aria-pressed"],"mixed");
 assert.match(get(0,"local").attrs["aria-label"],/Excluded/);
 assert.equal(badgeMatches(selected,"bundled"),true);
 assert.equal(badgeMatches(selected,"local"),false);
 get(0,"bundled").dispatch("click");
 assert.equal(badgeMatches(toolbar.badgeSelection("source"),"local"),false);
 get(0,"local").dispatch("contextmenu");
 assert.equal(badgeMatches(toolbar.badgeSelection("source"),"local"),true);
 get(1,"sle").dispatch("keydown",{shiftKey:true,key:"Enter"});
 assert.equal(badgeMatches(toolbar.badgeSelection("sle"),"sle"),false);
 get(1,"sle").dispatch("keydown",{shiftKey:true,key:" "});
 assert.equal(badgeMatches(toolbar.badgeSelection("sle"),"sle"),true);
 get(0,"local").dispatch("contextmenu");
 toolbar.setBadgeOptions("source",[option("bundled","Bundled")]);
 assert.deepEqual(toolbar.badgeSelection("source"),{include:"all",exclude:[]});
});

test("changing driver sort modes keeps independent badge state, exact direction, and no spurious change callback",()=>{
 const {toolbar,changes,get}=fixture();
 get(0,"bundled").dispatch("click");
 const prior=changes.length;
 toolbar.setSortModes([["name","Alphabetical"],["sets","Measurement sets"]],"sets",{sets:true});
 assert.equal(toolbar.state().mode,"sets");
 assert.equal(toolbar.direction.textContent,"↓");
 assert.equal(toolbar.badgeSelection("source").include,"bundled");
 assert.equal(changes.length,prior);
 toolbar.direction.dispatch("click");
 assert.equal(toolbar.direction.textContent,"↑");
 assert.equal(changes.at(-1).reverse.sets,false);
 toolbar.setSortModes([["name","Alphabetical"],["resistance","DC resistance (Re)"]],"resistance",{resistance:true});
 assert.deepEqual(toolbar.control.children.map(o=>o.value),["name","resistance"]);
 assert.equal(toolbar.direction.textContent,"↓");
 assert.equal(toolbar.badgeSelection("source").include,"bundled");
});

test("clearing blocked return filters does not reset the sort or dispatch another action",()=>{
 const {toolbar,changes,get}=fixture();
 get(0,"bundled").dispatch("click");get(1,"sle").dispatch("click");
 const count=changes.length;
 toolbar.setBadgeSelections();
 assert.equal(toolbar.state().mode,"environment");
 assert.equal(toolbar.badgeSelection("source").include,"all");
 assert.equal(toolbar.badgeSelection("sle").include,"all");
 assert.equal(changes.length,count);
});
