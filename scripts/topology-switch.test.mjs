import {test} from "node:test";
import assert from "node:assert/strict";
import {convertTopology} from "../topology-switch.js";
import {newEditorRecord,editorTopologyOptions,editorTopologyOptionValue} from "../editor.js";
import {createDesktopFileActions} from "../desktop-file-actions.js";
import {cleanDriverArrangement} from "../driver-arrangement.js";
import {cleanSignal} from "../signal.js";
const num=(key,value,unit,group="chambers",min=0,max=1e7)=>({key,value,unit,group,min,max});
const pick=(key,value,opts,group="radiation")=>({key,value,unit:"n/a",group,choices:opts.map(value=>({value,label:String(value)}))});
const driver=[num("Sd",500,"cm2","driver"),num("Eg",2.83,"V","driver"),num("Rg",0,"Ω","driver")];
const radiation=[pick("space",2,[.5,1,2,4]),pick("radiation","front",["front","rear","combined"])];
const rear=[pick("rear_kind","closed",["closed","none"],"chambers"),num("Vrc",35,"L"),num("Lrc",25,"cm")];
const sections=[{group:"main",label:"Horn",min:3,max:7,profiles:["Con","Cyl","Exp"],items:Array.from({length:4},(_,i)=>({a:100+i*20,b:120+i*20,l:40,profile:"Con"}))}];
const th={id:"th",label:"TH",mode:"tapped",family:"horn",params:[...radiation,...driver,...rear,num("Vtc",0,"cm3"),num("Atc",0,"cm2")],sections,taps:[2,4]};
const sealed={id:"sealed",label:"Sealed",mode:"sealed",family:"direct",params:[...radiation,...driver,pick("rear_kind","closed",["closed","lined"],"chambers"),num("Vrc",30,"L"),num("Lrc",20,"cm")],sections:[]};
const bandpass=(id)=>({id,label:id,mode:"stock-box",family:"direct",params:[...radiation,...driver,
  num("Vc1",125,"L"),num("Lc1",30,"cm"),num("Vc2",50,"L"),num("Lc2",25,"cm"),
  num("Ap1",250,"cm2"),num("Lp1",30,"cm"),num("Ap2",150,"cm2"),num("Lp2",25,"cm")],sections:[]});
const convert=(s,a,b)=>convertTopology(s,a,b,newEditorRecord(b,"metric"));
test("topology switch retains driver inputs, nominal load and system/mount signal, initializes target dimensions, and removes incompatible schema fields",()=>{
 const src=newEditorRecord(sealed);Object.assign(src.values,{Sd:733.4,Eg:45,Rg:.2,Vrc:70,Lrc:30,space:1});
 src.driverInputs={provided:{Sd:733.4},inferred:{},missing:["Cms"],errors:[]};
 src.hornrespDriver={name:"Test driver",extra:{Xmax:24}};
 src.nominalLoadOhms=8;src.signal={system:{delayMs:1,filters:[]},independent:false,mounts:{}};
 const before=structuredClone(src);const {record}=convert(src,sealed,th);
 assert.equal(record.id,"th");assert.equal(record.values.Sd,733.4);assert.equal(record.values.Eg,45);assert.equal(record.values.space,1);
 assert.equal(record.values.rear_kind,"closed");assert.equal(record.values.Vrc,70);assert.equal(record.values.Lrc,30);
 assert.deepEqual(record.driverInputs,src.driverInputs);assert.deepEqual(record.signal,src.signal);
 assert.deepEqual(record.hornrespDriver,src.hornrespDriver);assert.equal(record.nominalLoadOhms,8);
 assert.deepEqual(record.taps,[2,4]);assert.deepEqual(src,before);
 assert.deepEqual(convert(record,th,th).record,record);
});
test("carry a numbered chamber and only ports whose physical connectivity is unchanged",()=>{
 const a=bandpass("bp6s"),b=bandpass("bp6p");
 const source=newEditorRecord(a);Object.assign(source.values,{Vc1:151.32,Lc1:42.5,Vc2:67.4,Lc2:19,Ap1:315,Lp1:36,Ap2:802,Lp2:90});
 const {record}=convert(source,a,b);
 for(const k of ["Vc1","Lc1","Vc2","Lc2","Ap1","Lp1"])assert.equal(record.values[k],source.values[k],k);
 assert.equal(record.values.Ap2,150);assert.equal(record.values.Lp2,25);
});
test("retain compatible tapped path and actual mount taps; preserve co-located homogeneous mounts and trim only incompatible mixed arrangement with explicit warning",()=>{
 const src=newEditorRecord(th);
 src.taps=[2,3];src.drivers={wiring:"series",rows:[{mount:"isobaric",coilWiring:"parallel",taps:[2,3]},{mount:"isobaric",coilWiring:"parallel",taps:[2,4]}]};
 src.signal={system:{delayMs:0,filters:[]},independent:true,mounts:{"2":{delayMs:3,filters:[]}}};
 const t2={...th,id:"th1",label:"TH1"};let out=convert(src,th,t2).record;
 assert.deepEqual(out.sections,src.sections);assert.deepEqual(out.drivers,src.drivers);
 out=convert(src,th,sealed).record;
 assert.ok(!out.taps);assert.equal(out.drivers.rows.length,2);assert.deepEqual(out.signal,src.signal);
 cleanDriverArrangement(out.drivers,{tapped:false});cleanSignal(out.signal,2);
 src.drivers.rows[1].mount="single";delete src.drivers.rows[1].coilWiring;
 let mixed=convert(src,th,sealed);assert.match(mixed.warnings.join(" "),/Mixed tapped mounts/);
 assert.equal(mixed.record.drivers.rows.length,1);assert.deepEqual(mixed.record.signal.mounts,{});assert.equal(mixed.record.signal.independent,false);
 cleanSignal(mixed.record.signal,1);cleanDriverArrangement(mixed.record.drivers,{tapped:false});
});
test("selector consolidates only equivalent families, keeps distinct PH/compound routes, and preserves active legacy ID selection",()=>{
 const ids=["th","th1","od","od1","od2","sh1","sh2","sh3","sh4","ch","ch1","ch2","ch3","ph1","ph2","ph3","ph4","bp6s","sealed"];
 const templates=ids.map(id=>({id,label:id}));const opts=editorTopologyOptions(templates);
 assert.equal(opts.length,ids.length-7);
 assert.deepEqual(new Set(opts.flatMap(x=>x.variants)),new Set(ids));
 assert.deepEqual(opts.filter(x=>x.code?.startsWith("PH")).map(x=>x.code),["PHC","PHM","PHL","PHU"]);
 assert.deepEqual(opts.filter(x=>["ch","ch1","ch3"].includes(x.value)).map(x=>x.code),["CH","CHF","CHB"]);
 assert.equal(editorTopologyOptionValue(templates,"th1"),"th");
 assert.equal(editorTopologyOptionValue(templates,"od2"),"od");
 assert.equal(editorTopologyOptionValue(templates,"sh4"),"sh1");
 assert.equal(editorTopologyOptionValue(templates,"ch2"),"ch1");
 assert.equal(editorTopologyOptionValue(templates,"ph3"),"ph3");
 assert.equal(editorTopologyOptionValue([{id:"th1",label:"TH1"}],"th1"),"th1");
 assert.ok(opts.every(x=>/^[A-Z0-9]{2,5} · /.test(x.label)&&!/^([HD]) · /.test(x.label)&&["H","D"].includes(x.marker)));
});
test("topology edits have distinct undo and redo snapshots; ordinary record loads still reset history",async()=>{
 let state=newEditorRecord(th);
 const original=structuredClone(state);
 const actions=createDesktopFileActions({getState:()=>state,loadState:s=>{state=s;actions.noteState(s);},storage:{getItem:()=>null,setItem(){}}});
 actions.resetHistory(state);
 state=convert(state,th,sealed).record;const second=structuredClone(state);actions.noteState(state,{allowTopologyChange:true});
 const b=bandpass("bp6s");state=convert(state,sealed,b).record;const third=structuredClone(state);actions.noteState(state,{allowTopologyChange:true});
 assert.ok(actions.availability().canUndo);
 await actions.handle("undo");assert.deepEqual(state,second);
 await actions.handle("undo");assert.deepEqual(state,original);
 await actions.handle("redo");assert.deepEqual(state,second);
 await actions.handle("redo");assert.deepEqual(state,third);
 state=newEditorRecord(th);actions.noteState(state);assert.equal(actions.availability().canUndo,false);
});

test("disabled source port cannot erase a newly required native target duct",()=>{
 const a=bandpass("bp6s"),b=bandpass("bp6p");
 const src=newEditorRecord(a);src.values.Ap1=0;src.values.Lp1=0;
 const out=convert(src,a,b).record;
 assert.equal(out.values.Ap1,250);assert.equal(out.values.Lp1,30);
});
