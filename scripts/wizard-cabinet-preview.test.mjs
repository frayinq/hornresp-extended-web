import test from "node:test";
import assert from "node:assert/strict";
import {renderCabinetPreview} from "../cabinet-preview.js";
import {renderWizardCabinetPreview} from "../wizard-cabinet-preview.js";
import {renderSchematic} from "../visuals.js";

class E{
  constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.classList={add(){}};}
  setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}
  removeAttribute(k){delete this.attrs[k];}
  append(...n){this.children.push(...n);}appendChild(n){this.append(n);return n;}
  replaceChildren(...n){this.children=n;}
  querySelectorAll(selector){return flatten(this).filter(n=>selector.split(",").some(s=>{
    const [tag,cl]=s.split(".");return (!tag||n.tag===tag)&&(!cl||(n.attrs.class||n.className||"").split(/\s+/).includes(cl));
  }));}
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
}
const flatten=n=>typeof n==="string"?[]:[n,...n.children.flatMap(flatten)];
const documentStub={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t),createTextNode:t=>t};
const template={id:"bp6s",label:"Series bandpass",family:"direct",mode:"stock-box",sections:[],params:[]};
const state={id:"bp6s",sections:{},values:{Vc1:110,Vc2:90,Lc1:45,Lc2:18,Ap1:250,Ap2:300,Lp1:38.4,Lp2:44.7,Sd:731.1,Xmax:30,Lo1:0,Lo2:0}};
const withDoc=fn=>{const before=globalThis.document;globalThis.document=documentStub;try{fn();}finally{globalThis.document=before;}};
test("Classic wizard keeps exactly its existing preview even when experimental auto-fit is set",()=>withDoc(()=>{
  assert.equal(JSON.stringify(renderWizardCabinetPreview(template,state,"metric",{experimental:false,autoLayout:true})),
    JSON.stringify(renderCabinetPreview(template,state)));
}));
test("Experimental wizard renders exactly the main schematic geometry and preserves draft state",()=>withDoc(()=>{
  const before=JSON.stringify(state);
  for(const autoLayout of [false,true]){
    const preview=renderWizardCabinetPreview(template,state,"metric",{experimental:true,autoLayout});
    const actual=new E("div");renderSchematic(actual,state,template,"metric",{autoLayout,compactFallback:true,optimizeSeriesRail:autoLayout,preferDriverDistance:true});
    const expected=actual.querySelector("svg.hr-schematic-svg"),actualPreview=preview.querySelector("svg.hr-schematic-svg");
    assert.ok(expected);assert.ok(actualPreview);
    assert.equal(JSON.stringify(actualPreview.children.slice(0,-1)),JSON.stringify(expected.children));
    assert.equal(actualPreview.attrs.viewBox,expected.attrs.viewBox);
    assert.match(actualPreview.children.at(-1).textContent,/Wizard draft preview/);
    const preciseWarnings=actual.querySelectorAll(".hr-schematic-fit-warning").filter(n=>/^No clear 2D fit[.:]/.test(n.textContent||""));
    const fallback=actual.querySelector(".hr-schematic-fit-details");
    if(fallback)assert.equal(preview.children[1],preview.querySelector(".hr-schematic-fit-details"));
    else assert.deepEqual(preview.children.slice(1).map(n=>n.textContent),preciseWarnings.map(n=>n.textContent),"only actual, precise fit warnings remain visible");
    assert.equal(preview.dataset.modelView,"geometry");
  }
  assert.equal(JSON.stringify(state),before);
}));
test("failed Auto depth has one schematic overlay; no repeated component hover titles",()=>withDoc(()=>{
  const container=new E("div");
  renderSchematic(container,{...state,autoDepth:true},template,"metric",{
    autoDepth:true,acceptedAutoDepth:null,autoDepthFailure:{reason:"C2 driver rear clearance",detail:"Motor depth exceeds clearance."}
  });
  const overlays=container.querySelectorAll(".hr-fit-overlay");
  assert.equal(overlays.length,1);
  assert.match(overlays[0].textContent,/No clear 2D fit. Last depths kept./);
  assert.match(overlays[0].getAttribute("aria-label"),/C2 driver rear clearance/);
  assert.ok(overlays[0].querySelector(".hr-fit-badges"));
  assert.match(overlays[0].getAttribute("aria-label"),/Motor depth exceeds clearance/);
  const components=flatten(container).filter(n=>n.attrs?.["data-component"]);
  assert.ok(components.length);
  for(const n of components)assert.ok(!n.children.some(c=>c.tag==="title"),"no duplicate hover on "+n.attrs["data-component"]);
  assert.ok(container.querySelector("svg.hr-schematic-svg"));
}));
