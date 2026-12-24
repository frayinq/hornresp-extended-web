import test from 'node:test';
import assert from 'node:assert/strict';
import {curveFiles,allResponseCsv,allResponseFiles} from '../response-export.js';
import {buildComparisonResult} from '../compare-curves.js';
const frequencies=[10,20,30], power={id:'spl',unit:'dB',label:'SPL',values:[80,85,88]}, phase={id:'acoustic-phase',unit:'°',label:'Acoustic phase',values:[-30,0,30]}, impedance={id:'impedance',unit:'Ω',label:'Electrical impedance',values:[4,9,6],phaseValues:[-15,35,12]};
const charts={power:[power],phase:[phase],impedance:[impedance],velocity:[{id:'S1',label:'Throat',unit:'m/s',values:[1,2,3]}]};
const graph=id=>({id,frequencies,charts,traces:charts[id]});
test('FRD writes native frequencies and matching acoustic phase; ZMA writes actual electrical phase',()=>{
 const [frd]=curveFiles(graph('power')), [zma]=curveFiles(graph('impedance'));
 assert.match(frd.suggestedName,/\.frd$/);assert.match(frd.text,/10 80 -30\r\n20 85 0\r\n30 88 30/);
 assert.match(zma.suggestedName,/\.zma$/);assert.match(zma.text,/10 4 -15\r\n20 9 35\r\n30 6 12/);
 assert.deepEqual(curveFiles({...graph('impedance'),traces:[{...impedance,phaseValues:undefined}]}),[]);
 assert.match(curveFiles({...graph('power'),traces:[{...power,id:'room-gain'}]})[0].text,/magnitude only/);
});
test('all response data includes hidden curves, units and impedance phase and generates named zip',()=>{
 const file=allResponseCsv(graph('power'));assert.match(file.text,/Throat \(m\/s\)/);assert.match(file.text,/phase \(deg\)/);
 const zip=allResponseFiles(graph('power'),{name:'Example'});assert.equal(new DataView(zip.bytes.buffer).getUint32(0,true),0x04034b50);
 const decoded=new TextDecoder().decode(zip.bytes);assert.match(decoded,/all response data\.csv/);assert.match(decoded,/\.frd/);assert.match(decoded,/\.zma/);
});
test('Compare retains matched impedance phase and exports each original curve independently',()=>{
 const result=buildComparisonResult([{id:'one',name:'First',result:{freq:frequencies,charts}},{id:'two',name:'Second',result:{freq:frequencies,charts}}]);
 const files=curveFiles({id:'impedance',frequencies:result.freq,charts:result.charts,traces:result.charts.impedance});
 assert.equal(files.length,2);assert.notEqual(files[0].suggestedName,files[1].suggestedName);assert.match(files[1].text,/20 9 35/);
});
test('dedicated graph CSV keeps selected visible traces, native units and frequency range',async()=>{
 const {graphCsv}=await import('../web-context-menu.js');
 const out=graphCsv({frequencies:[10,20,30],visibleRange:[1,2],unit:'mm',traces:[{label:'Driver 1',values:[1,2,3]},{label:'Driver 2',values:[3,4,5]}]});
 assert.equal(out,'Frequency (Hz),"Driver 1 (mm)","Driver 2 (mm)"\r\n20,2,4\r\n30,3,5');
});
