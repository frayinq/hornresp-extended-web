import {test} from "node:test";
import assert from "node:assert/strict";
import {deriveDriver,recommendDriverCompletion,driverCompletionText,DRIVER_KEYS} from "../driver-table.js";
const native={Sd:350,Re:6,Le:1,Mmd:100,Cms:.0003123456789012345,Bl:15,Rms:2};
const full=deriveDriver(native),measurements={...full.entered,...full.inferred};
const select=keys=>Object.fromEntries(keys.map(k=>[k,measurements[k]]));
test("empty entry recommends the native basis, distinguishing non-inferable Le",()=>{
  const route=recommendDriverCompletion(deriveDriver({}));
  assert.deepEqual(route.required,["Le"]);
  assert.deepEqual(route.recommended,DRIVER_KEYS.filter(k=>k!=="Le"));
  assert.equal(route.basis,"native");
  assert.match(driverCompletionText(deriveDriver({})),/^Le is optional; enter 0 to ignore inductance\.\nRecommended next:/);
  assert.equal(route.alternative.length,route.recommended.length);
  assert.ok(route.alternative.some(key=>!route.recommended.includes(key)));
  assert.equal((driverCompletionText(deriveDriver({})).match(/Alternative:/g)||[]).length,1);
});
test("four-measurement native subsets get a practical shortest route and one useful alternative",()=>{
  const cases=[
    [["Sd","Re","Le","Mmd"],[],["Fs","Qes","Qms"]],
    [["Sd","Re","Le","Bl"],[],["Fs","Vas","Qms"]],
    [["Sd","Re","Mmd","Cms"],["Le"],["Qes","Qms"]],
    [["Sd","Re","Bl","Rms"],["Le"],["Fs","Vas"]]
  ];
  for(const [keys,required,recommended] of cases){
    const provided=select(keys),snapshot={...provided},result=deriveDriver(provided);
    const route=recommendDriverCompletion(result);
    assert.deepEqual(route.required,required);assert.deepEqual(route.recommended,recommended);
    assert.equal(route.basis,"datasheet");assert.deepEqual(provided,snapshot);
    assert.equal(route.required.length+route.recommended.length,3);
    const completed=deriveDriver({...provided,...select([...required,...recommended])});
    assert.deepEqual(completed.missing,[]);assert.deepEqual(completed.errors,[]);
    assert.equal(route.alternative.length,recommended.length);
    assert.ok(route.alternative.some(key=>!recommended.includes(key)));
    const alternate=deriveDriver({...provided,...select([...required,...route.alternative])});
    assert.deepEqual(alternate.missing,[]);assert.deepEqual(alternate.errors,[]);
    // Choosing a known measurement from either route updates the suggestion;
    // neither route writes its measurements into the source.
    const shorter=recommendDriverCompletion(deriveDriver({...provided,...select([recommended[0]])}));
    assert.equal(shorter.required.length+shorter.recommended.length,2);
  }
});
test("a different valid measurement path recalculates the recommendation",()=>{
  const provided=select(["Sd","Re","Le","Mmd"]);
  const first=recommendDriverCompletion(deriveDriver(provided));
  assert.ok(first.recommended.includes("Fs"));
  const next=recommendDriverCompletion(deriveDriver({...provided,Cms:native.Cms}));
  assert.deepEqual(next.recommended,["Qes","Qms"]);
  assert.equal(deriveDriver({...provided,Cms:native.Cms,...select(next.recommended)}).missing.length,0);
});
test("zero Rms and degenerate supplied Q do not imply impossible extra Q measurements",()=>{
  const zero=deriveDriver({Sd:350,Re:6,Le:1,Rms:0});
  assert.deepEqual(recommendDriverCompletion(zero).recommended,["Fs","Vas","Qes"]);
  const equalQ=deriveDriver({Sd:350,Re:6,Qes:.5,Qts:.5});
  assert.ok(equalQ.info.some(message=>message.includes("too close")));
  const route=recommendDriverCompletion(equalQ);
  assert.ok(route.recommended.includes("Rms"));assert.ok(!route.recommended.includes("Qms"));
});
test("complete, conflicting, malformed, and out-of-range data do not receive a completion route",()=>{
  assert.equal(recommendDriverCompletion(full).kind,"complete");
  assert.equal(driverCompletionText(full),"");
  for(const invalid of [
    deriveDriver({Qes:.5,Qms:5,Qts:.9}),
    deriveDriver({Sd:-1}),
    deriveDriver({Sd:10},[{key:"Sd",min:20,max:1000}])
  ]){
    assert.deepEqual(recommendDriverCompletion(invalid),{kind:"invalid",required:[],recommended:[]});
    assert.equal(driverCompletionText(invalid),"");
  }
});

test("no second route is displayed when only independent Le is missing",()=>{
  const partial={...native};delete partial.Le;
  const route=recommendDriverCompletion(deriveDriver(partial));
  assert.deepEqual(route.required,["Le"]);assert.deepEqual(route.recommended,[]);
  assert.equal(route.alternative,undefined);
  assert.doesNotMatch(driverCompletionText(deriveDriver(partial)),/Alternative/);
});
