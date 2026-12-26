import test from "node:test";
import assert from "node:assert/strict";
import {newEditorRecord,wizardSetChamber,setHornDuct,usesPairedHornChambers,supportsHornStuffing,enclosureInputSpec,enclosureValueProblem,enclosureParamVisible} from "../editor.js";
const spec=(key,value,unit="cm",min=0,max=100000)=>({key,value,unit,min,max,group:"chambers"});
const template=(mode="stubbed")=>({id:"sh1",family:"horn",mode,params:[spec("Vtc",1200,"cm3"),spec("Atc",500,"cm2"),spec("Vrc",10,"L"),spec("Lrc",15),spec("Tal",4),{key:"rear_kind",value:"closed",choices:[{value:"none"},{value:"closed"},{value:"lined"},{value:"vented"}]},spec("Ap1",0,"cm2"),spec("Lp",0),spec("Ap",100,"cm2"),spec("Lpt",10)],sections:[{group:"main",items:[{profile:"Con",a:200,b:300,l:15}]}]});
test("throat activation restores a complete pair, ordinary edits do not modify the other value",()=>{
 for(const mode of ["serial","serial-rear","offset","stubbed","compound","tapped"]){
  const model=template(mode),state=newEditorRecord(model),memory={};
  assert(usesPairedHornChambers(model));
  assert.equal(state.values.Vtc,0);assert.equal(state.values.Atc,0);
  wizardSetChamber(model,state,"throat",true,"metric",memory);
  assert.equal(state.values.Vtc,1200);assert.equal(state.values.Atc,500);
  state.values.Vtc=1700;state.values.Atc=650;
  wizardSetChamber(model,state,"throat",false,"metric",memory);
  assert.equal(state.values.Vtc,0);assert.equal(state.values.Atc,0);
  wizardSetChamber(model,state,"throat",true,"metric",memory);
  assert.equal(state.values.Vtc,1700);assert.equal(state.values.Atc,650);
  wizardSetChamber(model,state,"rear","closed","metric",memory);
  assert(state.values.Vrc>0&&state.values.Lrc>0);
  state.values.Tal=0;
  wizardSetChamber(model,state,"rear","lined","metric",memory);
  assert.equal(state.values.Tal,4);
 }
});
test("Optional adapter/duct needs an active chamber and two positive dimensions; disables/restores pair together",()=>{
 const model=template("tapped"),state=newEditorRecord(model),memory={};
 assert(!setHornDuct(model,state,"throat",true,"metric",memory));
 wizardSetChamber(model,state,"throat",true,"metric",memory);
 assert(setHornDuct(model,state,"throat",true,"metric",memory));
 assert.equal(state.values.Ap1,500);assert.equal(state.values.Lp,10);
 state.values.Ap1=200;state.values.Lp=17;
 setHornDuct(model,state,"throat",false,"metric",memory);
 assert.equal(state.values.Ap1,0);assert.equal(state.values.Lp,0);
 setHornDuct(model,state,"throat",true,"metric",memory);
 assert.equal(state.values.Ap1,200);assert.equal(state.values.Lp,17);
 assert(!setHornDuct(model,state,"rear",true));
 wizardSetChamber(model,state,"rear","closed","metric",memory);
 setHornDuct(model,state,"rear",true,"metric",memory);
 assert.equal(state.values.Ap,100);assert.equal(state.values.Lpt,10);
});
test("the native zero-port exception is explicit and disabled port length is not a visible no-op",()=>{
 const p=spec("Ap2",100,"cm2");
 const model={id:"bp6s",mode:"stock-box",family:"direct"};
 const state={values:{Ap2:0,radiation:"front"}};
 assert.equal(enclosureInputSpec(model,state,p).min,0);
 assert(!enclosureParamVisible(model,state,spec("Lp2",10)));
 assert(!enclosureParamVisible(model,state,spec("Qp2",80)));
 assert(enclosureParamVisible(model,{values:{Ap2:100}},spec("Lp2",10)));
 assert(enclosureInputSpec({...model,id:"bp6p"},{values:{radiation:"combined"}},p).min>0);
 assert(enclosureInputSpec({...model,id:"bp8p"},state,p).min>0);
 assert.equal(enclosureInputSpec({...model,id:"bass-reflex"},state,spec("Lpt",10)).min,0);
 assert(enclosureInputSpec({...model,id:"sealed",mode:"sealed"},state,spec("Vrc",20)).min>0);
});
test("specific physical geometry checks reject invalid edits but permit valid boundaries",()=>{
 const model={id:"bp4",mode:"stock-box",family:"direct"},state={values:{Lo1:3,Lc1:10}};
 assert.match(enclosureValueProblem(model,state,spec("Lo1",3),11),/offset Lo1/);
 assert.equal(enclosureValueProblem(model,state,spec("Lo1",3),10),"");
 assert.match(enclosureValueProblem(model,state,spec("Lc1",10),2),/offset Lo1/);
 const lined={values:{rear_kind:"lined",Vrc:10,Lrc:15,Tal:4}};
 assert.match(enclosureValueProblem(model,lined,spec("Tal",4),20),/lining/);
 assert.equal(enclosureValueProblem(model,lined,spec("Tal",4),5),"");
 const baffle={id:"flat_baffle",family:"direct",mode:"flat_baffle"};
 assert.match(enclosureValueProblem(baffle,{values:{Sd:350}},spec("baffle_area",500),350),/driver area Sd/);
 assert.equal(enclosureValueProblem(baffle,{values:{Sd:350}},spec("baffle_area",500),351),"");
});
test("stuffing is offered only for the supported finite horn profiles",()=>{
 const model=template("serial"),state=newEditorRecord(model);
 state.values.space=2;assert(supportsHornStuffing(model,state));
 state.sections.main[0].profile="Cyl";assert(!supportsHornStuffing(model,state));
 state.sections.main[0].profile="Par";state.values.space=0;assert(!supportsHornStuffing(model,state));
 state.values.space=2;assert(supportsHornStuffing(model,state));
});
