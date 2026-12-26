import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeFloat32BE} from '../web-rew.js';
import {decodeRewMagnitude,roomGainFromResponses,listRewMeasurements,importRewRoomGain,rewRoomRequest} from '../rew-room-gain.js';
const A='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const response=(values,extra={})=>({unit:'SPL',startFreq:20,ppo:1,magnitude:encodeFloat32BE(values),...extra});
test('REW big-endian magnitude is decoded and native A/B samples are subtracted in dB',()=>{
  const room=response([90,78,81]),anechoic=response([85,85,85]);
  assert.deepEqual(decodeRewMagnitude(room),[[20,90],[40,78],[80,81]]);
  assert.deepEqual(roomGainFromResponses(room,anechoic).gainDb,[5,-7,-4]);
  const linear=response([90,78,81],{startFreq:10,ppo:0,freqStep:5});
  assert.deepEqual(decodeRewMagnitude(linear),[[10,90],[15,78],[20,81]]);
  assert.throws(()=>roomGainFromResponses(room,{...anechoic,startFreq:100}),/no usable overlapping/);
  assert.throws(()=>roomGainFromResponses(room,response([85,NaN,85])),/undefined/);
  assert.throws(()=>roomGainFromResponses(room,{...anechoic,unit:'Ohms'}),/two SPL measurements/);
  assert.throws(()=>roomGainFromResponses({...room,smoothing:'1/6'},{...anechoic,smoothing:'1/48'}),/different smoothing/);
});
test('different grids are interpolated only inside their overlap',()=>{
  const room=response([90,90,90,90,90],{startFreq:10,ppo:2});
  const anechoic=response([80,90,100],{startFreq:20,ppo:1});
  const r=roomGainFromResponses(room,anechoic);
  assert.ok(r.freq[0]>=20&&r.freq.at(-1)<=40);
  assert.ok(Math.abs(r.gainDb[0]-10)<1e-8);
  assert.ok(Math.abs(r.gainDb[1]-5)<1e-8);
  assert.ok(Math.abs(r.gainDb[2])<1e-8);
});
const fake=()=>{
 const calls=[];
 async function request(path){
   calls.push(path);
   if(path==='/measurements')return {'1':{title:'A',uuid:A,startFreq:20,endFreq:300},'2':{title:'B',uuid:B,startFreq:20,endFreq:300},'3':{title:'invalid',uuid:'bad'}};
   if(path.startsWith('/measurements/'+A+'/'))return response([90,78,81]);
   if(path.startsWith('/measurements/'+B+'/'))return response([85,85,85]);
   throw new Error('Unexpected request '+path);
 }
 return {request,calls};
};
test('imports the selected A and B UUIDs, never makes a write request or misuses changing measurement indices',async()=>{
  const f=fake(),items=await listRewMeasurements(f);
  assert.deepEqual(items.map(x=>x.title),['A','B']);
  const p=await importRewRoomGain(items[0],items[1],f);
  assert.deepEqual(p.gainDb,[5,-7,-4]);
  assert.equal(p.name,'REW room gain · A / B');
  assert.ok(f.calls.includes('/measurements/'+A+'/frequency-response?unit=SPL&smoothing=None&ppo=96'));
  assert.ok(f.calls.includes('/measurements/'+B+'/frequency-response?unit=SPL&smoothing=None&ppo=96'));
  assert.ok(!f.calls.some(path=>path.includes('roomsim')));
  await assert.rejects(importRewRoomGain(items[0],items[0],f),/two different/);
});
test('HTTP access is GET-only to local REW',async()=>{
  let captured;
  const result=await rewRoomRequest('/measurements',{fetcher:async(url,options)=>{
    captured={url,options};return {ok:true,json:async()=>({})};
  }});
  assert.deepEqual(result,{});
  assert.equal(captured.url,'http://127.0.0.1:4735/measurements');
  assert.equal(captured.options.method,'GET');assert.equal(captured.options.credentials,'omit');assert.equal(captured.options.body,undefined);
});
