import test from 'node:test';
import assert from 'node:assert/strict';
import {driverProfileParts,driverProfilePaths} from '../schematic-driver-art.js';
test('orthographic driver artwork remains inside entered mounting envelope and baffle plane',()=>{
 const known=new Set(driverProfileParts.map(p=>p.part));
 for(const name of ['mounting-rim','surround','cone','basket','basket-spoke','magnet','front-plate','back-plate'])assert.ok(known.has(name),name);
 for(const part of driverProfileParts)for(const [op,...coords] of part.commands){
   for(let i=0;i<coords.length;i+=2){assert.ok(coords[i]>=0&&coords[i]<=1,[part.part,op,coords[i]]);assert.ok(Math.abs(coords[i+1])<=1);}
   if(part.part==='mounting-rim')for(let i=0;i<coords.length;i+=2)assert.equal(coords[i],0);
 }
});
test('the same vector art transforms to any scale and front/rear direction without moving the rim from its wall',()=>{
 for(const sign of [-1,1]){
   const paths=driverProfilePaths((u,v)=>[123+sign*u*20,45+v*15]);
   const rim=paths.filter(p=>p['data-driver-detail']==='mounting-rim');
   assert.equal(rim.length,1);
   assert.ok(rim.every(p=>/^M123\.000,[-\d.]+ L123\.000,[-\d.]+$/.test(p.d)));
   const back=paths.find(p=>p['data-driver-detail']==='back-plate');
   assert.ok(back.d.includes((123+sign*20).toFixed(3)));
   assert.ok(paths.every(p=>!/(NaN|Infinity|undefined)/.test(p.d)));
 }
});
test('full exterior flange and near-side basket are projected; no sliced coil or dustcap',()=>{
 const flange=driverProfileParts.filter(p=>p.part==='mounting-flange');
 assert.equal(flange.length,1);
 assert.deepEqual(flange[0].commands,[['M',0,-1],['L',.06,-1],['L',.06,1],['L',0,1],['Z']]);
 const rim=driverProfileParts.filter(p=>p.part==='mounting-rim');
 assert.deepEqual(rim[0].commands,[['M',0,-1],['L',0,1]]);
 assert.ok(driverProfileParts.some(p=>p.part==='basket-spoke'));
 assert.ok(!driverProfileParts.some(p=>['voice-coil','dustcap','motor-vent'].includes(p.part)));
});
test('refined side-profile preserves the same face, magnet and mounting depth across vertical and horizontal orientations',()=>{
 for(const axis of ["x","y"])for(const sign of [-1,1]){
  const project=(u,v)=>axis==="x"?[123+sign*u*20,45+v*15]:[123+v*15,45+sign*u*20];
  const paths=driverProfilePaths(project);
  const rims=paths.filter(p=>p["data-driver-detail"]==="mounting-rim");
  const fixed=axis==="x"?123:45;
  for(const r of rims){
   const coords=[...r.d.matchAll(/(-?\d+\.\d+),(-?\d+\.\d+)/g)].map(m=>m.slice(1).map(Number));
   assert.ok(coords.every(p=>p[axis==="x"?0:1]===fixed));
  }
  const back=paths.find(p=>p["data-driver-detail"]==="back-plate");
  assert.ok(back.d.includes((fixed+sign*20).toFixed(3)));
  assert.ok(paths.every(p=>!/(NaN|Infinity|undefined)/.test(p.d)));
 }
 const magnet=driverProfileParts.find(p=>p.part==="magnet");
 assert.deepEqual(magnet.commands,[["M",.74,-.40],["L",.93,-.40],["L",.93,.40],["L",.74,.40],["Z"]]);
});
