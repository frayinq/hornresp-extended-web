import assert from 'node:assert/strict';
import {test} from 'node:test';
import {encodeFloat32BE,makeRewMeasurement,rewCurves,sendRewGraph} from '../web-rew.js';

const frequencies=Array.from({length:33},(_,i)=>20*2**(i/48));
const spl={id:'spl',unit:'dB',label:'SPL',values:frequencies.map((_,i)=>85+i/10)};
const phase={id:'acoustic-phase',unit:'°',values:frequencies.map((_,i)=>i<2?179+i:-180+i)};
const ze={id:'impedance',unit:'Ω',label:'Impedance',values:frequencies.map((_,i)=>7+i/10)};
const charts={power:[spl],phase:[phase],impedance:[ze]};
const make=id=>({id,frequencies,charts,traces:charts[id]||[]});
test('REW bridge uses big endian and attaches phase to the real SPL',()=>{
  assert.equal(encodeFloat32BE([.125,.25,.375,.5]),'PgAAAD6AAAA+wAAAPwAAAA==');
  const [input]=rewCurves(make('phase'));
  assert.equal(input.m,spl);
  const out=makeRewMeasurement(frequencies,input,'Test');
  assert.equal(out.ppo,48);
  assert.equal(out.startFreq,20);
  const buffer=Buffer.from(out.phase,'base64');
  assert.equal(buffer.readFloatBE(4),180);
  assert.equal(buffer.readFloatBE(8),182);
  assert.deepEqual(rewCurves(make('velocity')),[]);
  assert.deepEqual(rewCurves({...make('power'),traces:[{...spl,unit:'W'}]}),[]);
});
test('REW bridge waits for the exact imported measurement before showing the window',async()=>{
  const calls=[];
  let id;
  const fetcher=async(url,options)=>{
    calls.push({url,options});
    if(calls.length===1){const body=JSON.parse(options.body);id=body.identifier;assert.equal(body.isImpedance,true);return new Response('{}',{status:202});}
    if(calls.length===2)return Response.json('Import frequency response data '+id+' ID 1 completed, measurement UUID 1-lead');
    return Response.json({message:'Main window shown'});
  };
  assert.equal(await sendRewGraph(make('impedance'),{fetcher,sleep:async()=>{}}),1);
  assert.ok(calls.every(x=>x.url.startsWith('http://127.0.0.1:4735/')));
  assert.match(calls.at(-1).url,/show-main$/);
});
