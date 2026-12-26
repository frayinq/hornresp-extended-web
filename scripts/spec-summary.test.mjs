import test from 'node:test';
import assert from 'node:assert/strict';
import {enclosureSummary,summaryText,summaryResponse,illustratedChamberEnvelope,quarterWaveHz,helmholtzReference,designContext,paintSummary} from '../spec-summary.js';
const template={id:'bp6s',family:'direct',label:'BP6S · series bandpass',params:[{key:'Vc1',unit:'L'},{key:'Lc1',unit:'cm'},{key:'Vc2',unit:'L'},{key:'Lc2',unit:'cm'},{key:'Ap1',unit:'cm2'},{key:'Lp1',unit:'cm'},{key:'Lo1',unit:'cm'},{key:'space'},{key:'Eg',unit:'V'}]};
const record={id:'bp6s',values:{Vc1:125,Lc1:45,Vc2:50,Lc2:18,Ap1:250,Lp1:38.4,Lo1:2,space:2,Eg:30},sections:{},hornrespDriver:{name:'Sundown Xv3 15 D2'},nominalLoadOhms:4,driveLimit:{min:20,max:80,xmax:20}};
const result={freq:[10,20,100,2000],charts:{power:[{id:'spl',unit:'dB',values:[80,100,105,90]}]}};
test('concise summary shares chamber sizes, actual response conditions and optional notes, not a parameter list',()=>{
 const s=enclosureSummary({record,template,prefs:'metric',name:'Example',notes:'private note',result});
 const txt=summaryText(s);
 assert.match(txt,/Chamber 1: 125 L/);assert.match(txt,/Total entered chamber volume: 175 L/);
 assert.match(txt,/Half space \(2π\)/);assert.match(txt,/Drive voltage: 30 V/);assert.match(txt,/Xmax calculation range: 20–80 Hz/);
 assert.match(txt,/SPL response · current drive/);assert.doesNotMatch(txt,/Port 1:|driver offset|Sundown|4 Ω|45 cm|private note/);
 assert.match(summaryText(s,true),/private note/);
});
test('chamber unit conversion and absence of fabricated cabinet dimensions',()=>{
 const txt=summaryText(enclosureSummary({record,template,prefs:'imperial',name:'Example'}));
 assert.match(txt,/Chamber 1: 4.41433 ft³/);assert.match(txt,/not gross cabinet dimensions/);
 assert.doesNotMatch(txt,/estimated physical dimensions|Maximum SPL/);
});
test('horn path length and suppressed disabled rear chamber',()=>{
 const t={id:'th',label:'TH',mode:'tapped',params:[{key:'Vrc',unit:'L'},{key:'rear_kind'}],sections:[{group:'main',label:'Horn path'}]};
 const r={id:'th',values:{rear_kind:'none',Vrc:12},sections:{main:[{a:200,b:300,l:44,profile:'Con'},{a:300,b:600,l:33,profile:'Exp'}]}};
 const txt=summaryText(enclosureSummary({record:r,template:t,prefs:'metric',name:'Tap'}));
 assert.doesNotMatch(txt,/Rear chamber:|L12:/);assert.match(txt,/Horn path: 77 cm · ¼λ reference 112 Hz/);assert.match(txt,/not solved tuning or SPL peaks/);
});
test('only a genuine already-selected maximum envelope can replace actual SPL',()=>{
 const raw={id:'maximum-spl-xmax',unit:'dB',values:[80,100,120,110]};
 const envelope={...raw,id:'maximum-spl'};
 const mock={...result,charts:{...result.charts,'maximum-spl':[raw]}};
 assert.equal(summaryResponse(mock).maximum,false);
 mock.charts['maximum-spl'].push(envelope);
 const txt=summaryText(enclosureSummary({record,template,prefs:'metric',result:mock,maximumLimits:[['Enabled limits','Xmax, Pmax']]}));
 assert.match(txt,/Maximum SPL · selected modeled limits/);assert.match(txt,/Enabled limits: Xmax, Pmax/);assert.doesNotMatch(txt,/Drive voltage:/);
 assert.equal(summaryResponse({...result,freq:[0,20,100,2000]}),null);
});

test('only fitted uniformly-scaled direct chamber geometry supplies an explicitly estimated side-view envelope',()=>{
 const rect=(atts)=>({getAttribute:k=>atts[k]??null});
 const chambers=[rect({'data-depth-cm':40,'data-section-height-cm':20,width:80,height:40,x:10,y:5}),rect({'data-depth-cm':10,'data-section-height-cm':25,'data-rotated':'true',width:50,height:20,x:90,y:5})];
 const svg={querySelector:()=>null,querySelectorAll:()=>chambers};
 assert.deepEqual(illustratedChamberEnvelope(svg,'metric'),[['Illustrated chamber envelope','65 cm × 20 cm (internal side view, est.)']]);
 assert.deepEqual(illustratedChamberEnvelope({...svg,querySelector:()=>({})},'metric'),[]);
});

test('quarter-wave uses real tap intervals, configured speed if present, and actual throat/mouth areas',()=>{
 const t={id:'th',mode:'tapped',params:[],sections:[{group:'main',label:'Horn path'}],taps:[2,4]};
 const seg=[{a:200,b:300,l:50},{a:300,b:500,l:100},{a:500,b:800,l:80},{a:800,b:1200,l:70}];
 const r={sections:{main:seg}};
 const txt=summaryText(enclosureSummary({record:r,template:t,prefs:'metric',result:{...result,charts:{...result.charts,phase:[{phaseSpeed:340}]}}}));
 assert.match(txt,/Horn path: 300 cm · ¼λ reference 28.3 Hz/);
 assert.match(txt,/Tap interval S2–S4: 180 cm · ¼λ reference 47.2 Hz/);
 assert.match(txt,/Tap-to-mouth lengths: S2: 250 cm · S4: 70 cm/);
 assert.match(txt,/Throat → mouth: 200 cm² → 1,200 cm² · 6×/);
 assert.match(txt,/340 m\/s/);
 assert.equal(quarterWaveHz(0),null);
});
test('vent and series-bandpass port references use chamber incidence, volume units and effective K geometry',()=>{
 const portKeys=['Vc1','Vc2','Ap1','Lp1','Kp1','Ap2','Lp2','Kp2','Vtc','Vrc'];
 const values={Vc1:125,Vc2:50,Ap1:300,Lp1:30,Kp1:.732,Ap2:160,Lp2:28,Kp2:-1,Vtc:2000,Vrc:3};
 const t={id:'bp6s',params:portKeys.map(key=>({key,unit:key==='Vtc'?'cm3':key.startsWith('V')?'L':key.startsWith('Ap')?'cm2':'cm'}))};
 const txt=summaryText(enclosureSummary({record:{values},template:t,prefs:'metric'}));
 assert.match(txt,/Total entered chamber volume: 180 L/);
 assert.match(txt,/Port 1 · C1 → outside:.*nominal Helmholtz; selected K correction/);
 assert.match(txt,/Port 2 · C1 ↔ C2:.*isolated coupled-cavity reference; physical length, native correction omitted/);
 assert.ok(Math.abs(helmholtzReference([125],300,30,0).frequency-48.969)<.1);
 assert.ok(helmholtzReference([125],300,30,.732).frequency<helmholtzReference([125],300,30,0).frequency);
 assert.ok(helmholtzReference([125,50],160,28,0).frequency>helmholtzReference([125],160,28,0).frequency);
 assert.equal(helmholtzReference([125,0],160,28,0),null);
 const bass={id:'bass-reflex',params:['Vrc','Ap','Lpt','Kp'].map(key=>({key,unit:key==='Vrc'?'L':key==='Ap'?'cm2':'cm'}))};
 assert.match(summaryText(enclosureSummary({record:{values:{Vrc:60,Ap:150,Lpt:40,Kp:0}},template:bass,prefs:'metric'})),/Rear port estimate:.*selected K correction/);
});
test('sealed alignment and Paraflex summarize real topology without assigning an invented system tuning',()=>{
 const sealed={id:'sealed',params:[{key:'Vrc',unit:'L'}]};
 const text=summaryText(enclosureSummary({record:{values:{Vrc:50},driverInputs:{inferred:{Fs:30,Vas:50}}},template:sealed,prefs:'metric'}));
 assert.match(text,/Closed-box resonance estimate: 42.4 Hz · ideal lumped single driver/);assert.doesNotMatch(text,/Port estimate|Helmholtz/);
 const groups=['mainClosed','mainBetween','mainMouth','loopClosed','loopMiddle','loopExit'];
 const template={id:'ph3',mode:'paraflex',sections:groups.map(group=>({group,label:group,items:[{a:100,b:200,l:50}]}))};
 const txt=summaryText(enclosureSummary({record:{},template,prefs:'metric'}));
 assert.match(txt,/Main path: 150 cm · ¼λ reference 57.3 Hz/);
 assert.match(txt,/Closed-side loop path: 100 cm · ¼λ reference 86 Hz/);
 assert.match(txt,/Separate exit \/ connector: 50 cm · ¼λ reference 172 Hz/);
});
test('canvas share renderer paints supplied actual theme colors, same image used for PNG export',()=>{
 const colors={paper:'#252525',panel:'#303030',ink:'#eeeeee',muted:'#b7b7b7',accent:'#83bfd3',line:'#505050'};
 const fills=[],strokes=[];
 const ctx={measureText:t=>({width:t.length*7}),fillRect(){fills.push(this.fillStyle)},fillText(){fills.push(this.fillStyle)},stroke(){strokes.push(this.strokeStyle)},beginPath(){},moveTo(){},lineTo(){}};
 const canvas={getContext:()=>ctx};
 const s=enclosureSummary({record,template,prefs:'metric',result});
 paintSummary(s,null,false,canvas,colors);
 assert.equal(fills[0],colors.paper);assert.ok(fills.includes(colors.panel));assert.ok(fills.includes(colors.ink));assert.ok(fills.includes(colors.muted));assert.ok(strokes.includes(colors.line));assert.ok(strokes.includes(colors.accent));
 assert.ok(canvas.height>200);
});

test('share text preserves an explicit model fit warning without dumping the rest of the record',()=>{const s=enclosureSummary({record,template,prefs:'metric',modelWarning:'No clear 2D fit: driver clearance.'});assert.match(summaryText(s),/No clear 2D fit: driver clearance/);});
