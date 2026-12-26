import {test} from "node:test";
import assert from "node:assert/strict";
import {renderDriverTable,cmsFromCanonical,cmsToCanonical} from "../driver-table.js";
import {driverXmax,setDriverXmax,driverXmech,driverDimensions,setDriverDimension} from "../hornresp-driver-file.js";

class Element {
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.dataset={};this.style={};this.events={};this.validity={badInput:false};this._value="";this._validity="";}
  setAttribute(k,v){this.attrs[k]=String(v);}
  removeAttribute(k){delete this.attrs[k];}
  append(...items){this.children.push(...items);}
  prepend(...items){this.children.unshift(...items);}
  insertBefore(item,before){const i=this.children.indexOf(before);if(i<0)this.children.push(item);else this.children.splice(i,0,item);}
  addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
  dispatchEvent(e){for(const f of this.events[e.type]??[])f(e);}
  get value(){return this._value;}
  set value(v){this._value=String(v);}
  get valueAsNumber(){return this._value===""?NaN:Number(this._value);}
  setCustomValidity(s){this._validity=s;}
  checkValidity(){return !this._validity&&!this.validity.badInput;}
  focus(){}
}
const all=node=>[node,...node.children.flatMap(all)];
function runTable(body, units="metric", driverData=null, inInspector=false, provided=null) {
  const before=globalThis.document;
  globalThis.document={head:new Element("head"),getElementById(){return null;},createElement(tag){return new Element(tag);},querySelectorAll(){return [];}};
  try {
    const state={id:"sealed",values:{Sd:350,Re:6,Le:1,Mmd:100,Cms:.0003123456789012345,Bl:15,Rms:2},sections:{}};
    if(driverData)state.hornrespDriver=structuredClone(driverData);
    if(provided)state.driverInputs={provided:{...provided}};
    setDriverXmax(state,12.5);setDriverDimension(state,"diameter",30);setDriverDimension(state,"depth",15);
    const container=new Element("div"),changes=[],edits=[];
    container.closest=selector=>inInspector&&selector==="#editor"?container:null;
    renderDriverTable({container,state,template:{params:[]},units,onUnitChange:(...args)=>changes.push(args),changed:()=>edits.push(1)});
    const nodes=all(container);
    const bySuffix=suffix=>nodes.find(e=>typeof e.id==="string"&&e.id.endsWith(suffix));
    const selector=label=>nodes.find(e=>e.tagName==="SELECT"&&e.attrs["aria-label"]===label);
    const select=(label,value)=>{const e=selector(label);assert.ok(e,label);e.value=value;e.dispatchEvent({type:"change"});};
    const input=(suffix,value,commit=true)=>{const e=bySuffix(suffix);assert.ok(e,suffix);e.value=value;e.dispatchEvent({type:"input"});if(commit)e.dispatchEvent({type:"blur"});};
    return body({state,changes,edits,nodes,bySuffix,selector,select,input});
  } finally {globalThis.document=before;}
}

test("driver display unit changes leave canonical measurements untouched",()=>{
  runTable(({state,changes,edits,selector,select,bySuffix})=>{
    const original={...state.driverInputs.provided};
    assert.equal(selector("Re units"),undefined);
    assert.equal(selector("Qes units"),undefined);
    select("Sd units","mm²");assert.equal(Number(bySuffix("-Sd").value),35000);
    select("Cms units","µm/N");assert.equal(cmsToCanonical(bySuffix("-Cms").value,"µm/N"),original.Cms);
    select("Mmd units","kg");assert.equal(Number(bySuffix("-Mmd").value),.1);
    select("Xmax units","in");assert.equal(bySuffix("-Xmax").value,"0.49");
    bySuffix("-Xmax").dispatchEvent({type:"focus"});assert.ok(Math.abs(Number(bySuffix("-Xmax").value)-12.5/25.4)<1e-12);
    bySuffix("-Xmax").dispatchEvent({type:"blur"});assert.equal(bySuffix("-Xmax").value,"0.49");
    select("Driver diameter units","mm");assert.equal(Number(bySuffix("-dimension-diameter").value),300);
    select("Mounting depth units","ft");assert.equal(bySuffix("-dimension-depth").value,"0.492");
    bySuffix("-dimension-depth").dispatchEvent({type:"focus"});assert.ok(Math.abs(Number(bySuffix("-dimension-depth").value)-15/30.48)<1e-12);
    bySuffix("-dimension-depth").dispatchEvent({type:"blur"});assert.equal(bySuffix("-dimension-depth").value,"0.492");
    assert.deepEqual(state.driverInputs.provided,original);
    assert.equal(driverXmax(state),12.5);assert.deepEqual(driverDimensions(state),{diameter:30,depth:15});
    assert.deepEqual(changes.map(x=>x[1]),["driver:Sd","driver:Cms","driver:Mmd","driver:Xmax","driver:diameter","driver:depth"]);
    assert.equal(edits.length,0,"unit display changes do not dirty the record");
  });
});

test("driver editor converts input back to native data, with Le frequency separate from display units",()=>{
  runTable(({state,changes,edits,selector,select,input,bySuffix})=>{
    select("Sd units","mm²");input("-Sd",42000);assert.equal(state.driverInputs.provided.Sd,420);
    select("Le units and measurement frequency","mH|1000");
    assert.equal(Number(bySuffix("-Le").value),1);
    assert.equal(state.driverInputs.leFrequencyHz,1000);assert.equal(state.driverInputs.provided.Le,1);
    select("Le units and measurement frequency","mH|1000");
    assert.equal(Number(bySuffix("-Le").value),1);
    assert.equal(state.driverInputs.leFrequencyHz,1000);assert.equal(state.driverInputs.provided.Le,1);
    input("-Le",2.3);assert.equal(state.driverInputs.provided.Le,2.3);
    select("Cms units","mm/N");const n=.0003123456789012345;input("-Cms",cmsFromCanonical(n,"mm/N"));
    assert.equal(state.driverInputs.provided.Cms,n);
    select("Xmax units","cm");input("-Xmax",2);assert.equal(driverXmax(state),20);
    select("Mounting depth units","in");input("-dimension-depth",5);assert.ok(Math.abs(driverDimensions(state).depth-12.7)<1e-12);
    assert.ok(!changes.some(x=>x[1]==="driver:Le"));
    assert.ok(edits.length>0);
  });
});

test("driver table honors per-field preferences on render",()=>{
  runTable(({bySuffix,selector,state})=>{
    assert.equal(selector("Sd units").value,"mm²");
    assert.equal(Number(bySuffix("-Sd").value),35000);
    assert.equal(selector("Cms units").value,"µm/N");
    assert.equal(selector("Driver diameter units").value,"in");
    assert.equal(bySuffix("-dimension-diameter").value,"11.81");
    bySuffix("-dimension-diameter").dispatchEvent({type:"focus"});
    assert.ok(Math.abs(Number(bySuffix("-dimension-diameter").value)-30/2.54)<1e-12);
    assert.equal(state.driverInputs.provided.Sd,350);
  },{base:"metric",overrides:{"driver:Sd":"mm²","driver:Cms":"µm/N","driver:diameter":"in"}});
});

test("semi-inductance renders an enabled selected driver and preserves a manually disabled record",()=>{
  const extra={rePrime:0,Leb:0,semiLe:1,Ke:.2,Rss:4,SemiInductance:1};
  runTable(({nodes,state,edits})=>{
    const toggle=nodes.find(e=>e.tagName==="INPUT"&&e.type==="checkbox");
    assert.ok(toggle);assert.equal(toggle.checked,true);
    toggle.checked=false;toggle.dispatchEvent({type:"change"});
    assert.equal(state.hornrespDriver.extra.SemiInductance,0);
    assert.ok(edits.length>0);
  },"metric",{name:"Test SLE",extra});
  runTable(({nodes,state,edits})=>{
    const toggle=nodes.find(e=>e.tagName==="INPUT"&&e.type==="checkbox");
    assert.equal(toggle.checked,false);
    assert.equal(state.hornrespDriver.extra.SemiInductance,0);
    assert.equal(edits.length,0);
  },"metric",{name:"Test SLE",extra:{...extra,SemiInductance:0}});
});

test("optional Xmech can be edited and cleared in display units without changing Xmax",()=>{
  runTable(({state,input,select,bySuffix})=>{
    assert.equal(bySuffix("-Xmech").value,"");
    input("-Xmech",30);assert.equal(driverXmech(state),30);
    select("Xmech units","cm");assert.equal(Number(bySuffix("-Xmech").value),3);
    input("-Xmech",3.5);assert.equal(driverXmech(state),35);
    input("-Xmech",0);assert.equal(driverXmech(state),35);
    input("-Xmech","");assert.equal(driverXmech(state),undefined);
    assert.equal(driverXmax(state),12.5);
  });
});

test("compact driver inspector keeps existing controls in meaningful table groups",()=>{
  runTable(({nodes,bySuffix,selector,select,input,state})=>{
    const tables=nodes.filter(node=>node.tagName==="TABLE"&&!node.hidden);
    assert.deepEqual(tables.map(table=>table.children.find(child=>child.tagName==="CAPTION")?.textContent),[
      "Electromechanical","Derived T/S","Limits and dimensions"
    ]);
    assert.ok(bySuffix("-Sd"));assert.ok(bySuffix("-Qes"));assert.ok(bySuffix("-Xmax"));
    assert.ok(bySuffix("-dimension-diameter"));assert.ok(selector("Cms units"));
    select("Sd units","mm²");input("-Sd",42000);assert.equal(state.driverInputs.provided.Sd,420);
  },"metric",null,true);
  runTable(({nodes})=>{
    assert.equal(nodes.filter(node=>node.tagName==="TABLE"&&!node.hidden).length,2);
    assert.equal(nodes.filter(node=>node.tagName==="CAPTION").length,0);
  });
});

test("live calculated values never become supplied measurements unless edited",()=>{
  runTable(({state,bySuffix,input,edits})=>{
    const q=bySuffix("-Qts");
    assert.equal(q.value,"");assert.equal(q.dataset.driverProvenance,"calculated");assert.ok(Number(q.placeholder)>0);
    const inferred=state.driverInputs.inferred.Qts;
    q.dispatchEvent({type:"focus"});q.dispatchEvent({type:"blur"});
    assert.equal(state.driverInputs.provided.Qts,undefined);
    assert.equal(state.driverInputs.inferred.Qts,inferred);
    assert.equal(edits.length,0);
    input("-Qts",5);
    assert.equal(state.driverInputs.provided.Qts,5);
    assert.equal(state.driverInputs.inferred.Qts,undefined);
    assert.equal(q.dataset.driverProvenance,"conflict-source");assert.equal(q.attrs["aria-invalid"],"true");
    assert.ok(state.driverInputs.errors.length);
    input("-Qts","");
    assert.equal(state.driverInputs.provided.Qts,undefined);assert.equal(q.dataset.driverProvenance,"calculated");
    assert.equal(state.driverInputs.inferred.Qts,inferred);
  },"metric",null,true);
});
test("valid T/S typing waits for a short pause, and blur commits immediately",async()=>{
  await runTable(async({state,input,bySuffix,edits})=>{
    const previous=state.driverInputs.provided.Sd;
    input("-Sd",4,false);input("-Sd",42,false);input("-Sd",420,false);
    assert.equal(state.driverInputs.provided.Sd,previous);assert.equal(edits.length,0);
    await new Promise(resolve=>setTimeout(resolve,270));
    assert.equal(state.driverInputs.provided.Sd,420);assert.equal(edits.length,1);
    input("-Sd",430,false);assert.equal(state.driverInputs.provided.Sd,420);
    bySuffix("-Sd").dispatchEvent({type:"blur"});assert.equal(state.driverInputs.provided.Sd,430);
    assert.equal(edits.length,2);
    input("-Sd",-2,false);bySuffix("-Sd").dispatchEvent({type:"blur"});
    assert.equal(state.driverInputs.provided.Sd,430,"invalid typed value does not replace the last supplied measurement");
    assert.equal(bySuffix("-Sd").dataset.driverProvenance,"invalid");
    assert.ok(state.driverInputs.errors.some(e=>e.includes("Sd must be positive")));
    input("-Sd",440);assert.equal(state.driverInputs.provided.Sd,440);
    assert.ok(!state.driverInputs.errors.some(e=>e.includes("Sd must be positive")));
  },"metric",null,true);
});

test("driver tables use a single value column and inline provenance marks",()=>{
  for(const inInspector of [true,false])runTable(({nodes,bySuffix,input,state})=>{
    const tables=nodes.filter(n=>n.tagName==="TABLE"&&!n.hidden);
    for(const table of tables){
      const header=table.children.find(n=>n.tagName==="THEAD").children[0];
      assert.deepEqual(header.children.map(n=>n.textContent),["Parameter","Value"]);
      for(const row of table.children.find(n=>n.tagName==="TBODY").children)assert.equal(row.children.length,2);
    }
    const q=bySuffix("-Qts"),marker=bySuffix("-Qts-state");
    assert.equal(q.value,"");assert.ok(Number(q.placeholder)>0);
    assert.equal(marker.textContent,"Calculated");assert.equal(marker.hidden,false);
    assert.match(q.attrs["aria-describedby"],/-Qts-state/);
    assert.match(marker.attrs["title"],/Calculated from/);
    const inferred=state.driverInputs.inferred.Qts;
    input("-Qts",5);
    assert.equal(marker.textContent,"Likely conflict source");assert.equal(q.value,"5.000");assert.equal(state.driverInputs.provided.Qts,5);
    assert.equal(marker.hidden,false);assert.match(marker.attrs["title"],/disagree|conflicts/);
    input("-Qts","");
    assert.equal(marker.textContent,"Calculated");assert.equal(state.driverInputs.inferred.Qts,inferred);
    input("-Qts",-.5);
    assert.equal(marker.textContent,"Check entry");assert.equal(q.attrs["aria-invalid"],"true");
    input("-Qts","");
    assert.equal(bySuffix("-Pmax").placeholder,"");
    input("-dimension-diameter","");
    assert.equal(bySuffix("-dimension-diameter").placeholder,"Auto");
    assert.equal(bySuffix("-dimension-diameter").value,"");
  },"metric",null,inInspector);
});

test("new causal edit is distinguished from related rows and clears on correction",()=>{
  runTable(({state,input,bySuffix})=>{
    const initial=state.driverInputs.inferred.Fs;
    input("-Fs",70);
    assert.equal(bySuffix("-Fs").dataset.driverProvenance,"conflict-source");
    assert.equal(bySuffix("-Fs-state").textContent,"Likely conflict source");
    assert.equal(bySuffix("-Mmd").dataset.driverProvenance,"conflict");
    assert.equal(bySuffix("-Mmd-state").textContent,"!");
    assert.match(bySuffix("-Mmd-state").attrs["aria-label"],/Related conflict/);
    assert.equal(bySuffix("-Mmd-state").dataset.conflictPulse,undefined);
    assert.match(bySuffix("-Fs-state").attrs.title,/does not prove/);
    input("-Fs",initial);
    assert.equal(bySuffix("-Fs").dataset.driverProvenance,"supplied");
    assert.equal(bySuffix("-Fs-state").hidden,true);
    assert.equal(bySuffix("-Cms").dataset.driverProvenance,"supplied");
    input("-Qts",5);
    assert.equal(bySuffix("-Qts").dataset.driverProvenance,"conflict-source");
    input("-Qts","");
    assert.equal(bySuffix("-Qts").dataset.driverProvenance,"calculated");
    assert.equal(bySuffix("-Qts-state").textContent,"Calculated");
  },"metric",null,true);
});

test("existing imported conflicts do not single out a measurement as causal",()=>{
  runTable(({state,bySuffix,input})=>{
    assert.ok(state.driverInputs.errors.length>0);
    assert.equal(bySuffix("-Qts").dataset.driverProvenance,"conflict");
    assert.equal(bySuffix("-Qts-state").textContent,"!");
    assert.match(bySuffix("-Qts-state").attrs["aria-label"],/Related conflict/);
    assert.equal(bySuffix("-Qts-state").dataset.conflictPulse,"true");
    bySuffix("-Qts-state").dispatchEvent({type:"animationend"});
    assert.equal(bySuffix("-Qts-state").dataset.conflictPulse,undefined);
    assert.equal(bySuffix("-Qes").dataset.driverProvenance,"conflict");
    input("-Qts",.8);
    assert.equal(bySuffix("-Qts").dataset.driverProvenance,"conflict");
    assert.equal(bySuffix("-Qts-state").dataset.conflictPulse,undefined,"same existing disagreement does not pulse repeatedly");
    input("-Qts","");
    assert.equal(bySuffix("-Qts").dataset.driverProvenance,"calculated");
  },"metric",null,true,{Qes:.5,Qms:5,Qts:.9});
});

test("T/S help defaults to concise routes when incomplete and can collapse/reopen",()=>{
  runTable(({bySuffix,input})=>{
    const status=bySuffix("-status"),help=bySuffix("-entry-help"),button=bySuffix("-help-button"),guide=bySuffix("-completion-guide");
    assert.equal(help.hidden,false);assert.equal(guide.hidden,false);
    assert.equal(button.attrs["aria-expanded"],"true");
    assert.match(guide.textContent,/Recommended next: Fs, Qes, Qms/);
    assert.match(guide.textContent,/Alternative: Cms, Bl, Rms/);
    assert.doesNotMatch(status.textContent,/Recommended next/);
    button.dispatchEvent({type:"click"});assert.equal(help.hidden,true);
    input("-Cms",.0003);assert.equal(help.hidden,true,"manual collapse persists across incomplete edits");
    assert.match(guide.textContent,/Recommended next: Qes, Qms/);
    button.dispatchEvent({type:"click"});assert.equal(help.hidden,false);
    input("-Fs",70);
    assert.match(status.textContent,/disagree/);assert.equal(guide.hidden,true);assert.equal(guide.textContent,"");
    input("-Fs","");assert.equal(help.hidden,false);assert.match(guide.textContent,/Recommended next: Qes, Qms/);
    input("-Bl",15);input("-Rms",2);
    assert.equal(guide.hidden,true);assert.equal(help.hidden,true);assert.equal(button.attrs["aria-expanded"],"false");
    button.dispatchEvent({type:"click"});assert.equal(help.hidden,false);assert.equal(guide.hidden,true);
    assert.match(help.children[0].textContent,/Keep this help open for live suggestions/);assert.ok(help.children[1].textContent.length>0,"brief help remains available when complete");
  },"metric",null,true,{Sd:350,Re:6,Le:1,Mmd:100});
});

test("Clear driver inputs becomes Undo and restores exact scoped measurements and reference",()=>{
  const driverData={name:"Test reference",extra:{rePrime:.1,Leb:.2,semiLe:1.234567,Ke:.2,Rss:4,SemiInductance:1,Pmax:543,Xmech:25}};
  runTable(({state,bySuffix,select,input})=>{
    select("Le units and measurement frequency","mH|1000");
    input("-Qes",.3); // Explicit provenance may be conflicting; it must survive Undo.
    const before={provided:structuredClone(state.driverInputs.provided),driver:structuredClone(state.hornrespDriver),fq:state.driverInputs.leFrequencyHz};
    const clear=bySuffix("-clear");assert.equal(clear.textContent,"Clear driver inputs");
    clear.dispatchEvent({type:"click"});
    assert.equal(clear.textContent,"Undo");assert.equal(clear.disabled,false);
    assert.doesNotMatch(clear.className,/hr-destructive-action/);
    assert.deepEqual(state.driverInputs.provided,{});
    assert.equal(driverXmax(state),undefined);assert.deepEqual(driverDimensions(state),{});
    state.values.Eg=47; // An unrelated edit must not be rolled back.
    clear.dispatchEvent({type:"click"});
    assert.equal(clear.textContent,"Clear driver inputs");
    assert.match(clear.className,/hr-destructive-action/);
    assert.deepEqual(state.driverInputs.provided,before.provided);
    assert.deepEqual(state.hornrespDriver,before.driver);
    assert.equal(state.driverInputs.leFrequencyHz,before.fq);
    assert.equal(state.values.Eg,47);
    clear.dispatchEvent({type:"click"});
    input("-Sd",450);assert.equal(clear.textContent,"Clear driver inputs");
    assert.equal(state.driverInputs.provided.Sd,450);
    assert.equal(state.driverInputs.provided.Re,undefined);
  },"metric",driverData,true);
});
test("driver undo is scoped to the same mounted record identity and survives display rerender",()=>{
  const before=globalThis.document;
  globalThis.document={head:new Element("head"),getElementById(){return null;},createElement(tag){return new Element(tag);},querySelectorAll(){return [];}};
  try{
    const state={id:"sealed",values:{Sd:300,Re:6},sections:{}};
    const render=record=>{
      const container=new Element("div");container.closest=()=>container;
      renderDriverTable({container,state:record,template:{params:[]}});
      return all(container).find(n=>n.id?.endsWith("-clear"));
    };
    const initial=render(state);initial.dispatchEvent({type:"click"});assert.equal(initial.textContent,"Undo");
    const switched=render(structuredClone(state));assert.equal(switched.textContent,"Clear driver inputs");assert.equal(switched.disabled,true);
    switched.dispatchEvent({type:"click"});assert.equal(switched.textContent,"Clear driver inputs");
    const same=render(state);assert.equal(same.textContent,"Undo");same.dispatchEvent({type:"click"});
    assert.deepEqual(state.driverInputs.provided,{Sd:300,Re:6});assert.equal(same.textContent,"Clear driver inputs");
  }finally{globalThis.document=before;}
});

test("semi-inductance uses the shared joined numeric lane and keeps the Ke unit and measurement",()=>{
  const extra={rePrime:0,Leb:0.42,semiLe:1.25,Ke:.234,Rss:4,SemiInductance:1};
  runTable(({nodes,state})=>{
    const rows=nodes.filter(e=>e.className==="hr-driver-semi-row");
    assert.equal(rows.length,5);
    for(const row of rows){
      assert.equal(row.tagName,"TR");
      assert.deepEqual(row.children.map(e=>e.tagName),["TH","TD"]);
      assert.equal(row.children[0].scope,"row");
      const line=row.children[1].children[0];assert.equal(line.className,"hr-driver-field-line");
      const joined=line.children[0];assert.equal(joined.className,"hr-unit-entry hr-driver-entry");
      assert.equal(joined.children[0].tagName,"INPUT");
      assert.equal(joined.children[1].className,"hr-input-unit");
    }
    const ke=rows.find(row=>all(row).some(n=>n.attrs?.["aria-label"]==="Ke (Ω·s½) semi-inductance"));
    assert.ok(ke);
    const joined=ke.children[1].children[0].children[0];
    assert.equal(joined.children[1].textContent,"Ω·s½");
    const input=joined.children[0];input.dispatchEvent({type:"focus"});
    assert.equal(Number(input.value),extra.Ke);
    input.value=".345";input.dispatchEvent({type:"input"});
    assert.equal(state.hornrespDriver.extra.Ke,.345);
  },"metric",{name:"Test SLE",extra},true);
});

test("driver step completion formats without rounding the supplied datum and SLE uses one list",()=>{
 const extra={rePrime:0,Leb:.42,semiLe:1.25,Ke:.234,Rss:4,SemiInductance:1};
 runTable(({nodes,state,bySuffix})=>{
   const input=bySuffix("-Cms");const native=state.driverInputs.provided.Cms;
   input.dispatchEvent({type:"numeric-step-start"});input.value="0.000312456789012345";
   input.dispatchEvent({type:"input"});input.dispatchEvent({type:"change"});input.dispatchEvent({type:"numeric-step-end",detail:{changed:true}});
   assert.equal(state.driverInputs.provided.Cms,.000312456789012345);
   assert.notEqual(input.value,"0.000312456789012345");
   input.dispatchEvent({type:"numeric-step-start"});assert.equal(Number(input.value),state.driverInputs.provided.Cms);
   assert.notEqual(native,state.driverInputs.provided.Cms);
   const grid=nodes.find(e=>e.className==="hr-driver-grid hr-driver-semi-grid");
   assert.equal(grid.tagName,"TABLE");
   assert.equal(grid.children.some(e=>e.tagName==="THEAD"),false);
   const body=grid.children.find(e=>e.tagName==="TBODY");
   assert.equal(body.children.length,5);
   assert.ok(body.children.every(row=>row.className==="hr-driver-semi-row"));
 },"metric",{name:"Test SLE",extra},true);
});
