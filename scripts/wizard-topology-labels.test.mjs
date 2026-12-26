import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {wizardEnclosureOptions,editorTopologyOptions,wizardPathDescription} from '../editor.js';
import {catalog} from '../solver-catalog.js';

test('all New Record and editor choices keep actual existing code/name and semantic family without visible H/D prefix',()=>{
  const options=[...wizardEnclosureOptions(catalog.templates.filter(t=>t.family==='horn'),'horn'),...wizardEnclosureOptions(catalog.templates.filter(t=>t.family==='direct'),'direct'),...editorTopologyOptions(catalog.templates)];
  assert.ok(options.length>20);
  for(const option of options){
    assert.doesNotMatch(option.label,/^[HD]\s*·\s+/);
    if(option.code){assert.ok(['H','D'].includes(option.marker));assert.equal(option.label,option.code+' · '+option.name);}
  }
  const horn=options.find(o=>o.value==='th');
  assert.equal(horn.code,'TH');assert.equal(horn.marker,'H');
  const bandpass=options.find(o=>o.value==='bp6s');assert.equal(bandpass.code,'BP6S');assert.equal(bandpass.marker,'D');
});
test('wizard path summaries retain contiguous profile runs and full physical order',()=>{
  const rows=(...profiles)=>profiles.map(profile=>({profile}));
  assert.equal(wizardPathDescription(rows('Con','Con','Con','Con','Con')),'5 conical segments');
  assert.equal(wizardPathDescription(rows('Exp')),'1 exponential segment');
  assert.equal(wizardPathDescription(rows('Con','Con','Exp','Con','Con')),'2 conical · 1 exponential · 2 conical');
  assert.equal(wizardPathDescription(rows('Cyl','Hyp','Lec','Lec','Tra','Bes','Par','Obl','Rad','Sph')),'1 cylindrical · 1 hyperbolic · 2 Le Cléac’h · 1 tractrix · 1 bessel · 1 parabolic · 1 oblate spheroidal · 1 radial · 1 spherical');
  assert.equal(wizardPathDescription(rows(...Array(13).fill('Con'),'Exp',...Array(14).fill('Con'))),'13 conical · 1 exponential · 14 conical');
  assert.equal(wizardPathDescription([]),'');
  assert.equal(wizardPathDescription(rows('FutureProfile')),'1 FutureProfile segment');
});
test('badge renderer is shared across wizard radio, preview and Review; native non-wizard labels remain intact',async()=>{
  const source=await readFile(new URL('../editor.js',import.meta.url),'utf8');
  assert.match(source,/function appendTopologyBadgeLabel\(parent,option\)/);
  assert.match(source,/badge.dataset.family=option.marker/);
  assert.match(source,/appendTopologyBadgeLabel\(label,option\)/);
  assert.match(source,/appendTopologyBadgeLabel\(previewTitle,displayTopology\(T.get\(draft.id\),\{wizard:true\}\)\)/);
  assert.match(source,/appendTopologyBadgeLabel\(topologyValue,displayTopology\(model,\{wizard:true\}\)\)/);
  assert.match(source,/wizardPathDescription\(rows\)/);
  assert.doesNotMatch(source,/rows.slice\(0,12\)/);
  assert.match(source,/topologyCaption.textContent=model.label/);
});
