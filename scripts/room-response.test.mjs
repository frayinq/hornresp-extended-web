import test from 'node:test';
import assert from 'node:assert/strict';
import {roomResponseView,validateRoomProfile,unwrapDegrees} from '../room-response.js';
import {maximumOutputView} from '../maximum-output.js';
import {roomGainFromResponses} from '../rew-room-gain.js';
import {encodeFloat32BE} from '../web-rew.js';
const freq=[20,40,80,160,320];
const trace=(id,unit,values,props={})=>({id,label:id,unit,values,...props});
const result={freq,charts:{
 power:[trace('spl','dB',[90,90,90,90,90]),trace('electrical-watts','W',[20,20,20,20,20]),trace('acoustic-watts','W',[1,1,1,1,1])],
 phase:[trace('acoustic-phase','°',[0,0,0,0,0]),trace('acoustic-phase-unwrapped','deg',[0,0,0,0,0])],
 excursion:[trace('driver','mm',[2,2,2,2,2])],impedance:[trace('impedance','Ω',[4,4,4,4,4])],
 velocity:[trace('port','m/s',[3,3,3,3,3])],
 'maximum-spl':[trace('maximum-spl-xmax','dB',[100,100,100,100,100],{limitConfigured:true,limitStates:Array(5).fill('bounded')})],
 'driver-power':[trace('watts','W',[20,20,20,20,20])],
 'acoustic-impedance':[trace('resistance','Pa·s/m³',[1,1,1,1,1])]
}};
const profile=validateRoomProfile({name:'test',freq:[40,80,160],gainDb:[6,-3,5],phaseDeg:[-72,-144,-288]});
test('REW imports actual relative phase after unwrapping; never invents missing phase',()=>{
 const response=(magnitudes,phase)=>({unit:'SPL',startFreq:40,ppo:1,magnitude:encodeFloat32BE(magnitudes),...(phase?{phase:encodeFloat32BE(phase)}:{})});
 const a=response([90,90,90],[-52,-104,152]),b=response([84,93,85],[20,40,80]);
 assert.deepEqual(roomGainFromResponses(a,b).phaseDeg,[-72,-144,-288]);
 assert.deepEqual(roomGainFromResponses(a,b).gainDb,[6,-3,5]);
 assert.equal(roomGainFromResponses(a,response([84,93,85])).phaseDeg,undefined);
 assert.deepEqual(unwrapDegrees([170,-170,null,-20]),[170,190,null,-20]);
});
test('in-room mode updates SPL, maximum limits, wrapped phase, continuous phase and group delay only',()=>{
 const clone=structuredClone(result),out=roomResponseView(result,profile);
 assert.deepEqual(out.charts.power[0].values,[null,96,87,95,null]);
 assert.deepEqual(out.charts['maximum-spl'][0].values,[null,106,97,105,null]);
 assert.deepEqual(out.charts['maximum-spl'][0].limitStates,['unknown','bounded','bounded','bounded','unknown']);
 assert.deepEqual(out.charts.phase[0].values,[null,-72,-144,72,null]);
 assert.deepEqual(out.charts.phase[1].values,[null,-72,-144,-288,null]);
 assert.deepEqual(out.charts['group-delay'][0].values,[null,5,5,5,null]);
 for(const panel of ['excursion','velocity','impedance','driver-power','acoustic-impedance'])assert.deepEqual(out.charts[panel],result.charts[panel]);
 assert.deepEqual(out.charts.power.slice(1),result.charts.power.slice(1));
 assert.deepEqual(result,clone);
 assert.equal(roomResponseView(result,{...profile,enabled:false}),result);
 assert.equal(validateRoomProfile({...profile,enabled:false}).enabled,false);
 assert.deepEqual(validateRoomProfile(JSON.parse(JSON.stringify(profile))).phaseDeg,profile.phaseDeg);
});
test('room transfer is applied after maximum drive scaling and cannot change drive limits or watts',()=>{
 const options={enabled:true,xmaxEnabled:true,pmaxEnabled:false,voltageEnabled:false};
 const dry=maximumOutputView(result,options,{});
 const wet=roomResponseView(dry,profile);
 assert.deepEqual(dry.charts.power[0].values,[100,100,100,100,100]);
 assert.deepEqual(wet.charts.power[0].values,[null,106,97,105,null]);
 for(const panel of ['excursion','velocity','impedance','driver-power'])assert.deepEqual(dry.charts[panel],wet.charts[panel]);
 assert.deepEqual(dry.charts.power.slice(1),wet.charts.power.slice(1));
});
test('magnitude-only profiles retain gain but omit unavailable room phase and delay',()=>{
 const wet=roomResponseView(result,validateRoomProfile({freq:[40,80],gainDb:[5,6]}));
 assert.deepEqual(wet.charts.power[0].values,[null,95,96,null,null]);
 assert.ok(wet.charts.phase.every(p=>p.values.every(v=>v===null)));
 assert.deepEqual(wet.charts['group-delay'],[]);
 assert.doesNotMatch(wet.warnings.join(' '),/no usable phase data|only shown within/);
});

test("room summary identifies whether a selected profile is applied without modifying it",async()=>{
  const {roomProfileSummary}=await import("../room-response.js");
  const profile={name:"Cabin profile",freq:[10,100],gainDb:[5,2],enabled:false};
  assert.deepEqual(roomProfileSummary(profile),{loaded:true,enabled:false,name:"Cabin profile",text:"Room response off · Cabin profile"});
  assert.equal(roomProfileSummary({...profile,enabled:true}).text,"Room response on · Cabin profile");
  assert.equal(roomProfileSummary(null).text,"Room response off · No profile");
  assert.equal(profile.enabled,false);
});
