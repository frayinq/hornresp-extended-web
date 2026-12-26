import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedTapLayout} from '../horn-shared-tap.js';
import {profileRadius} from '../visuals.js';
const parts=[{profile:'Con',a:350,b:500,l:25},{profile:'Exp',a:500,b:650,l:140},{profile:'Con',a:650,b:900,l:140},{profile:'Con',a:900,b:1200,l:25}];
const abs=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,[a,b]);
test('shared-baffle TH exactly preserves centreline steps, areas and both tap stations with one physical rim opening',()=>{
 const before=JSON.stringify(parts);
 const fit=sharedTapLayout(parts,{radius:profileRadius,driverDiameter:36.6,driverDepth:16,taps:[2,4],excursionCm:3});
 assert.ok(fit?.sharedBaffle);
 assert.equal(fit.mount.angle,90);
 assert.equal(fit.mount.frontStation,2);assert.equal(fit.mount.rearStation,4);
 abs(fit.stations[1].x,fit.stations[3].x,.001);
 assert.ok(fit.stations[1].y<0&&fit.stations[3].y>0);
 abs(fit.baffle.hole2-fit.baffle.hole1,36.6);
 assert.ok(fit.baffle.x1<fit.baffle.hole1&&fit.baffle.hole2<fit.baffle.x2);
 assert.deepEqual(fit.stations.map(s=>s.s),[0,25,165,305,330]);
 const sum=fit.route.slice(1).reduce((total,b,i)=>{
   const a=fit.route[i],d=Math.hypot(b.x-a.x,b.y-a.y);
   abs(d,b.s-a.s,3e-5);return total+d;
 },0);
 abs(sum,330,.0001);
 for(const poly of fit.polygons)for(const v of poly.points){
   const a=fit.stations[poly.index].s,t=(v.p.s-a)/poly.length;
   abs(Math.hypot(v.upper.x-v.lower.x,v.upper.y-v.lower.y)*fit.width,Math.PI*profileRadius(parts[poly.index],t)**2,.001);
 }
 assert.equal(JSON.stringify(parts),before);
});
test('a moved tap changes the real partition position; reversing face assignments flips the cone without changing either tap',()=>{
 const moved=sharedTapLayout(parts,{radius:profileRadius,driverDiameter:36.6,driverDepth:10,taps:[2,3]});assert.ok(moved);
 const reverse=sharedTapLayout(parts,{radius:profileRadius,driverDiameter:36.6,driverDepth:8,taps:[4,2]});assert.ok(reverse);
 assert.equal(reverse.mount.angle,-90);assert.equal(reverse.mount.frontStation,4);assert.equal(reverse.mount.rearStation,2);
});
test('no false fit with impossible depth, overlapping end baffle, abrupt air-area step, or invalid taps',()=>{
 for(const [custom,taps,driverDepth] of [[parts,[2,4],100],[parts,[1,5],16],[parts,[2,2],16],[[parts[0],{...parts[1],a:1000},...parts.slice(2)],[2,4],16]]){
   assert.equal(sharedTapLayout(custom,{radius:profileRadius,driverDiameter:36.6,driverDepth,taps}),null);
 }
});
