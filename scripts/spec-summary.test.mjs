import test from 'node:test';
import assert from 'node:assert/strict';
import {enclosureSummary,summaryText} from '../spec-summary.js';
const template={id:'bp6s',family:'direct',label:'BP6S · series bandpass',params:[{key:'Vc1',unit:'L'},{key:'Lc1',unit:'cm'},{key:'Vc2',unit:'L'},{key:'Lc2',unit:'cm'},{key:'Ap1',unit:'cm2'},{key:'Lp1',unit:'cm'},{key:'Lo1',unit:'cm'}]};
const record={id:'bp6s',values:{Vc1:125,Lc1:45,Vc2:50,Lc2:18,Ap1:250,Lp1:38.4,Lo1:2},sections:{},hornrespDriver:{name:'Sundown Xv3 15 D2'},nominalLoadOhms:4};
test('summary accurately describes modeled volumes and port dimensions; optional notes',()=>{
 const s=enclosureSummary({record,template,prefs:'metric',name:'Example',notes:'private note'});
 const txt=summaryText(s);
 assert.match(txt,/Chamber 1: 125 L · 45 cm deep/);assert.match(txt,/175 L \(not gross cabinet volume\)/);
 assert.match(txt,/Port 1: 250 cm² × 38.4 cm long/);assert.match(txt,/Chamber 1 driver offset: 2 cm/);
 assert.doesNotMatch(txt,/private note/);assert.match(summaryText(s,true),/private note/);
 assert.match(txt,/Sundown Xv3 15 D2/);assert.match(txt,/4 Ω/);
});
test('imperial and individual preference conversion',()=>{
 const s=enclosureSummary({record,template,prefs:{base:'imperial',overrides:{'field-unit:length:param:Lp1':'cm'}},name:'Example'});
 const txt=summaryText(s);
 assert.match(txt,/Chamber 1: 4.41433 ft³/);assert.match(txt,/Port 1: 38.7501 in² × 38.4 cm long/);
});
test('horn path sections, mount-specific tap stations, suppressed disabled chambers',()=>{
 const t={id:'th',label:'TH',mode:'tapped',params:[{key:'Vrc',unit:'L'},{key:'Ap',unit:'cm2'},{key:'Lpt',unit:'cm'},{key:'rear_kind'}],sections:[{group:'main',label:'Horn path'}]};
 const r={id:'th',values:{rear_kind:'none',Vrc:12,Ap:5,Lpt:20},sections:{main:[{a:200,b:300,l:44,profile:'Con'},{a:300,b:600,l:33,profile:'Exp'}]},drivers:{wiring:'series',rows:[{mount:'isobaric',coilWiring:'parallel',taps:[2,4]},{mount:'isobaric',coilWiring:'series',taps:[2,3]}]}};
 const txt=summaryText(enclosureSummary({record:r,template:t,prefs:'metric',name:'Tap'}));
 assert.match(txt,/4 drivers/);assert.match(txt,/Mount 1: Isobaric · parallel coil wiring · S2 → S4/);assert.match(txt,/L12: 44 cm · Conical · 200 cm² → 300 cm²/);
 assert.doesNotMatch(txt,/Rear chamber:|Rear tap duct:/);assert.match(txt,/Unfolded path length: 77 cm/);
});
