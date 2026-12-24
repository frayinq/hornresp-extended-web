import {test} from 'node:test';
import assert from 'node:assert/strict';
import {unitOptions,resolveUnit,setUnitOverride,presetName,normalizeUnitSettings,applyUnitPreset,changeUnitSetting} from '../unit-preferences.js';
test('unit changes link the physical measurement family without modifying canonical values',()=>{
 const metric=normalizeUnitSettings('metric');
 const custom=changeUnitSetting(metric,'cm2','driver:Sd','mm²');
 assert.equal(presetName(custom.active),'custom');
 assert.deepEqual(resolveUnit('cm2',custom.active,'driver:Sd'),[100,'mm²']);
 assert.deepEqual(resolveUnit('cm2',custom.active,'param:Ap'),[100,'mm²']);
 assert.deepEqual(resolveUnit('cm3',custom.active,'param:Vtc'),[.001,'L']);
 assert.ok(Math.abs(resolveUnit('L','imperial','param:Vrc')[0]*28.316846592-1)<1e-12);
 const value=15.3;for(const {factor} of unitOptions('cm2'))assert.ok(Math.abs(value*factor/factor-value)<1e-10);
});
test('standard presets reset selectors and Custom restores the saved settings',()=>{
 let settings=changeUnitSetting(normalizeUnitSettings('metric'),'cm','param:Lrc','ft');
 settings=changeUnitSetting(settings,'L','param:Vrc','in³');
 settings=applyUnitPreset(settings,'imperial');
 assert.equal(presetName(settings.active),'imperial');
 assert.equal(resolveUnit('cm',settings.active,'param:Lrc')[1],'in');
 assert.equal(resolveUnit('L',settings.active,'param:Vrc')[1],'ft³');
 settings=applyUnitPreset(settings,'custom');
 assert.equal(resolveUnit('cm',settings.active,'param:Lrc')[1],'ft');
 assert.equal(resolveUnit('L',settings.active,'param:Vrc')[1],'in³');
 assert.equal(presetName(settings.active),'custom');
});
test('invalid units and fixed quantities do not invent choices',()=>{
 assert.equal(unitOptions('Ω').length,1);
 assert.equal(unitOptions('mH').length,1);
 assert.equal(unitOptions('').length,1);
 assert.equal(setUnitOverride('cm','metric','depth','bogus').base,'metric');
 assert.equal(resolveUnit('cm',{base:'metric',overrides:{depth:'L'}},'depth')[1],'cm');
 assert.equal(presetName(setUnitOverride('cm',{base:'metric',overrides:{depth:'in'}},'depth','cm')),'metric');
});

test('legacy per-field overrides migrate and shared families update every field',()=>{
 const old={base:'metric',overrides:{'driver:Sd':'mm²','param:Ap':'in²','param:Lrc':'in','driver:Xmax':'mm','param:Vrc':'ft³'}};
 assert.equal(resolveUnit('cm²',old,'driver:Sd')[1],'in²');
 assert.equal(resolveUnit('cm²',old,'geometry:main:S1:area')[1],'in²');
 assert.equal(resolveUnit('cm',old,'driver:depth')[1],'in');
 assert.equal(resolveUnit('mm',old,'driver:Xmax')[1],'mm');
 assert.equal(resolveUnit('cm3',old,'param:Vtc')[1],'ft³');
 assert.equal(resolveUnit('L',old,'driver:Vas')[1],'ft³');
});

test('individual unit changes affect only the selected field and survive presets and reload',async()=>{
 const {changeUnitScope,unitPreview}=await import('../unit-preferences.js');
 let state=changeUnitScope(normalizeUnitSettings('metric'),'individual');
 state=changeUnitSetting(state,'cm','param:Lrc','in');
 assert.equal(resolveUnit('cm',state.active,'param:Lrc')[1],'in');
 assert.equal(resolveUnit('cm',state.active,'param:Lc1')[1],'cm');
 assert.equal(unitPreview(state.active),'L / cm² / cm*');
 state=normalizeUnitSettings(JSON.parse(JSON.stringify(state)));
 assert.equal(state.scope,'individual');
 state=applyUnitPreset(state,'imperial');
 assert.equal(state.scope,'individual');
 state=applyUnitPreset(state,'custom');
 assert.equal(resolveUnit('cm',state.active,'param:Lrc')[1],'in');
 assert.equal(resolveUnit('cm',state.active,'param:Lc1')[1],'cm');
 state=changeUnitScope(state,'linked');
 assert.equal(resolveUnit('cm',state.active,'param:Lrc')[1],'in');
 state=changeUnitSetting(state,'cm','param:Lc1','mm');
 assert.equal(resolveUnit('cm',state.active,'param:Lrc')[1],'mm');
 assert.equal(resolveUnit('cm',state.active,'param:Lc1')[1],'mm');
 assert.equal(unitPreview(state.active),'L / cm² / mm');
});
