import {test} from 'node:test';
import assert from 'node:assert/strict';
import {directGeometryGroups} from '../editor.js';
const params=keys=>keys.map(key=>({key,group:"chambers",...(/^(?:Qp|Kp)/.test(key)?{portControl:key.startsWith("Qp")?"qp":"k"}:{})}));
const grouped=keys=>directGeometryGroups(params(keys)).map(g=>[g.label,g.items.map(p=>p.key)]);
test("multi-chamber designs group each chamber and its controls independently of ports",()=>{
  assert.deepEqual(grouped(["Vc1","Lc1","Ap1","Lp1","Qp1","Kp1","Vc2","Lc2","Ap2","Lp2","Qp2","Kp2","Lo1","Lo2","QL"]),[
    ["Chamber 1",["Vc1","Lc1","Lo1"]],["Chamber 2",["Vc2","Lc2","Lo2"]],
    ["Port 1",["Ap1","Lp1","Qp1","Kp1"]],["Port 2",["Ap2","Lp2","Qp2","Kp2"]],["Enclosure details",["QL"]]
  ]);
});
test("absent intermediate port retains topology-specific native numbering",()=>{
  assert.deepEqual(grouped(["Vc1","Lc1","Ap1","Lp1","Vc2","Lc2","Vc3","Lc3","Ap3","Lp3","Qp3","Kp3","QL"]),[
    ["Chamber 1",["Vc1","Lc1"]],["Chamber 2",["Vc2","Lc2"]],["Chamber 3",["Vc3","Lc3"]],
    ["Port 1",["Ap1","Lp1"]],["Port 3",["Ap3","Lp3","Qp3","Kp3"]],["Enclosure details",["QL"]]
  ]);
});
test("bass reflex and lined/sealed or passive-radiator boxes expose only their actual groups",()=>{
  assert.deepEqual(grouped(["Vrc","Lrc","Ap","Lpt","Qp","Kp","QL"]),[
    ["Rear chamber",["Vrc","Lrc"]],["Port",["Ap","Lpt","Qp","Kp"]],["Enclosure details",["QL"]]
  ]);
  assert.deepEqual(grouped(["Vrc","Lrc","rear_kind","Fr","Tal","QL"]),[
    ["Rear chamber",["Vrc","Lrc","rear_kind","Fr","Tal"]],["Enclosure details",["QL"]]
  ]);
  assert.deepEqual(grouped(["Vrc","Lrc","Sp1","Cmp","Mmp","Rmp","Added Mass"]),[
    ["Rear chamber",["Vrc","Lrc"]],["Passive radiator",["Sp1","Cmp","Mmp","Rmp","Added Mass"]]
  ]);
});
