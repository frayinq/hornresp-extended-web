import test from 'node:test';
import assert from 'node:assert/strict';
import {frequencyTicks,frequencyTickLayout,axisNumberLabel} from '../visuals.js';

test('frequency grid has all 1–9 logarithmic subdivisions and exact 10–2000 Hz endpoints',()=>{
  const ticks=frequencyTicks(10,2000);
  assert.deepEqual(ticks.map(t=>t.value),[10,20,30,40,50,60,70,80,90,100,200,300,400,500,600,700,800,900,1000,2000]);
  const t=n=>ticks.find(x=>x.value===n);
  assert.equal(t(10).bound,'min');assert.equal(t(10).position,0);
  assert.equal(t(2000).bound,'max');assert.equal(t(2000).position,1);
  assert.equal(t(100).tier,'decade');assert.equal(t(50).tier,'intermediate');assert.equal(t(30).tier,'minor');
  for(const tick of ticks)assert.ok(Math.abs(tick.position-Math.log(tick.value/10)/Math.log(200))<1e-12);
  assert.ok(t(20).position-t(10).position>t(30).position-t(20).position);
  assert.ok(Math.abs(t(100).position-t(10).position-(t(1000).position-t(100).position))<1e-12);
});
test('non-decade custom bounds stay exact, including a narrow frequency band',()=>{
  for(const [lo,hi] of [[23,753],[125,160],[10.25,3500.12],[1000,2000]]){
    const ticks=frequencyTicks(lo,hi);
    assert.equal(ticks[0].value,lo);assert.equal(ticks.at(-1).value,hi);
    assert.equal(ticks[0].position,0);assert.equal(ticks.at(-1).position,1);
    assert.ok(ticks.every(t=>lo<=t.value&&t.value<=hi));
    assert.ok(ticks.every((t,i)=>!i||t.position>ticks[i-1].position));
  }
});
test('tile labels stay apart while every grid line remains at its log coordinate',()=>{
  for(const width of [130,220,330,480,1000]){
    const ticks=frequencyTickLayout(10,2000,width);
    assert.equal(ticks.filter(t=>['decade','intermediate','minor','bound'].includes(t.tier)).length,20);
    assert.equal(ticks[0].label,'10');
    assert.equal(ticks.at(-1).label,'2.0kHz');
    const shown=ticks.filter(t=>t.label).sort((a,b)=>a.labelRange[0]-b.labelRange[0]);
    assert.ok(shown.every((t,i)=>!i||t.labelRange[0]>=shown[i-1].labelRange[1]+5));
    if(width>=220)assert.ok(shown.some(t=>t.value===100));
    if(width>=480)assert.ok(shown.some(t=>t.value===1000));
  }
});

test('narrow custom zoom adds ten- and five-Hz divisions instead of sparse decade lines',()=>{
 const wide=frequencyTickLayout(10,2000,330),zoom=frequencyTickLayout(125,160,330);
 assert.ok(wide.filter(t=>t.visible).length>8 && wide.filter(t=>t.visible).length<20);
 assert.ok(zoom.some(t=>t.value===130&&t.visible));
 assert.ok(zoom.some(t=>t.value===145&&t.visible));
 assert.ok(zoom.some(t=>t.tier==='fine'&&t.visible));
 assert.equal(zoom[0].value,125);assert.equal(zoom.at(-1).value,160);
 assert.ok(zoom.every(t=>t.value>=125&&t.value<=160));
});

test('zoomed axis labels use two significant figures without rounding coordinates',()=>{
  const min=1120.1432435,max=2345.6789123;
  const ticks=frequencyTickLayout(min,max,900);
  assert.equal(ticks[0].value,min);
  assert.equal(ticks.at(-1).value,max);
  assert.equal(ticks[0].label,'1.1kHz');
  assert.equal(ticks.at(-1).label,'2.3kHz');
  assert.equal(axisNumberLabel(0.012346),'0.012');
  assert.equal(axisNumberLabel(-12.3456),'-12');
  assert.equal(axisNumberLabel(1234.56),'1.2k');
  assert.equal(axisNumberLabel(600000),'600k');assert.equal(axisNumberLabel(-200000),'-200k');
  assert.equal(axisNumberLabel(0), '0');
});

import {calculatedFrequencyDomain} from '../graph-controls.js';
import {normalizeMainGraphBand,mainGraphFrequencyLimits} from '../web-axes.js';
test('solver frequency floor is 10 unless sub-10 is enabled, with half-Hz ticks below 10',()=>{
 assert.deepEqual(normalizeMainGraphBand({min:2.4,max:2000},false),{min:10,max:2000});
 assert.deepEqual(normalizeMainGraphBand({min:2.4,max:2000},true),{min:2.5,max:2000});
 assert.equal(mainGraphFrequencyLimits(false).min,10);assert.equal(mainGraphFrequencyLimits(true).min,1);
 assert.deepEqual(calculatedFrequencyDomain([2.4,3,5,10,2000],1,40000),{lo:2.5,hi:2000});
 assert.deepEqual(calculatedFrequencyDomain([10,100,2000],1,40000),{lo:10,hi:2000});
 const ticks=frequencyTickLayout(2.5,9.5,900);
 assert.ok(ticks.every(t=>Math.abs(t.value*2-Math.round(t.value*2))<1e-7));
});
