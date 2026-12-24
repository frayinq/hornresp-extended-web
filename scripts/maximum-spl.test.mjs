import {test} from "node:test";
import assert from "node:assert/strict";
import {
  buildMaximumSpl, maximumSplLimits, updateMaximumSpl, selectMaximumSplCurves as select,
  MAXIMUM_SPL_PANEL as PANEL, MAXIMUM_SPL_ID as MAX, XMAX_LIMIT_ID as X, PMAX_LIMIT_ID as P
} from "../maximum-spl.js";
const finite=Number.isFinite;
const trace=(id,unit,values)=>({id,label:id,unit,values});
const record=(extra={Xmax:10,Pmax:100})=>({id:"th",hornrespDriver:{extra}});
const result=(spl=[90,90,90,90],exc=[1,10,0,2],power=[10,1,100,0])=>({
  freq:[20,30,40,100],
  charts:{power:[trace("spl","dB",spl),trace("electrical-watts","W",power)],
    excursion:[trace("driver","mm",exc)]}
});
const at=(curves,id)=>curves.find(t=>t.id===id);
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);

test("independent Xmax/Pmax curves use correct power and displacement scaling; min is binding",()=>{
  const curves=buildMaximumSpl(record(),result());
  const x=at(curves,X),p=at(curves,P),m=at(curves,MAX);
  approx(x.values[0],110);approx(p.values[0],100);approx(m.values[0],100);
  approx(x.values[1],90);approx(p.values[1],110);approx(m.values[1],90);
  assert.equal(x.values[2],null);assert.equal(x.limitStates[2],"unbounded");
  approx(m.values[2],90);
  assert.equal(p.values[3],null);assert.equal(p.limitStates[3],"unbounded");
  approx(m.values[3],90+20*Math.log10(5));
  assert.deepEqual(m.bindingConstraint,["pmax","xmax","pmax","xmax"]);
});
test("raw data remains intact and selections recompute combined independently",()=>{
  const r=result();updateMaximumSpl(record(),r);
  const raw=r.charts[PANEL],before=JSON.stringify(raw);
  let s=select(raw,{xmaxEnabled:true,pmaxEnabled:false});
  assert.equal(at(s,P),undefined);assert.deepEqual(at(s,MAX).values,at(s,X).values);
  s=select(raw,{xmaxEnabled:false,pmaxEnabled:true});
  assert.equal(at(s,X),undefined);assert.deepEqual(at(s,MAX).values,at(s,P).values);
  assert.deepEqual(select(raw,{xmaxEnabled:false,pmaxEnabled:false}),[]);
  assert.equal(JSON.stringify(raw),before);
  assert.deepEqual(r.maximumSplLimits.xmax,{value:10,configured:true,available:true});
});
test("missing inputs or absent curve never pretend an enabled constraint is known",()=>{
  const r=record({Xmax:10,Pmax:0}),sol=result();
  let s=buildMaximumSpl(r,sol);
  assert.deepEqual(s.map(t=>t.id),[X,MAX]);assert.ok(at(s,MAX).values.some(finite));
  s=buildMaximumSpl(r,sol,{xmaxEnabled:true,pmaxEnabled:true});
  assert.ok(at(s,MAX).values.every(v=>v===null));
  assert.deepEqual(buildMaximumSpl(record({Xmax:0,Pmax:-1}),sol),[]);
  const unknown=result([90,90,90,90],[null,0,-1,0],[1,0,1,null]);
  s=buildMaximumSpl(record(),unknown);
  assert.deepEqual(at(s,MAX).values,[null,null,null,null]);
  assert.deepEqual(at(s,MAX).limitStates,["unknown","unbounded","unknown","unknown"]);
  assert.ok(at(s,MAX).bindingConstraint.every(x=>x===null));
});
test("signed invalid power and null SPL mask thermal samples instead of infinite prediction",()=>{
  const r=result([90,null,-990,90],[1,1,1,1],[-1,3,1,1]);
  const s=buildMaximumSpl(record(),r);
  assert.deepEqual(at(s,P).values.slice(0,3),[null,null,null]);
  assert.deepEqual(at(s,MAX).values.slice(0,3),[null,null,null]);
});
test("current EQ/filter and voltage scaling cancels exactly for a common drive increase",()=>{
  const r=result([90,95,80,105],[1,5,4,2],[1,2,10,30]);
  const g=[.5,2,Math.sqrt(10),.001];
  const r2=result(r.charts.power[0].values.map((x,i)=>x+20*Math.log10(g[i])),
    r.charts.excursion[0].values.map((x,i)=>x*g[i]),
    r.charts.power[1].values.map((x,i)=>x*g[i]**2));
  const a=buildMaximumSpl(record(),r),b=buildMaximumSpl(record(),r2);
  for(const id of [X,P,MAX])at(a,id).values.forEach((v,i)=>approx(v,at(b,id).values[i]));
});
test("two different tapped mounts constrain using worst excursion and actual per-driver watts, never average",()=>{
  const r={...record(),drivers:{wiring:"parallel",rows:[{mount:"single",taps:[2,3]},{mount:"isobaric",taps:[3,4]}]}};
  const s=result([90,90,90,90],[1,1,1,1],[60,65,10,20]);
  s.arrangement={wiring:"parallel",mountCount:2,driverCount:3};
  s.charts.excursion=[trace("driver-1","mm",[1,1,1,1]),trace("driver-2","mm",[10,1,2,1])];
  s.charts.power.push(trace("driver-watts-1","W",[5,60,0,10]),trace("driver-watts-2","W",[27.5,2.5,5,5]));
  const curves=buildMaximumSpl(r,s);
  approx(at(curves,X).values[0],90);approx(at(curves,P).values[0],90+10*Math.log10(100/27.5));
  approx(at(curves,P).values[1],90+10*Math.log10(100/60));
  assert.deepEqual(at(curves,MAX).bindingConstraint,["xmax","pmax","pmax","pmax"]);
  s.charts.power=s.charts.power.slice(0,2);
  const missing=buildMaximumSpl(r,s);
  assert.ok(at(missing,P).values.every(x=>x===null));
  assert.ok(at(missing,MAX).values.every(x=>x===null));
  assert.equal(maximumSplLimits(r,s).pmax.available,false);
});
test("explicit common-aperture equal-load fallback divides by physical driver count, not mount count",()=>{
  const r={...record(),id:"sealed",drivers:{wiring:"series",rows:[{mount:"isobaric"},{mount:"isobaric"}]}};
  const s=result([90,90,90,90],[1,1,1,1],[40,40,40,40]);
  s.arrangement={wiring:"series",mountCount:2,driverCount:4};
  s.charts.excursion=[trace("driver-1","mm",[1,1,1,1]),trace("driver-2","mm",[1,1,1,1])];
  approx(at(buildMaximumSpl(r,s),P).values[0],100);
  r.signal={independent:true};s.arrangement.wiring="independent";
  assert.equal(maximumSplLimits(r,s).pmax.available,false);
});
test("comparison preserves per-record identity, raw ID, binding and nulls when enabled constraint missing",()=>{
  const a=buildMaximumSpl(record(),result());
  const b=buildMaximumSpl(record({Xmax:10}),result());
  const cmp=(curves,name)=>curves.map((t,i)=>({...t,id:JSON.stringify([name,PANEL,t.id,0]),sourceTraceId:t.id,
    comparisonRecordId:name,label:name+" · "+t.label,comparisonIndex:1,comparisonTraceIndex:i}));
  const raw=[...cmp(a,"A"),...cmp(b,"B")];
  const all=select(raw,{xmaxEnabled:true,pmaxEnabled:true});
  const envelope=name=>all.find(t=>t.sourceTraceId===MAX&&t.comparisonRecordId===name);
  assert.deepEqual(envelope("A").bindingConstraint,["pmax","xmax","pmax","xmax"]);
  assert.ok(envelope("B").values.every(v=>v===null));
  assert.equal(envelope("A").id,JSON.stringify(["A",PANEL,MAX,0]));
  assert.equal(envelope("A").label,"A · Maximum SPL");
  const single=select(raw,{xmaxEnabled:true,pmaxEnabled:false});
  assert.ok(single.every(t=>t.sourceTraceId!==P));
  assert.ok(single.find(t=>t.sourceTraceId===MAX&&t.comparisonRecordId==="B").values.some(finite));
});
test("solver arrangement shape for one isobaric mount and one explicit ordinary mount",()=>{
  const r={...record(),drivers:{wiring:"series",rows:[{mount:"isobaric"}]}};
  const s=result([90,90,90,90],[1,1,1,1],[40,40,40,40]);
  s.arrangement={wiring:"series",mountCount:1,driverCount:2};
  s.charts.excursion=[trace("driver-1","mm",[5,5,5,5])];
  s.charts.power.push(trace("driver-watts-1","W",[20,20,20,20]));
  approx(at(buildMaximumSpl(r,s),P).values[0],90+10*Math.log10(5));
  r.id="sealed";r.drivers.rows=[{mount:"single"}];s.arrangement.driverCount=1;
  s.charts.power.pop();
  approx(at(buildMaximumSpl(r,s),P).values[0],90+10*Math.log10(2.5));
});
