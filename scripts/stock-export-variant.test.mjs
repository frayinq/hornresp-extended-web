import test from 'node:test';
import assert from 'node:assert/strict';
import {stockExportVariant} from '../stock-export-variant.js';
const rows=n=>Array.from({length:n},()=>({a:100,b:100,l:20,profile:'Con'}));
test('stock export selects exact native alias only; open records and saved identity not changed',()=>{
 for(const [id,target,sections,taps,values] of [
  ['th','th1',{main:rows(4)},[2,3],{}],['th1','th',{main:rows(4)},[2,4],{}],
  ['od','od1',{main:rows(3)},undefined,{entry_station:3}],['od','od2',{main:rows(4)},undefined,{entry_station:4}],
  ['sh1','sh4',{main:rows(3),stub:rows(1)},undefined,{stub_station:4}],
  ['ch1','ch2',{front:rows(2),rear:rows(2)},undefined,{front_entry_station:2}],
  ['ch2','ch1',{front:rows(3),rear:rows(1)},undefined,{front_entry_station:2}]
 ]){
   const record={id,sections,taps,values};const before=structuredClone(record);const out=stockExportVariant(record);
   assert.equal(out.id,target);assert.deepEqual(record,before);assert.deepEqual({...out,id},record);
 }
});
test('extended/custom/legacy stock records retain existing native rejection and original ID',()=>{
 const cases=[
  {id:'th',taps:[3,6],sections:{main:rows(7)}},
  {id:'od',values:{entry_station:5},sections:{main:rows(6)}},
  {id:'sh1',values:{stub_station:5},sections:{main:rows(4),stub:rows(2)}},
  {id:'ph2',sections:{}},
  {id:'ch1',values:{front_entry_station:3},sections:{front:rows(3),rear:rows(2)}},
  {id:'th1',stockReadOnly:true,stockText:'original'}
 ];
 for(const r of cases)assert.equal(stockExportVariant(r),r);
});
