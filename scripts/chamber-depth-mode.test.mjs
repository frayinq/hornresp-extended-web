import test from 'node:test';
import assert from 'node:assert/strict';
import {depthMode,depthModes,changeDepthMode} from '../chamber-depth-mode.js';
test('auto appears only on supported model; old record flag overrides saved ratio',()=>{
 const manual={id:'bp6s',values:{Lc1:40,Lc2:30}},auto={...manual,autoDepth:true};
 assert.equal(depthMode(manual,false),'manual');assert.equal(depthMode(manual,true),'ratio');assert.equal(depthMode(auto,true),'auto');
 assert.deepEqual(depthModes({id:'bp4'}).map(x=>x[0]),['manual','ratio']);
 assert.equal(changeDepthMode({id:'bp4'},false,'auto'),null);
 assert.equal(depthMode({id:'bp4',autoDepth:true},true),'ratio');
});
test('manual and ratio are nonmutating; entering auto retains preference, exiting selects preference',()=>{
 const record={id:'bp6s',values:{Lc1:40,Lc2:30}};
 assert.deepEqual(changeDepthMode(record,false,'ratio'),{ratio:true,autoDepth:false,autoChanged:false});
 assert.deepEqual(changeDepthMode(record,true,'auto'),{ratio:true,autoDepth:true,autoChanged:true});
 const auto={...record,autoDepth:true};
 assert.deepEqual(changeDepthMode(auto,true,'manual'),{ratio:false,autoDepth:false,autoChanged:true});
 assert.deepEqual(changeDepthMode(auto,false,'ratio'),{ratio:true,autoDepth:false,autoChanged:true});
 assert.deepEqual(auto.values,{Lc1:40,Lc2:30});
});

test("local chamber modes migrate old defaults, edit independently, and survive paired Auto depth",async()=>{
 const {chamberModeKeys,cleanChamberDepthModes,chamberDepthMode,chamberRatioLocked,setChamberDepthMode,previewLockedChambers}=await import("../chamber-depth-mode.js");
 const {catalog}=await import("../solver-catalog.js"),m=catalog.templates.find(t=>t.id==="bp6s"),record={id:m.id,values:{Vc1:80,Lc1:30,Vc2:95,Lc2:45}};
 assert.deepEqual(chamberModeKeys(m),["Lc1","Lc2"]);assert.equal(cleanChamberDepthModes(m,undefined,false),undefined);
 assert.deepEqual(cleanChamberDepthModes(m,undefined,true),{Lc1:"ratio",Lc2:"ratio"});
 assert.ok(setChamberDepthMode(record,m,"Lc1","manual",true));assert.equal(chamberDepthMode(record,"Lc2",true),"ratio");
 assert.deepEqual(previewLockedChambers(record,m,true),["chamber2"]);
 const values=structuredClone(record.values);record.autoDepth=true;
 assert.equal(chamberRatioLocked(record,"Lc2",true),false);
 assert.equal(setChamberDepthMode(record,m,"Lc2","manual",true),false);
 assert.deepEqual(previewLockedChambers(record,m,true),[]);
 delete record.autoDepth;assert.equal(chamberRatioLocked(record,"Lc2",true),true);assert.deepEqual(record.values,values);
 assert.deepEqual(cleanChamberDepthModes(m,{Lc1:"manual",Lc2:"ratio",Lc99:"ratio"},true),{Lc1:"manual",Lc2:"ratio"});
});
test("mixed volume changes preserve only selected AR and never modify other chamber or native depth",async()=>{
 const {chamberRatioLocked}=await import("../chamber-depth-mode.js"),{chamberVolumeResize,nativeChamberSize}=await import("../chamber-aspect-ratio.js");
 const record={id:"bp6s",chamberDepthModes:{Lc1:"manual",Lc2:"ratio"},values:{Vc1:64,Lc1:32,Vc2:80,Lc2:40}};
 const oldRatio=nativeChamberSize("Lc2",record.values).ratio;
 if(chamberRatioLocked(record,"Lc1"))throw Error("manual volume should not resize depth");
 record.values.Vc1=128;assert.equal(record.values.Lc1,32);assert.equal(record.values.Lc2,40);
 if(chamberRatioLocked(record,"Lc2"))Object.assign(record.values,chamberVolumeResize("Vc2",record.values,160,{min:.01,max:500}).values);
 assert.ok(Math.abs(nativeChamberSize("Lc2",record.values).ratio/oldRatio-1)<1e-10);assert.equal(record.values.Lc1,32);assert.equal(record.values.Vc1,128);
});
test("native Extended project retains local mode map while legacy formats explain missing metadata",async()=>{
 const {createProjectFile,readProjectFile,legacyExportWarnings}=await import("../project-file.js");
 const record={id:"bp6s",values:{Vc1:80,Lc1:30,Vc2:90,Lc2:40},chamberDepthModes:{Lc1:"manual",Lc2:"ratio"}},before=structuredClone(record);
 const project=createProjectFile({record,name:"Mixed modes"});
 assert.deepEqual(readProjectFile(project.text).record,record);assert.deepEqual(record,before);
 assert.match(legacyExportWarnings({record,format:"hornresp"})[0],/chamber dimension modes/);
});
test("direct preview preserves the one selected native depth without freezing the unlocked chamber",async()=>{
 const {directSizeLayout}=await import("../direct-size-model.js"),diam=a=>2*Math.sqrt(a/Math.PI);
 const parts=[{id:"chamber1",kind:"chamber",volume:100,depth:40,diam:diam(100000/40),label:"C1"},{id:"chamber2",kind:"chamber",volume:80,depth:40,diam:diam(80000/40),label:"C2"},{id:"port1",kind:"port",area:40,depth:20,diam:diam(40),label:"P1"},{id:"port2",kind:"port",area:40,depth:25,diam:diam(40),label:"P2"}];
 const before=structuredClone(parts),base={id:"bp6s",parts,driverArea:100,driverDimensions:{diameter:13,depth:5},autoLayout:true,compactCabinet:true,compactRouting:true};
 const a=directSizeLayout({...base,previewDepthLocks:["chamber1"]});
 assert.ok(a&&!a.notes.length);assert.equal(a.chambers.find(c=>c.part.id==="chamber1").part.depth,40);
 assert.notEqual(a.chambers.find(c=>c.part.id==="chamber2").part.depth,40);
 assert.equal(a.chambers.find(c=>c.part.id==="chamber1").part.volume,100);
 const b=directSizeLayout({...base,previewDepthLocks:["chamber2"]});
 assert.ok(b&&!b.notes.length);assert.equal(b.chambers.find(c=>c.part.id==="chamber2").part.depth,40);
 assert.notEqual(b.chambers.find(c=>c.part.id==="chamber1").part.depth,40);
 assert.deepEqual(parts,before);
});
