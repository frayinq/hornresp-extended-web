import {test} from "node:test";
import assert from "node:assert/strict";
import {deriveDriver} from "../driver-table.js";
test("T/S dependencies calculate only from sufficient measurements",()=>{
  const partial={Qes:.5};
  assert.equal(deriveDriver(partial).inferred.Qts,undefined);
  const provided={Qes:.5,Qms:5};
  const first=deriveDriver(provided);
  assert.equal(first.inferred.Qts,.5*5/5.5);
  assert.deepEqual(first.dependencies.Qts,["Qes","Qms"]);
  assert.deepEqual(provided,{Qes:.5,Qms:5});
});
test("conflicting supplied T/S values remain authoritative and are identified",()=>{
  const provided={Qes:.5,Qms:5,Qts:.9,Sd:250,Cms:.0005};
  const d=deriveDriver(provided);
  assert.equal(d.entered.Qts,.9);assert.equal(d.inferred.Qts,undefined);
  for(const field of ["Qes","Qms","Qts"])assert.match(d.conflicts[field].join(" "),/disagree/);
  assert.ok(d.inferred.Vas>0);assert.equal(d.conflicts.Vas,undefined);
  assert.deepEqual(d.entered,provided);
});
test("invalid supplied or out-of-range physical inputs do not seed inferences or get silently replaced",()=>{
  const invalid=deriveDriver({Qes:.5,Qms:5,Qts:-.1});
  assert.equal(invalid.inferred.Qts,undefined);assert.match(invalid.errors.join(" "),/Qts must be/);
  const outOfRange=deriveDriver({Sd:10,Cms:.0005},[{key:"Sd",min:20,max:1000}]);
  assert.equal(outOfRange.values.Sd,undefined);assert.equal(outOfRange.inferred.Vas,undefined);
  assert.equal(outOfRange.entered.Sd,10);assert.match(outOfRange.errors.join(" "),/outside the solver range/);
});
test("inferred values depending on a conflicting relationship are provisional",()=>{
  const d=deriveDriver({Fs:100,Cms:.0005,Mms:500,Sd:250,Qes:.5,Re:5});
  assert.ok(d.inferred.Bl>0);assert.ok(d.conflicts.Bl?.length);
});
