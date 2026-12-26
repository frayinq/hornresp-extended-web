import test from 'node:test';
import assert from 'node:assert/strict';
import {hornLayout} from '../horn-size-layout.js';
import {profileRadius} from '../visuals.js';
const parts=[{profile:'Con',a:350,b:500,l:25},{profile:'Exp',a:500,b:650,l:140},{profile:'Con',a:650,b:900,l:140},{profile:'Con',a:900,b:1200,l:25}];
const eps=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b]);
test('folded measured passage retains area, station offsets and every centerline cm without claiming driver fit',()=>{
 const input=[{id:'main',parts}], before=JSON.stringify(input);
 const result=hornLayout(input,{radius:profileRadius,driverDiameter:38,driverDepth:18,taps:[2,4]});
 const l=result.layouts[0];
 assert.ok(l.folds>0&&!l.mount);
 eps(l.route.slice(1).reduce((s,b,i)=>s+Math.hypot(b.x-l.route[i].x,b.y-l.route[i].y),0),330);
 assert.deepEqual(l.stations.map(s=>s.s),[0,25,165,305,330]);
 for(const p of l.polygons)for(const v of p.points){
   const t=(v.p.s-l.stations[p.index].s)/p.length;
   eps(v.half*2*result.width,Math.PI*profileRadius(parts[p.index],t)**2);
 }
 assert.equal(JSON.stringify(input),before);
});
test('very short wide passages stay straight rather than overlap; zero-length sections do not invent distance',()=>{
 const result=hornLayout([{id:'stub',parts:[{a:1200,b:1200,l:3,profile:'Con'},{a:1200,b:1400,l:0,profile:'Con'}]}],{radius:profileRadius});
 assert.equal(result.layouts[0].folds,0);
 assert.equal(result.layouts[0].polygons.length,1);
 assert.deepEqual(result.layouts[0].stations.map(p=>p.s),[0,3,3]);
});
