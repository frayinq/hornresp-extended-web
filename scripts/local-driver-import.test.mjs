import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLocalDriver,SUPPORTED_DRIVER_EXTENSIONS} from '../local-driver-import.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('WinISD SI units map to Hornresp, Mms remains total moving mass not Mmd',()=>{
  // Actual numeric subset from public Tang Band W6-2253S .wdr (MWisBest / WinISDDrivers).
  const d=parseLocalDriver('[Driver]\nBrand=Tang Band\nModel=W6-2253S\nRe=3.58358073021713\nLe=0.00019\nBL=7.88\nXmax=0.005\nCms=0.00036924\nRms=3.22872176301345\nMms=0.03991\nSd=0.0110019060957843\nPe=0','driver.wdr');
  close(d.provided.Sd,110.019060957843);
  close(d.provided.Mms,39.91);assert.equal(d.provided.Mmd,undefined);
  close(d.values.Le,.19);close(d.values.Mmd,39.24);
  assert.equal(d.hornrespDriver.extra.Xmax,5);assert.equal(d.hornrespDriver.extra.Pmax,undefined);
  assert.equal(d.format,'hornresp-driver');assert.equal(d.version,1);assert.equal(d.hornrespDriver.name,'Tang Band W6-2253S');
});
test('Speakerbench official SBD example units and classical l3, not advanced le',()=>{
  const d=parseLocalDriver(JSON.stringify({brand:'SEAS',model:'H1488-08_(L16RNX)',comments:'',re:'5.72125',le:'1.17742',l3:'0.525458',bl:'7.00892',mms:'14.8959',sd:'103.869',cms:'0.840309',rms:'2.11006',xmax:'6.0'}),'SBD_L16RNX.json');
  close(d.values.Cms,.000840309);close(d.values.Le,.525458);
  assert.equal(d.hornrespDriver.extra.Xmax,6);
  assert.match(d.warnings.join(' '),/advanced impedance/i);
});
test('Speakerbench ts1 ignores uncomputed placeholders and retains explicit l3 zero',()=>{
  const d=parseLocalDriver(JSON.stringify({brand:'Test',model:'A',comments:'ts1',re:'6',bl:'5',l3:'0.0',sd:'100',fs:'40',vas:'20',qes:'.4',qms:'4',mms:'0',cms:'0',rms:'0'}),'SBD.json');
  assert.equal(d.provided.Le,0);assert.ok(d.provided.Vas>0);assert.ok(d.provided.Fs>0);
  assert.ok(!Object.hasOwn(d.provided,'Rms'));
});
test('SpeakerSim serialized SI data follows GUI conversions (Xmax stored in metres)',()=>{
  const d=parseLocalDriver(JSON.stringify({Name:'Test driver',Sd:.05,Re:6,Bl:20,Le:.001,Cms:.0004,Rms:3,Mms:.08,Xmax:.015,Pe:750,PowerFilter:{}}),'driver.sdrv');
  assert.equal(d.values.Sd,500);assert.equal(d.values.Le,1);assert.equal(d.hornrespDriver.extra.Xmax,15);assert.equal(d.hornrespDriver.extra.Pmax,750);
  assert.equal(d.provided.Mms,80);assert.equal(d.leFrequencyHz,1000);
  assert.match(d.warnings.join(' '),/filter/i);
});
test('Basta core SI fields parse before priority section and do not infer power/mechanical values',()=>{
  // Schema-equivalent fixture from electroacPy parser mapping (not a downloaded native file).
  const d=parseLocalDriver('[element]\nss=0.05\nmms=0.08\nbl=20\ncms=0.0004\nRe=6\nLe=0.001\nRms=3\n[fgprio]\nss=100\nLe=500','driver.bastaelement');
  assert.equal(d.values.Sd,500);assert.equal(d.values.Le,1);assert.equal(d.provided.Mms,80);
  assert.equal(d.hornrespDriver.extra.Pmax,undefined);assert.match(d.warnings.join(' '),/Xmax/);
});
test('native Hornresp import uses existing parser, partial external measurements remain unknown',()=>{
  const d=parseLocalDriver('Driver\nSd = 110\nBl = 7.88\nCms = 0.00036924\nRms = 3.22\nMmd = 39.24\nLe = 0.19\nRe = 3.58','native.txt');
  assert.equal(d.values.Sd,110);assert.equal(d.sourceFormat,'Hornresp');
  const p=parseLocalDriver('[Driver]\nModel=Partial\nRe=4\nSd=.01\nLe=0','partial.wdr');
  assert.equal(p.provided.Le,undefined);assert.equal(p.values.Bl,undefined);
  assert.match(p.warnings.join(' '),/Missing/);
});
test('unsupported files and incompatible JSON schemas fail rather than guessing units',()=>{
  assert.throws(()=>parseLocalDriver('{}','record.hrgui.json'),/Speakerbench/);
  assert.throws(()=>parseLocalDriver('foo','bad.wdr'),/Driver/);
  assert.throws(()=>parseLocalDriver('x','file.vxd'),/Unsupported/);
  for(const ext of ['.txt','.wdr','.json','.sdrv','.bastaelement'])assert.ok(SUPPORTED_DRIVER_EXTENSIONS.includes(ext));
});

test('QSpeakers is routed through the same unified local driver entry point',()=>{
  const xml='<project><speaker vendor="Test" model="15" fs="36" re="5.5" vas="95" sd=".083" qes=".42" qms="4" le="1.6"/></project>';
  const q=parseLocalDriver(xml,'driver.qsp');
  assert.equal(q.sourceFormat,'QSpeakers');assert.equal(q.values.Sd,830);assert.equal(q.values.Le,1.6);
  assert.deepEqual(parseLocalDriver(xml,'driver.xml'),q);
  assert.ok(SUPPORTED_DRIVER_EXTENSIONS.includes('.qsp'));
});


test('Actual LSDB Basta export restores SI dmax and preserves reported pmax, ignoring priority sections',()=>{
  const source=`[Basta]
Curvetype=SpeakerElement
Username=Loudspeaker Database
Company=loudspeakerdatabase.com
Serial=1711-1
[System]
FileName=B2 RAGE_XL12_D2.bastaelement
[Speaker]
Name=B2 RAGE_XL12_D2
fs= 31.0
Vas= 0.0222
ss= 0.04726
cms= 7.0e-5
mms= 0.3765
bl= 20.5
Qts= 0.59
Re= 3.8
Rms= 12.24
Qes= 0.66
Le= 0.0021000000000000003
LeLoss= 1.00000000000000E+0000
dmax= 0.03
pmax= 7000
[fgprio]
none=0
fs=3
sd=2
vas=1
mms=4
cms=5
[bgprio]
none=0
bl=4
re=3
qts=2
qes=1
rms=5`;
  const d=parseLocalDriver(source,'arbitrary.bastaelement');
  assert.equal(d.hornrespDriver.name,'B2 RAGE_XL12_D2');
  close(d.values.Sd,472.6);close(d.values.Le,2.1);close(d.values.Re,3.8);
  close(d.provided.Mms,376.5);close(d.values.Cms,7e-5);
  assert.equal(d.hornrespDriver.extra.Xmax,30);assert.equal(d.hornrespDriver.extra.Pmax,7000);
  assert.match(d.warnings.join(' '),/power-rating convention/);
  assert.match(d.warnings.join(' '),/LeLoss/);
  assert.equal(parseLocalDriver(source.replace('\nName=B2 RAGE_XL12_D2',''),'fallback.bastaelement').hornrespDriver.name,'fallback');
});
