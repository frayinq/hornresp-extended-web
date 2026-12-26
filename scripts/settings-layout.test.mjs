import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../ui-spacing.css',import.meta.url),'utf8');
const settings=html.match(/<dialog id="app-settings"[^>]*>[\s\S]*?<\/dialog>/)?.[0]??'';
const controlIds=['appearance','model-view','unit-preset','unit-scope','unit-family','unit-family-value','graph-value-format','precision-quantity','precision-global','precision-graph','precision-axis','precision-local','preset-name','preset-save','preset-delete','sub10','remember-graphs','advanced-enclosure','compact-cabinet','port-mouth-clearance','port-bend-run'];
test('application settings retains every bound control with its name; tabs still map to panels',()=>{
  assert.ok(settings);
  for(const id of controlIds){
    assert.equal([...settings.matchAll(new RegExp('id="settings-'+id+'"','g'))].length,1,id);
  }
  for(const category of ['appearance','units','graphs','controls','experimental']){
    assert.match(settings,new RegExp('role="tab" id="settings-tab-'+category+'" aria-controls="settings-panel-'+category+'"'));
    assert.match(settings,new RegExp('role="tabpanel" id="settings-panel-'+category+'" aria-labelledby="settings-tab-'+category+'"'));
  }
  for(const id of ['theme','graph-axes','shortcuts'])assert.match(settings,new RegExp('data-settings-action="'+id+'"'));
  for(const ref of settings.matchAll(/aria-describedby="([^"]+)"/g))assert.ok(settings.includes('id="'+ref[1]+'"'),ref[1]);
});
test('unit controls and precision choices are joined; experimental units retain exact range and visibility hooks',()=>{
  for(const [a,b] of [['unit-family','unit-family-value'],['precision-quantity','precision-global'],['precision-axis','precision-local']]){
    assert.match(settings,new RegExp('class="hr-settings-joined[^"]*"><select id="settings-'+a+'"[^>]*><\\/select><select id="settings-'+b+'"'));
  }
  for(const [id,min,max,step] of [['port-mouth-clearance','0.5','3','.05'],['port-bend-run','1','3','.1']]){
    const label=settings.match(new RegExp('<label[^>]* for="settings-'+id+'"[^>]*>[\\s\\S]*?<\\/label>'))?.[0]??'';
    assert.ok(label.includes('data-experimental-preference data-compact-preference hidden'));
    assert.ok(label.includes('hr-unit-entry hr-settings-number'));
    const input=label.match(new RegExp('<input[^>]*id="settings-'+id+'"[^>]*>'))?.[0]??'';
    for(const [attr,value] of [["min",min],["max",max],["step",step]])assert.ok(input.includes(attr+'='+"\""+value+"\""),attr);
    assert.ok(label.includes('aria-hidden="true">× bore Ø'));
  }
  assert.ok(settings.includes('class="hr-settings-group" data-experimental-preference data-compact-preference hidden'));
  assert.match(css,/#app-settings :is\(\.hr-settings-section,\.hr-settings-group,\.hr-settings-row\)\[hidden\]/);
  assert.match(css,/@media\(max-width:560px\)\{/);
});

test('Experimental remains discoverable and its toggle lives in that panel',()=>{
  const general=settings.split('id="settings-panel-appearance"')[1].split('id="settings-panel-units"')[0];
  const experimental=settings.split('id="settings-panel-experimental"')[1];
  assert.doesNotMatch(general,/id="settings-model-view"/);
  assert.match(experimental,/<button[^>]+id="settings-model-view"[^>]+aria-pressed="false"/);
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
  assert.match(app,/settings-tab-experimental"\);if\(tab\)tab.hidden=false/);
  assert.match(app,/settings-model-view"\).addEventListener\("click"/);
});

test('the obsolete workspace priority selector is removed from the unified layout',()=>{
 assert.doesNotMatch(settings,/settings-layout-priority/);
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/dataset.layoutPriority="controls"/);
});

test('existing record uses families only without a grouping setting',()=>{
 assert.doesNotMatch(settings,/settings-topology-grouping/);
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.doesNotMatch(app,/settings-topology-grouping/);
 const selector=readFileSync(new URL('../topology-tree.js',import.meta.url),'utf8');
 assert.match(selector,/storage,grouping="family"/);
 assert.equal([...selector.matchAll(/buildTopologyTree\(options,current,grouping\)/g)].length,2);
 const editor=readFileSync(new URL('../editor.js',import.meta.url),'utf8');
 assert.match(editor,/createTopologyDropdown\(\{options:editorTopologyOptions\(availableTopologies\),current:shownTopology,assign:topologyField.assign,choose:/);
 assert.match(editor,/wizardChoiceGroups\(\[\.\.\.T.values\(\)\],location\)/);
});
