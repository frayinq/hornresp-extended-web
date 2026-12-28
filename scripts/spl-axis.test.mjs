import test from 'node:test';
import assert from 'node:assert/strict';
import {splAxis} from '../visuals.js';
import {centeredAutomaticAxis,createAxisWheelController} from '../graph-controls.js';
const trace=(values,extra={})=>({id:'spl',unit:'dB',values,...extra});
test('SPL automatic scale averages the finite top tenth, rounds up by 5 dB and keeps 50 dB span',()=>{
 const v=[120,100,...Array(17).fill(70),-80];
 const axis=splAxis([trace(v)],0,v.length-1);
 assert.deepEqual(axis,{low:65,high:115,ticks:[65,70,75,80,85,90,95,100,105,110,115]}); // mean 110 + 5; one narrow peak clips
 assert.deepEqual(centeredAutomaticAxis('power','dB',axis),axis);
 assert.equal(splAxis([trace([101,102,103])],0,2).high,110);
 assert.equal(splAxis([trace([-14,-15,-16])],0,2).high,-5);
});
test('SPL scaling uses the displayed frequency band and skips nonfinite values',()=>{
 const v=[150,82,88,null,NaN,Infinity,99];
 assert.deepEqual(splAxis([trace(v)],1,5),{low:45,high:95,ticks:[45,50,55,60,65,70,75,80,85,90,95]});
 assert.equal(splAxis([trace([90,95,99]),trace([1000,1000,1000],{id:'watts',unit:'W'})],0,2).high,105);
});
test('Compare anchors on the loudest primary SPL trace; overlays do not distort it',()=>{
 const traces=[trace([90,94],{id:'a',sourceTraceId:'spl',comparisonIndex:0}),trace([100,102],{id:'b',sourceTraceId:'spl',comparisonIndex:1}),trace([500,500],{id:'outlet',sourceTraceId:'port',comparisonIndex:1})];
 assert.equal(splAxis(traces,0,1).high,110);
 assert.equal(splAxis(traces,0,1).low,60);
});
test('wheel zoom can still deliberately change and restore the default SPL window',()=>{
 const c=createAxisWheelController(),opts={kind:'y',panel:'power',unit:'dB'};
 const range={min:60,max:110},next=c.step('spl',range,1,opts);
 assert.deepEqual(next,{min:55,max:115});
 assert.deepEqual(c.step('spl',next,-1,opts),range);
});
test('Maximum SPL shares the primary envelope rule and ignores individual constraint spikes',()=>{
 const traces=[trace([130,135,140],{id:'maximum-spl'}),trace([190,190,190],{id:'maximum-spl-xmax'})];
 const axis=splAxis(traces,0,2,'maximum-spl');
 assert.deepEqual(axis,{low:95,high:145,ticks:[95,100,105,110,115,120,125,130,135,140,145]});
 assert.deepEqual(centeredAutomaticAxis('maximum-spl','dB',axis),axis);
 assert.equal(splAxis([trace([95,100],{sourceTraceId:'maximum-spl',comparisonIndex:0,id:'a'}),trace([110,115],{sourceTraceId:'maximum-spl',comparisonIndex:1,id:'b'})],0,1,'maximum-spl').high,120);
});
