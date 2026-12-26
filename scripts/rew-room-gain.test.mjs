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

import {prepareRewRoomPreview,adjustRewRoomProfile,smoothRewMagnitude,rewPreviewWarnings,readRewRoomMeasurements} from '../rew-room-gain.js';
test('preview level matching, cropped bounds, and phase are saved without mutating measurements',()=>{
 const room=response([90,80,85],{phase:encodeFloat32BE([5,15,25])}),reference=response([85,85,85],{phase:encodeFloat32BE([0,5,10])});
 const p=prepareRewRoomPreview({room,reference,name:'test'});
 const adjusted=adjustRewRoomProfile(p.profile,{lower:Math.sqrt(800),upper:80,offset:5});
 assert.ok(Math.abs(adjusted.gainDb[0]+5)<1e-5);
 assert.deepEqual(adjusted.gainDb.slice(1),[-10,-5]);
 assert.ok(Math.abs(adjusted.phaseDeg[0]-7.5)<1e-5);
 assert.deepEqual(p.profile.gainDb,[5,-5,0]);
 assert.throws(()=>adjustRewRoomProfile(p.profile,{lower:1,upper:80}),/valid lower/);
});
test('existing relative trace is directly imported without A/B or normalization',async()=>{
 const f=fake();const data=await readRewRoomMeasurements({id:A},null,f);
 const p=prepareRewRoomPreview({...data,room:response([4,-8,2])});
 assert.equal(p.b,null);assert.deepEqual(p.profile.gainDb,[4,-8,2]);
 assert.deepEqual(adjustRewRoomProfile(p.profile).gainDb,[4,-8,2]);
 assert.equal(f.calls.filter(s=>s.includes('/frequency-response')).length,1);
});
test('pre-division smoothing independently processes A and B and post smoothing affects saved magnitude only',()=>{
 const freq=Array.from({length:97},(_,i)=>20*2**(i/48));
 const room=response(freq.map((_,i)=>i===48?120:80),{ppo:48,phase:encodeFloat32BE(freq.map((_,i)=>i))});
 const reference=response(freq.map(()=>80),{ppo:48,phase:encodeFloat32BE(freq.map(()=>0))});
 const p=prepareRewRoomPreview({room,reference,name:'test'});
 const pre=prepareRewRoomPreview({room,reference,name:'test'},{smoothA:1/3});
 const post=prepareRewRoomPreview({room,reference,name:'test'},{smoothOutput:1/3});
 assert.equal(p.profile.gainDb[48],40);
 assert.ok(pre.profile.gainDb[48]<40&&pre.profile.gainDb[48]>0);
 assert.ok(post.profile.gainDb[48]<40&&post.profile.gainDb[48]>0);
 assert.deepEqual(post.profile.phaseDeg,p.profile.phaseDeg);
 assert.ok(rewPreviewWarnings(pre,pre.profile).some(w=>w.includes('Different input smoothing')));
 assert.ok(rewPreviewWarnings(p,p.profile).some(w=>w.includes('Large relative')));
 assert.ok(smoothRewMagnitude(freq.map(f=>[f,80]),1/3).every(r=>Math.abs(r[1]-80)<1e-8));
});

import {recommendRewMatch} from '../rew-room-gain.js';
test('suggested relative match favors a stable upper passband, avoids rolloff, and uses a band median',()=>{
 const f=Array.from({length:289},(_,i)=>10*2**(i/48));
 const b=f.map(hz=>hz>220?90-30*Math.log2(hz/220):90);
 const a=f.map((hz,i)=>b[i]+(hz<85?18-8*Math.log2(hz/20)+4*Math.sin(i/3):5)+(i===192?-18:0));
 const p=prepareRewRoomPreview({room:response(a,{startFreq:10,ppo:48}),reference:response(b,{startFreq:10,ppo:48}),name:'fixture'});
 const match=recommendRewMatch(p);
 assert.ok(match&&match.center>85&&match.upper<300);
 assert.ok(Math.abs(match.offset-5)<.1);
 assert.ok(match.upper>match.lower);
 const adjusted=adjustRewRoomProfile(p.profile,{offset:match.offset});
 assert.ok(adjusted.gainDb[0]>8);
 assert.equal(recommendRewMatch(prepareRewRoomPreview({room:response([90,80,90]),reference:response([85,85,85]),name:'sparse'})),null);
});

import {smartSmoothMagnitude} from '../rew-room-gain.js';
test('smart smoothing reduces small ripple but retains deep nulls, peaks, and broad slopes',()=>{
 const f=Array.from({length:385},(_,i)=>10*2**(i/96));
 const broad=f.map(hz=>5-2*Math.log2(hz/10)-16*Math.exp(-.5*(Math.log2(hz/40)/.06)**2)+12*Math.exp(-.5*(Math.log2(hz/80)/.08)**2));
 const measured=f.map((hz,i)=>[hz,broad[i]+1.5*Math.sin(i*2.3)]);
 const smooth=smartSmoothMagnitude(measured);
 const rms=(a)=>Math.sqrt(a.reduce((sum,v,i)=>sum+((i<120||i>350)?(v[1]-broad[i])**2:0),0)/155);
 assert.ok(rms(smooth)<rms(measured)*.55);
 const protectedCurve=smartSmoothMagnitude(measured,{ripple:100,preserve:100});
 for(const i of [192,288])assert.ok(Math.abs(protectedCurve[i][1]-broad[i])<2);
 assert.ok(smooth.every((r,i)=>r[0]===measured[i][0]));
 const protectedNarrow=smartSmoothMagnitude(measured,{ripple:0,preserve:100});
 for(const i of [192,288])assert.ok(Math.abs(protectedCurve[i][1]-protectedNarrow[i][1])<1e-5);
 assert.ok(rms(protectedCurve)<rms(measured)*.15);
 const inverted=smartSmoothMagnitude(measured.map(([f,g])=>[f,-g]),{ripple:100,preserve:100});
 assert.ok(inverted.every((r,i)=>Math.abs(r[1]+protectedCurve[i][1])<1e-8));
 const line=f.map(hz=>[hz,5-2*Math.log2(hz/10)]);
 assert.ok(smartSmoothMagnitude(line).every((r,i)=>Math.abs(r[1]-line[i][1])<1e-6));
 const p=prepareRewRoomPreview({room:response(measured.map(x=>x[1]),{startFreq:10,ppo:96}),reference:null,name:'Smart'},{smoothOutput:'smart'});
 assert.ok(p.profile.gainDb.some((v,i)=>v!==p.unsmoothedProfile.gainDb[i]));
});

test('Smart tuning changes ripple scale and edge preservation independently',()=>{
 const f=Array.from({length:289},(_,i)=>10*2**(i/96));
 const points=f.map((hz,i)=>[hz,1.5*Math.sin(i*.64)+12*Math.exp(-.5*(Math.log2(hz/40)/.08)**2)]);
 const narrow=smartSmoothMagnitude(points,{ripple:0,preserve:50}),wide=smartSmoothMagnitude(points,{ripple:100,preserve:50});
 assert.ok(narrow.some((r,i)=>Math.abs(r[1]-wide[i][1])>.15));
 const less=smartSmoothMagnitude(points,{ripple:50,preserve:0}),more=smartSmoothMagnitude(points,{ripple:50,preserve:100});
 assert.ok(Math.abs(more[192][1]-points[192][1])<Math.abs(less[192][1]-points[192][1]));
 const p=prepareRewRoomPreview({room:response(points.map(x=>x[1]),{startFreq:10,ppo:96}),reference:null,name:'tuned'},{smoothOutput:'smart',smartOutput:{ripple:100,preserve:75}});
 assert.ok(Math.abs(p.profile.gainDb[10]-smartSmoothMagnitude(points,{ripple:100,preserve:75})[10][1])<1e-4);
});

import {matchRewRange} from '../rew-room-gain.js';
test('range match averages A and B over equal log-frequency weighting, including fractional boundaries',()=>{
 const preview={a:[[20,90],[40,100],[80,110]],b:[[20,80],[30,80],[80,80]]};
 const m=matchRewRange(preview,20,80);
 assert.ok(Math.abs(m.a-100)<1e-10);assert.ok(Math.abs(m.b-80)<1e-10);assert.ok(Math.abs(m.offset-20)<1e-10);
 const narrower=matchRewRange(preview,Math.sqrt(20*40),Math.sqrt(40*80));
 assert.ok(Math.abs(narrower.offset-20)<1e-10);
 assert.throws(()=>matchRewRange(preview,10,80),/within both/);
 assert.throws(()=>matchRewRange(preview,80,20),/valid/);
});

import {rewNumericWheelStep} from '../rew-room-gain.js';
test('REW wheel uses half-dB steps, practical whole-Hz steps, and finer Shift increments',()=>{
 assert.equal(rewNumericWheelStep('dB',-8),.5);assert.equal(rewNumericWheelStep('dB',-8,true),.05);
 assert.equal(rewNumericWheelStep('Hz',25),1);assert.equal(rewNumericWheelStep('Hz',25,true),1);
 for(const [hz,step] of [[199,1],[200,2],[499,2],[500,5],[999,5],[1000,10],[1999,10],[2000,20],[4999,20],[5000,50],[9999,50],[10000,100]])assert.equal(rewNumericWheelStep('Hz',hz),step);assert.equal(rewNumericWheelStep('Hz',10000,true),10);
 assert.equal(rewNumericWheelStep('smart',50),5);assert.equal(rewNumericWheelStep('smart',50,true),1);
});

import {recommendRewAutoMatch} from '../rew-room-gain.js';
test('auto match falls back to a stable point for sparse data and refuses unstable data',()=>{
 const stable=prepareRewRoomPreview({room:response([90,90,90]),reference:response([85,85,85]),name:'stable'});
 const match=recommendRewAutoMatch(stable);assert.equal(match.method,'point');assert.equal(match.center,40);assert.equal(match.offset,5);
 const unstable=prepareRewRoomPreview({room:response([90,65,90]),reference:response([85,85,85]),name:'null'});
 assert.equal(recommendRewAutoMatch(unstable),null);
});

import {estimateSmartSettings,createRewEditSession,validateRewEditSession} from '../rew-room-gain.js';
test('automatic Smart defaults react to actual ripple and retain adjustable bounds',()=>{
 const f=Array.from({length:481},(_,i)=>10*2**(i/48));
 const smooth=f.map(hz=>[hz,50-3*Math.log2(hz/10)]);
 const rippled=smooth.map(([hz,v],i)=>[hz,v+1.8*Math.sin(i*1.8)]);
 const a=estimateSmartSettings(smooth),b=estimateSmartSettings(rippled);
 assert.ok(b.ripple>a.ripple);assert.ok(b.ripple<=90);assert.ok(b.preserve>=25);
});
test('auto match prioritizes the widest stable high-frequency overlap',()=>{
 const f=Array.from({length:481},(_,i)=>10*2**(i/48));
 const ref=f.map(()=>80),room=f.map((hz,i)=>80+(hz<100?18:hz<200?12+5*Math.sin(i):3+.2*Math.sin(i)));
 const p=prepareRewRoomPreview({room:response(room,{startFreq:10,ppo:48}),reference:response(ref,{startFreq:10,ppo:48}),name:'wide'});
 const m=recommendRewMatch(p);
 assert.ok(m.lower>=200&&m.upper/m.lower>4);
 assert.ok(Math.abs(m.offset-3)<.25);
});
test('REW edit session retains encoded source phase and exact processing state',()=>{
 const raw={room:response([90,80,88],{phase:encodeFloat32BE([5,6,7])}),reference:response([85,85,85]),name:'paired',currentA:{title:'In-room'},currentB:{title:'Reference'}};
 const session=createRewEditSession(raw,{lower:20,upper:80,offset:2.5,matchMode:'range',matchLow:30,matchHigh:50,smoothing:['0','0','smart'],smart:[{}, {},{ripple:73,preserve:61}]},'provenance');
 assert.deepEqual(validateRewEditSession(JSON.parse(JSON.stringify(session))),session);
 assert.equal(session.raw.room.magnitude,raw.room.magnitude);assert.equal(session.raw.room.phase,raw.room.phase);assert.equal(session.raw.reference.magnitude,raw.reference.magnitude);
 const p=prepareRewRoomPreview(session.raw,{smoothOutput:'smart',smartOutput:session.settings.smart[2]});
 assert.deepEqual(adjustRewRoomProfile(p.profile,session.settings).freq,[20,40,80]);
 assert.equal(session.settings.offset,2.5);
});

import {clampRewFrequency} from '../rew-room-gain.js';
test('committed frequency values clamp inward to the measured range without crossing paired bounds',()=>{
 assert.equal(clampRewFrequency(50000,10.3,24000.7),24000);
 assert.equal(clampRewFrequency(0,10.3,24000.7),11);
 assert.equal(clampRewFrequency(500,10,1000,{role:'lower',peer:200}),199);
 assert.equal(clampRewFrequency(10,10,1000,{role:'upper',peer:200}),201);
 assert.equal(clampRewFrequency(100,10.2,10.4),null);
});

import {rewNumericArrowStep} from '../rew-room-gain.js';
test('spinner and shift fine steps preserve wheel precision',()=>{
 assert.equal(rewNumericArrowStep('dB',3),2.5);assert.equal(rewNumericArrowStep('dB',3,true),.05);
 assert.equal(rewNumericArrowStep('Hz',500),25);assert.equal(rewNumericArrowStep('Hz',500,true),1);
});
test('names suggesting reversed reference create an advisory without blocking division',()=>{
 const p=prepareRewRoomPreview({room:response([80,81,82]),reference:response([90,91,92]),name:'Reversed',currentA:{title:'Sealed - Anechoic reference'},currentB:{title:'Sealed - Listening position'}});
 assert.ok(p.warnings.some(w=>w.includes('reversed')));assert.ok(p.profile.gainDb.every(v=>Math.abs(v+10)<1e-6));
});

test('auto match does not include weak common rolloff merely because the curves agree',()=>{
 const f=Array.from({length:1060},(_,i)=>10*2**(i/96));
 const ref=f.map(hz=>80-Math.max(0,25*Math.log2(hz/1200)));
 const room=f.map((hz,i)=>ref[i]+(hz<200?12:3)+.2*Math.sin(i));
 for(const [a,b] of [[room,ref],[ref,room]]){
   const m=recommendRewMatch(prepareRewRoomPreview({room:response(a,{startFreq:10,ppo:96}),reference:response(b,{startFreq:10,ppo:96}),name:'rolloff'}));
   assert.ok(m&&m.lower>=200&&m.upper<1900,JSON.stringify(m));
 }
});
test('coarse-to-fine matching expands a viable band to finer validated endpoints',()=>{
 const f=Array.from({length:1060},(_,i)=>10*2**(i/96));
 const ref=f.map(hz=>80-Math.max(0,25*Math.log2(hz/1200)));
 const room=f.map((hz,i)=>ref[i]+(hz<200?12:3)+.2*Math.sin(i));
 const p=prepareRewRoomPreview({room:response(room,{startFreq:10,ppo:96}),reference:response(ref,{startFreq:10,ppo:96}),name:'refinement'});
 const m=recommendRewMatch(p);
 assert.ok(m.lower>=200&&m.upper>1700&&m.upper<1900);
 assert.ok(Math.abs(m.offset-3)<.1);
});

import {initializeSmartSettings} from '../rew-room-gain.js';
test('Smart initializes once and never overwrites manual settings unless explicitly reset',()=>{
 const points=Array.from({length:385},(_,i)=>[10*2**(i/96),4*Math.sin(i)]);
 const first=initializeSmartSettings({initialized:false},points);
 assert.ok(first.initialized);
 const manual={initialized:true,values:{ripple:73,preserve:91}};
 assert.equal(initializeSmartSettings(manual,points),manual);
 const reset=initializeSmartSettings(manual,points,{reset:true});
 assert.deepEqual(reset,first);
 const session=createRewEditSession({room:response([1,2,3]),name:'saved'},{smoothing:['0','0','0'],smart:[{ripple:73,preserve:91}],smartInitialized:[true,false,false]});
 const saved=validateRewEditSession(session);
 assert.deepEqual(saved.settings.smartInitialized,[true,false,false]);
 assert.deepEqual(saved.settings.smart[0],manual.values);
});
test('automatic range represents the reliable upper passband rather than a flat low sub-band',()=>{
 const f=Array.from({length:1060},(_,i)=>10*2**(i/96));
 const ref=f.map(hz=>80-Math.max(0,25*Math.log2(hz/1800)));
 const room=f.map((hz,i)=>ref[i]+(hz<200?15:hz<430?0:4.5)+.1*Math.sin(i));
 const p=prepareRewRoomPreview({room:response(room,{startFreq:10,ppo:96}),reference:response(ref,{startFreq:10,ppo:96}),name:'overall passband'});
 const m=recommendRewMatch(p);
 assert.ok(m&&m.lower>=200&&m.upper>430);
 assert.ok(m.offset>2&&m.offset<4.6);
 const actual=matchRewRange(p,Math.ceil(m.lower),Math.floor(m.upper));
 assert.ok(Math.abs(actual.offset-m.offset)<.15);
});

import {defaultRewLowerFrequency} from '../rew-room-gain.js';
test('one-Hz room import floor and ten-Hz default are distinct, with no invented DC',()=>{
 const a={unit:'SPL',startFreq:0,ppo:0,freqStep:1,magnitude:encodeFloat32BE([80,81,82,83,84,85,86,87,88,89,90,91,92,93])};
 const b={...a,magnitude:encodeFloat32BE(Array(14).fill(75))};
 const profile=roomGainFromResponses(a,b);
 assert.equal(profile.freq[0],1);assert.equal(defaultRewLowerFrequency(profile),10);
 assert.equal(adjustRewRoomProfile(profile,{lower:1,upper:12}).freq[0],1);
 const direct=prepareRewRoomPreview({room:a,reference:null,name:'direct'}).profile;
 assert.equal(direct.freq[0],1);
 assert.throws(()=>adjustRewRoomProfile(profile,{lower:0,upper:12}));
 assert.equal(clampRewFrequency(1,4.02,100,{role:'lower'}),5);
});

import {defaultRewFrequencyBounds,rewFrequencyEndpointLabel} from '../rew-room-gain.js';
test('default transfer range is 10 to 2000 where measured, endpoints display whole Hz without altering data',()=>{
 assert.deepEqual(defaultRewFrequencyBounds({freq:[3.662,19878.84]}),{lower:10,upper:2000});
 assert.deepEqual(defaultRewFrequencyBounds({freq:[27.2,83.9]}),{lower:27,upper:84});
 assert.equal(rewFrequencyEndpointLabel(3.662),'4');
 assert.equal(rewFrequencyEndpointLabel(19878.84),'19.879k');
 assert.equal(rewFrequencyEndpointLabel(2000),'2k');
});

import {resolveRewFrequencyBounds} from '../rew-room-gain.js';
test('rounded displayed edge selects the exact measured sample, eliminating fractional gaps',()=>{
 const p={freq:[3.662,10,100,19878.84],gainDb:[1,2,3,4]};
 const bounds=resolveRewFrequencyBounds(p,4,19879);
 assert.deepEqual(bounds,{lower:3.662,upper:19878.84});
 assert.deepEqual(adjustRewRoomProfile(p,bounds).freq,p.freq);
 assert.deepEqual(resolveRewFrequencyBounds(p,10,2000),{lower:10,upper:2000});
 assert.equal(clampRewFrequency(1,3.662,19878.84,{role:'lower',roundedEdges:true}),4);
 assert.equal(clampRewFrequency(50000,3.662,19878.84,{role:'upper',roundedEdges:true}),19879);
});

import {normalizeRewImportPreferences,rememberRewBound} from '../rew-room-gain.js';
test('REW import preferences recall selected limits and modes without extrapolating',()=>{
 const p={freq:[3.662,19878.84]};
 assert.deepEqual(normalizeRewImportPreferences(null),{lower:10,upper:2000,transferSmoothing:'0',matchMethod:'point'});
 const prefs=normalizeRewImportPreferences({lower:rememberRewBound(p,'lower',4),upper:1500,transferSmoothing:'smart',matchMethod:'range'});
 assert.deepEqual(prefs,{lower:'edge',upper:1500,transferSmoothing:'smart',matchMethod:'range'});
 assert.deepEqual(defaultRewFrequencyBounds({freq:[1.21,900]},prefs),{lower:1,upper:900});
 assert.deepEqual(defaultRewFrequencyBounds({freq:[5.82,21000]},prefs),{lower:6,upper:1500});
 assert.equal(prefs.upper,1500);
 assert.equal(rememberRewBound(p,'upper',19879),'edge');
});

test('graph context data includes only visible source samples on their original grids',async()=>{
  const {rewGraphContextData}=await import('../rew-room-gain.js');
  const {graphCsv}=await import('../web-context-menu.js');
  const result=rewGraphContextData([
    {cls:'hr-rew-a',points:[[3.662,80],[5,82],[10,85],[30,87]]},
    {cls:'hr-rew-b',points:[[5.493,76],[10,80],[20,81],[30,82]]}
  ],5,20);
  assert.deepEqual(result.frequencies,[5,5.493,10,20]);
  assert.deepEqual(result.traces[0].values,[82,null,85,null]);
  assert.deepEqual(result.traces[1].values,[null,76,80,81]);
  assert.match(graphCsv(result),/5\.493,,76/);
  assert.equal(rewGraphContextData([],5,20,true).visibleRange[0],-1);
});

test('processing notes describe applied matching and smoothing concisely',async()=>{
  const {formatRewProcessingNotes}=await import('../rew-room-gain.js');
  const raw={reference:{},currentA:{title:'Listening position'},currentB:{title:'Anechoic reference'}};
  assert.equal(formatRewProcessingNotes(raw,{offset:2.3,matchChoice:'Auto: Reference mean matched across 300–1000 Hz (A 85.00 dB, B 82.70 dB)',smoothing:['0',String(1/24),'smart'],smart:[{},{},{ripple:68,preserve:85}]}),'A: Listening position\nB: Anechoic reference\nLevel match: Auto · Range 300–1000 Hz · B +2.3 dB\nSmoothing: B 1/24 octave · Transfer Smart (Ripple 68, Preserve 85)');
  assert.match(formatRewProcessingNotes(raw,{offset:-.5}),/Manual offset · B -0.5 dB/);
  assert.match(formatRewProcessingNotes(raw),/Level match: None\nSmoothing: None/);
  assert.equal(formatRewProcessingNotes({currentA:{title:'Calculated in REW'}},{smoothing:['smart','smart','0']}),'Transfer: Calculated in REW\nSmoothing: None');
});

import {planRewMatching} from '../rew-room-gain.js';
test('Auto range selects reliable interval only; Auto match computes the same selected interval and exact level',()=>{
 const f=Array.from({length:520},(_,i)=>20*2**(i/48)),ref=f.map(()=>85),room=f.map(hz=>hz<100?92:90);
 const preview=prepareRewRoomPreview({room:response(room,{startFreq:20,ppo:48}),reference:response(ref,{startFreq:20,ppo:48}),name:'valid'});
 const original={method:'point',frequency:60};
 const range=planRewMatching(preview,'range',{selection:original});
 assert.equal(range.range.method,'range');assert.ok(range.range.upper>range.range.lower);assert.equal(range.level,null);
 const both=planRewMatching(preview,'match',{selection:original});
 const level=planRewMatching(preview,'level',{selection:range.range});
 assert.deepEqual(both.range,range.range);assert.deepEqual(both.level,level.level);
 assert.equal(both.level.offset,Math.round(matchRewRange(preview,range.range.lower,range.range.upper).offset*100)/100);
 assert.deepEqual(original,{method:'point',frequency:60});
});
test('Auto level uses explicit frequency/range, otherwise full measured overlap (not the saved output limits)',()=>{
 const preview=prepareRewRoomPreview({room:response([90,94,90]),reference:response([85,85,85]),name:'valid'});
 const full=planRewMatching(preview,'level');assert.equal(full.range,null);assert.equal(full.level.full,true);
 assert.equal(full.level.offset,7);assert.match(full.level.label,/Full overlap 20–80 Hz/);
 const point=planRewMatching(preview,'level',{selection:{method:'point',frequency:40}});assert.equal(point.level.offset,9);assert.equal(point.level.full,false);
 const selected=planRewMatching(preview,'level',{selection:{method:'range',lower:20,upper:40}});assert.equal(selected.level.offset,7);assert.equal(selected.level.full,false);
 assert.throws(()=>planRewMatching(preview,'level',{selection:{method:'point',frequency:1000}}),/within the measured overlap/);
 assert.throws(()=>planRewMatching(preview,'level',{selection:{method:'range',lower:80,upper:40}}),/valid matching range/);
 const single=prepareRewRoomPreview({room:response([90,94,90]),name:'single'});
 for(const action of ['range','match','level'])assert.throws(()=>planRewMatching(single,action),/two measurements/);
});
test('sparse recommendation offers manual point and fails atomically with no changes to selection or offset',()=>{
 const preview=prepareRewRoomPreview({room:response([90,90,90]),reference:response([85,85,85]),name:'sparse'});
 const state={selection:{method:'point',frequency:40},offset:2.5},snapshot=structuredClone(state);
 for(const action of ['range','match']){
   assert.throws(()=>planRewMatching(preview,action,state),/No reliable.*40 Hz/);
   assert.deepEqual(state,snapshot);
 }
 assert.equal(planRewMatching(preview,'level',state).level.offset,5);
 const bad=prepareRewRoomPreview({room:response([90,50,90]),reference:response([85,85,85]),name:'unstable'});
 assert.throws(()=>planRewMatching(bad,'match',state),/No reliable matching range/);
 assert.deepEqual(state,snapshot);
});
test('explicit matching provenance survives saving while absent legacy fields are not rewritten',()=>{
 const raw={room:response([90,90,90]),reference:response([85,85,85]),name:'raw'};
 const settings={matchMode:'range',matchLow:20,matchHigh:80,matchSelectionExplicit:{point:false,range:true}};
 const session=createRewEditSession(raw,settings);
 assert.deepEqual(validateRewEditSession(session).settings.matchSelectionExplicit,{point:false,range:true});
 assert.equal(createRewEditSession(raw,{}).settings.matchSelectionExplicit,undefined);
});
import {parseLocalRoomTrace,prepareLocalRoomData,readLocalRoomFiles,looksLikeAbsoluteSpl} from '../rew-room-gain.js';
test('local irregular TXT/FRD, CSV and decimal-comma text retains exact frequencies, dB and optional phase',()=>{
 const f=parseLocalRoomTrace('* Freq (Hz) Gain (dB) Phase (degrees)\n3.662 -2 12\n20 1 15\n87.3 4 -20','curve.frd');
 assert.equal(f.kind,'relative');assert.deepEqual(decodeRewMagnitude(f.trace),[[3.662,-2],[20,1],[87.3,4]]);
 const csv=parseLocalRoomTrace('"Frequency (Hz)","SPL (dB)","Phase (deg)"\n20,90,10\n40,92,20','room.csv');
 assert.equal(csv.kind,'spl');assert.deepEqual(decodeRewMagnitude(csv.trace),[[20,90],[40,92]]);
 const decimal=parseLocalRoomTrace('20,5 1,5\n40,3 2,5','old.txt');assert.deepEqual(decodeRewMagnitude(decimal.trace),[[20.5,1.5],[40.3,2.5]]);
 const radians=prepareLocalRoomData({name:'rad.dat',text:'Frequency Hz Gain dB Phase radians\n20 0 0\n30 2 1.57079632679'});
 const preview=prepareRewRoomPreview(radians);assert.equal(preview.profile.phaseDeg[1],90);
});
test('two local files use the shared usable grid, preserve phase only when both contain it, and are re-editable',()=>{
 const a={name:'Listening position.txt',text:'Frequency Hz SPL dB Phase deg\n10 90 20\n20 92 30\n35 94 40\n80 95 60'};
 const b={name:'Anechoic.frd',text:'Frequency Hz SPL dB Phase deg\n20 85 10\n35 86 15\n90 87 20'};
 const raw=prepareLocalRoomData(a,b),preview=prepareRewRoomPreview(raw);
 assert.deepEqual(preview.profile.freq,[20,35,80]);
 assert.deepEqual(preview.profile.gainDb.slice(0,2),[7,8]);
 assert.deepEqual(preview.profile.phaseDeg.slice(0,2),[20,25]);
 const saved=createRewEditSession(raw,{lower:20,upper:80,offset:0});
 assert.equal(saved.raw.source,'local');assert.equal(saved.raw.currentA.title,a.name);assert.deepEqual(saved.raw.room.frequencies,[10,20,35,80]);
 assert.deepEqual(validateRewEditSession(JSON.parse(JSON.stringify(saved))),saved);
 assert.deepEqual(prepareRewRoomPreview(saved.raw).profile,preview.profile);
 assert.equal(prepareRewRoomPreview(prepareLocalRoomData(a,{...b,text:'20 85\n35 86\n90 87'})).profile.phaseDeg,undefined);
 assert.throws(()=>prepareRewRoomPreview(prepareLocalRoomData(a,{...b,text:'120 85\n140 86'})),/no usable overlapping/);
});
test('single local absolute SPL warning does not prevent a usable transfer preview and relative gain is not flagged',()=>{
 const suspicious=prepareLocalRoomData({name:'possibly SPL.txt',text:'20 82\n40 85\n80 88'});
 assert.equal(looksLikeAbsoluteSpl(suspicious.room),true);
 const p=prepareRewRoomPreview(suspicious);assert.ok(p.warnings.some(w=>w.includes('absolute SPL')));
 assert.deepEqual(p.profile.gainDb,[82,85,88]);
 const relative=prepareLocalRoomData({name:'relative.frd',text:'20 2\n40 -1\n80 3'});
 assert.equal(looksLikeAbsoluteSpl(relative.room),false);
 assert.equal(prepareRewRoomPreview(relative).warnings.length,0);
});
test('local files reject malformed rows, non-finite values, units, and mismatched measurement types with clear messages',()=>{
 for(const malformed of ['20 1\n40 wrong','20 1\n20 2','20 1\n40 2 1e999','20 1\n40 2 extra','20 1 0 1\n40 2 0'])assert.throws(()=>parseLocalRoomTrace(malformed,'bad.frd'),/bad.frd · line/);
 assert.throws(()=>parseLocalRoomTrace('Frequency Hz Impedance Ohms\n20 8\n40 12','wrong.frd'),/not impedance/);
 assert.throws(()=>prepareLocalRoomData({name:'A.txt',text:'Freq Hz SPL dB\n20 90\n40 91'},{name:'B.txt',text:'Freq Hz Gain dB\n20 0\n40 1'}),/different measurement quantities/);
 assert.throws(()=>parseLocalRoomTrace('0 1\n0.5 1\n100 2'),/at least two usable/);
});
test('local file reader needs no connection and retains filenames',async()=>{
 const file=new File(['20 1 8\n40 2 16'],'room.frd',{type:'text/plain'});
 const raw=await readLocalRoomFiles(file);assert.equal(raw.currentA.title,'room.frd');assert.equal(raw.source,'local');
 assert.deepEqual(prepareRewRoomPreview(raw).profile.phaseDeg,[8,16]);
 await assert.rejects(()=>readLocalRoomFiles(new File(['20 1\n40 2'],'bad.pdf')),/choose a TXT/);
});

test('consolidated level action matches the explicit selection or uses overlap without another manual button',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../rew-room-gain.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/matchButton|Level at frequency|Level within range|Apply selected match/);
 for(const caption of ['Auto-set range','Auto-set level','Auto-set range & level'])assert.ok(source.includes("node('button','"+caption+"'"));
 assert.match(source,/matchSelectionExplicit\[matchMode\.value\]\?selectedMatch\(\):null/);
 assert.match(source,/matchBounds\.append\(matchLow\.row,matchHigh\.row\)/);
 assert.match(source,/rangeFields\.append\(low\.row,high\.row\)/);
 const preview=prepareRewRoomPreview({room:response([90,94,90]),reference:response([85,85,85]),name:'test'});
 assert.equal(planRewMatching(preview,'level',{selection:{method:'point',frequency:40}}).level.offset,9);
 const full=planRewMatching(preview,'level');assert.equal(full.level.full,true);assert.equal(full.level.offset,7);
});

import {listLocalRoomFiles,MDAT_LOCAL_GUIDANCE,rewPreviewDisplayBounds} from '../rew-room-gain.js';
test('folder enumeration only examines filenames, accepts supported response extensions, and retains duplicate relative paths',()=>{
 let reads=0;
 const f=(name,path)=>({name,webkitRelativePath:path,arrayBuffer(){reads++;throw Error('must not read');}});
 const files=[f('same.txt','session/B/same.txt'),f('same.txt','session/A/same.txt'),f('b.FRD','session/b.FRD'),f('c.CSV','session/c.CSV'),f('d.DAT','session/d.DAT'),f('all.MDAT','session/all.MDAT'),f('notes.pdf','session/notes.pdf')];
 const result=listLocalRoomFiles(files);
 assert.deepEqual(new Set(result.entries.map(e=>e.path)),new Set(['session/A/same.txt','session/B/same.txt','session/b.FRD','session/c.CSV','session/d.DAT']));
 assert.equal(result.mdat,1);assert.equal(result.ignored,1);assert.equal(reads,0);
 assert.notEqual(result.entries.find(e=>e.path==='session/A/same.txt').file,result.entries.find(e=>e.path==='session/B/same.txt').file);
});
test('selected folder files preserve visible relative paths, and an MDAT does not enter the text parser',async()=>{
 const a=new File(['20 90\n40 92'],'same.txt'),b=new File(['20 85\n40 87'],'same.txt');
 Object.defineProperty(a,'webkitRelativePath',{value:'measurements/A/same.txt'});
 Object.defineProperty(b,'webkitRelativePath',{value:'measurements/B/same.txt'});
 const raw=await readLocalRoomFiles(a,b);
 assert.equal(raw.currentA.title,'measurements/A/same.txt');assert.equal(raw.currentB.title,'measurements/B/same.txt');
 let read=false;await assert.rejects(()=>readLocalRoomFiles({name:'session.mdat',size:10,arrayBuffer(){read=true;}}),/Open the MDAT in REW/);
 assert.equal(read,false);assert.match(MDAT_LOCAL_GUIDANCE,/Import from REW/);
});
test('normal transfer preview always spans full measured band independently of saved output bounds; manual shared zoom is honored',()=>{
 const raw=prepareLocalRoomData({name:'room.frd',text:'10 1\n20 2\n40 3\n80 4\n120 5'});
 const preview=prepareRewRoomPreview(raw,{smoothOutput:'smart'}),p=preview.profile;
 const before=JSON.stringify(preview);
 const cropped=adjustRewRoomProfile(p,{lower:20,upper:80,offset:0});
 assert.deepEqual(cropped.freq,[20,40,80]);assert.deepEqual(rewPreviewDisplayBounds(p),{min:10,max:120});
 const full=rewPreviewDisplayBounds(p),displayed=adjustRewRoomProfile(p,{lower:full.min,upper:full.max,offset:0});
 assert.deepEqual(displayed.freq,[10,20,40,80,120]);
 assert.deepEqual(adjustRewRoomProfile(preview.unsmoothedProfile,{lower:full.min,upper:full.max,offset:0}).freq,displayed.freq);
 assert.deepEqual(rewPreviewDisplayBounds(p,{min:20,max:80}),{min:20,max:80});
 assert.deepEqual(rewPreviewDisplayBounds(p,{min:20,max:80},{picking:true}),full);
 assert.equal(JSON.stringify(preview),before);
});
test('both graph renderings share the measured/display axis and the same dimmer applied above the traces',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../rew-room-gain.js',import.meta.url),'utf8');
 assert.match(source,/plotMin=displayMin,plotMax=displayMax/);
 assert.match(source,/shown=adjustRewRoomProfile\(p,\{lower:plotMin,upper:plotMax,offset:off\}\)/);
 assert.doesNotMatch(source,/if\(!signed\)\{for\(const \[a,z\].*hr-rew-excluded-overlay/);
 assert.doesNotMatch(source,/if\(!signed\|\|picking\)\{for\(const cutoff/);
});

import {makeRewPhaseTrace,rewPhaseDisplayValue,rewPhasePathPoints,rewPhaseAxisBounds} from '../rew-room-gain.js';
import {readGraphAxisRanges,snapMeasuredAxisFrequency} from '../web-axes.js';
import {steppedAxisRange,createAxisWheelController} from '../graph-controls.js';
test('phase trace exists only with genuine phase samples; A and B independently available; transfer needs both unless direct',()=>{
 const one={name:'A.frd',text:'10 90 170\n20 92 -170\n40 94 -150'};
 const mag={name:'B.frd',text:'10 80\n20 82\n40 84'};
 const partial=prepareRewRoomPreview(prepareLocalRoomData(one,mag));
 const a=makeRewPhaseTrace('hr-rew-a-phase',partial.a,partial.aPhase);
 assert.deepEqual(a.points,[[10,170],[20,190],[40,210]]);
 assert.equal(makeRewPhaseTrace('hr-rew-b-phase',partial.b,partial.bPhase),null);
 assert.equal(makeRewPhaseTrace('hr-rew-t-phase',partial.profile.records,partial.profile.phaseDeg),null);
 const both=prepareRewRoomPreview(prepareLocalRoomData(one,{name:'B.frd',text:'10 80 10\n20 82 20\n40 84 30'}));
 assert.deepEqual(makeRewPhaseTrace('hr-rew-t-phase',both.profile.records,both.profile.phaseDeg).points,[[10,160],[20,170],[40,180]]);
 const direct=prepareRewRoomPreview(prepareLocalRoomData(one));
 assert.ok(makeRewPhaseTrace('hr-rew-t-phase',direct.profile.records,direct.profile.phaseDeg));
 assert.equal(makeRewPhaseTrace('hr-rew-t-phase',direct.profile.records,[null,null,null]),null);
});
test('wrapped phase path splits at true wrap edges and missing samples; unwrapped retains original values',()=>{
 const points=[[10,170],[20,190],[30,null],[40,-170],[80,-190]];
 const wrapped=rewPhasePathPoints(points,'wrapped');assert.equal(wrapped[0][1],170);
 assert.ok(wrapped.some(([f,v])=>Math.abs(f-Math.sqrt(200))<1e-8&&v===180));
 assert.ok(wrapped.some(([f,v])=>Math.abs(f-Math.sqrt(200))<1e-8&&v===null));
 assert.ok(wrapped.some(([f,v])=>f===30&&v===null));
 assert.ok(wrapped.some(([f,v])=>f===40&&v===-170));
 assert.equal(wrapped.at(-1)[1],170);assert.deepEqual(rewPhasePathPoints(points,'unwrapped'),points);
 assert.equal(rewPhaseDisplayValue(550,'wrapped'),-170);
 assert.equal(rewPhaseDisplayValue(null,'wrapped'),null);
 const edge=rewPhasePathPoints([[10,180],[20,170]],'wrapped');
 assert.ok(edge.some(([f,v])=>f===10&&v===null));assert.ok(edge.some(([f,v])=>f===10&&v===180));
});
test('phase axis independent from magnitudes; export uses degrees and native measured samples',async()=>{
 const {rewGraphContextData}=await import('../rew-room-gain.js');
 const {graphCsv}=await import('../web-context-menu.js');
 const raw=[[10,20],[20,30],[40,40]],phase=[170,190,null];
 const wrapped=makeRewPhaseTrace('hr-rew-t-phase',raw,phase,'wrapped'),unwrapped=makeRewPhaseTrace('hr-rew-t-phase',raw,phase,'unwrapped');
 assert.deepEqual(rewPhaseAxisBounds([wrapped],10,40,'wrapped'),{min:-180,max:180});
 assert.deepEqual(rewPhaseAxisBounds([unwrapped],10,40,'unwrapped'),{min:-270,max:270});
 assert.deepEqual(rewPhaseAxisBounds([wrapped],10,40,'wrapped',{min:-400,max:400}),{min:-180,max:180});
 const result=rewGraphContextData([{cls:'hr-rew-t',points:raw,phaseDeg:phase},wrapped],10,40,true);
 assert.equal(result.traces[0].unit,'dB');assert.deepEqual(result.traces[0].values,[20,30,40]);assert.deepEqual(result.traces[0].phaseValues,phase);
 assert.equal(result.traces[1].unit,'°');assert.deepEqual(result.traces[1].values,[170,-170,null]);assert.match(graphCsv(result),/Transfer phase \(wrapped\) \(°\)/);
});
test('Studio display-only sub10 preference, inward clean grid, and legal manual edits preserve source and output bounds',()=>{
 const p=prepareRewRoomPreview(prepareLocalRoomData({name:'test.frd',text:'3.1 2\n3.6 3\n9.9 4\n10.1 5\n80.9 6'})).profile;
 const saved=JSON.stringify(p);
 assert.deepEqual(rewPreviewDisplayBounds(p,null,{allowSub10:false}),{min:10,max:80});
 assert.deepEqual(rewPreviewDisplayBounds(p,null,{allowSub10:true}),{min:3.5,max:80});
 assert.deepEqual(rewPreviewDisplayBounds({freq:[3.6,9.9]},null,{allowSub10:true}),{min:4,max:9.5});
 assert.equal(rewPreviewDisplayBounds({freq:[3.6,9.9]},null,{allowSub10:false}),null);
 assert.equal(rewPreviewDisplayBounds({freq:[3.6,4.1]},null,{allowSub10:true}),null);
 assert.deepEqual(rewPreviewDisplayBounds(p,{min:4.2,max:20.9},{allowSub10:true}),{min:4.5,max:20});
 assert.equal(rewFrequencyEndpointLabel(3.5),'3.5');
 assert.equal(snapMeasuredAxisFrequency(3.6,'min',true),4);
 assert.equal(snapMeasuredAxisFrequency(3.1,'min',true),3.5);
 const rows=[{keys:['frequency'],label:'Frequency (Hz)',frequency:true}];
 const config={min:3.5,max:80,halfHzBelowTen:true,measuredGrid:true};
 const parsed=readGraphAxisRanges((keys,side)=>side==='min'?'4.1':'20.9',config,rows);
 assert.deepEqual(parsed.axes.frequency,{min:4.5,max:20});
 assert.equal(JSON.stringify(p),saved);
});
test('Studio wheel only visits whole-Hz bounds above ten, reversible from the exact measured grid',()=>{
 const options={kind:'x',min:10,max:100,measuredGrid:true,halfHzBelowTen:false};
 assert.deepEqual(steppedAxisRange({min:10,max:11},1,options),{min:10,max:15});
 const wheel=createAxisWheelController(),start={min:10,max:11};
 const next=wheel.step('studio',start,1,options);
 assert.deepEqual(wheel.step('studio',next,-1,options),start);
});


test("direct single local transfer retains full measured span, raw phase, edit session and validation warnings",async()=>{
 const {prepareDirectLocalRoomProfile,validateRewEditSession,pickDirectLocalRoomFile,resolveRewFrequencyBounds}=await import('../rew-room-gain.js');
 const raw=prepareLocalRoomData({name:"relative.frd",text:`3.1 2 8
10 3 14
2000 -1 20
8000.3 1 30`});
 const {profile,warnings}=prepareDirectLocalRoomProfile(raw);
 assert.deepEqual(profile.freq,[3.1,10,2000,8000.3]);assert.deepEqual(profile.gainDb,[2,3,-1,1]);assert.deepEqual(profile.phaseDeg,[8,14,20,30]);
 assert.equal(profile.name,"relative");assert.equal(warnings.length,0);assert.match(profile.notes,/Transfer: relative.frd/);
 const session=validateRewEditSession(profile.rewEdit);
 assert.equal(session.raw.source,"local");assert.deepEqual(session.settings.smoothing,["0","0","0"]);
 assert.deepEqual(resolveRewFrequencyBounds(profile,session.settings.lower,session.settings.upper),{lower:3.1,upper:8000.3});
 assert.deepEqual(prepareRewRoomPreview(session.raw).profile.phaseDeg,profile.phaseDeg);
 const suspicious=prepareDirectLocalRoomProfile(prepareLocalRoomData({name:"absolute.txt",text:`20 80
40 82`}));
 assert.match(suspicious.warnings.join(" "),/absolute SPL/);assert.equal(suspicious.profile.phaseDeg,undefined);
 assert.throws(()=>prepareDirectLocalRoomProfile({...raw,reference:raw.room}),/existing transfer function file/);
 const file={name:"transfer.frd"};let options;
 assert.equal(await pickDirectLocalRoomFile({showOpenFilePicker:async o=>{options=o;return [{getFile:async()=>file}];}},{}),file);
 assert.equal(options.id,"hornresp-room-responses");
 assert.equal(await pickDirectLocalRoomFile({showOpenFilePicker:async()=>{throw {name:"AbortError"};}},{}),null);
});


test("Studio Tune and nested help fit the modal, preserve values and dismiss in order",async()=>{
 const {bindStudioPopover}=await import('../rew-room-gain.js');
 class Mock{
   constructor(doc,rect={top:170,bottom:190,left:205,right:260,width:55,height:20}){
     this.ownerDocument=doc;this.listeners=new Map();this.attrs={};this.style={};this.dataset={};this.children=[];this.rect=rect;this.isConnected=true;this.classList={add(){}};
   }
   setAttribute(k,v){this.attrs[k]=v;}
   addEventListener(k,fn){const handlers=this.listeners.get(k)||[];handlers.push(fn);this.listeners.set(k,handlers);}
   removeEventListener(k,fn){this.listeners.set(k,(this.listeners.get(k)||[]).filter(f=>f!==fn));}
   dispatch(k,props={}){const event={target:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true},stopPropagation(){},...props};for(const f of [...(this.listeners.get(k)||[])])f(event);}
   contains(x){return this===x||this.children.some(child=>child.contains(x));}
   getBoundingClientRect(){return this.rect;}
   querySelector(){return this.children.find(n=>n.dataset.studioPopoverOpen==='true')??null;}
   focus(){this.focused=true;}
 }
 const win=new Mock(null);win.innerWidth=800;win.innerHeight=600;
 const doc={defaultView:win};const dialog=new Mock(doc,{top:80,bottom:220,left:80,right:310,width:230,height:140});
 const trigger=new Mock(doc),panel=new Mock(doc,{top:0,bottom:75,left:0,right:190,width:190,height:75}),input=new Mock(doc),question=new Mock(doc),help=new Mock(doc,{top:0,bottom:90,left:0,right:205,width:205,height:90}),away=new Mock(doc);
 panel.children=[input,question,help];input.value="42";
 let child;
 const api=bindStudioPopover(dialog,trigger,panel,{focusOnOpen:input,onClose:()=>child?.close()});
 child=bindStudioPopover(dialog,question,help,{focusOnOpen:help});
 assert.equal(api.isOpen(),false);
 trigger.dispatch("click");assert.equal(api.isOpen(),true);assert.equal(trigger.attrs["aria-expanded"],"true");assert.equal(input.focused,true);
 // Shared placement stays inside the Studio modal even at the bottom edge.
 assert.equal(panel.style.maxWidth,"214px");assert.equal(panel.style.maxHeight,"124px");assert(+parseFloat(panel.style.top)>=88);assert(+parseFloat(panel.style.left)>=88);
 question.dispatch("click");assert(api.isOpen());assert(child.isOpen());assert(help.focused);
 dialog.dispatch("keydown",{key:"Escape",target:help});assert(api.isOpen());assert(!child.isOpen());assert(question.focused);
 dialog.dispatch("keydown",{key:"Escape",target:question});assert(!api.isOpen());assert(trigger.focused);
 trigger.dispatch("click");question.dispatch("click");dialog.dispatch("pointerdown",{target:away});assert(!api.isOpen());assert(!child.isOpen());
 trigger.dispatch("click");trigger.dispatch("click");assert(!api.isOpen());
 trigger.dispatch("click");question.dispatch("click");dialog.dispatch("close");assert(!api.isOpen());assert(!child.isOpen());assert.equal(input.value,"42");
});

test('explicit unwrapped local phase survives import, A/B and saved Studio re-edit',async()=>{
 const {prepareDirectLocalRoomProfile,validateRewEditSession,prepareRewRoomPreview}=await import('../rew-room-gain.js');
 const a={name:'unwrapped.csv',text:'Frequency (Hz), Gain (dB), Unwrapped phase (deg)\n20,0,-360\n40,0,-720\n60,0,-1080'};
 const b={name:'reference.csv',text:'Frequency (Hz), Gain (dB), Unwrapped phase (deg)\n20,0,0\n40,0,0\n60,0,0'};
 const raw=prepareLocalRoomData(a);
 const {profile}=prepareDirectLocalRoomProfile(raw);
 assert.deepEqual(profile.phaseDeg,[-360,-720,-1080]);
 const saved=validateRewEditSession(JSON.parse(JSON.stringify(profile.rewEdit)));
 assert.deepEqual(prepareRewRoomPreview(saved.raw).profile.phaseDeg,profile.phaseDeg);
 assert.deepEqual(prepareRewRoomPreview(prepareLocalRoomData(a,b)).profile.phaseDeg,profile.phaseDeg);
 const wrapped={name:'wrapped.csv',text:'Frequency (Hz), Gain (dB), Wrapped phase (deg)\n20,0,170\n40,0,-170\n60,0,-150'};
 assert.deepEqual(prepareRewRoomPreview(prepareLocalRoomData(wrapped)).profile.phaseDeg,[170,190,210]);
});
