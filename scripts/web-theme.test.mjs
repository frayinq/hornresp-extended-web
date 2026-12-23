import assert from 'node:assert/strict';
import {test} from 'node:test';
import {accentPresetValues, THEME_FIELDS} from '../web-theme.js';

const defaults = Object.fromEntries(THEME_FIELDS.map(({key,dark})=>[key,dark]));
const presets = ['blue','teal','green','amber','violet','rose'];

test('dark accent presets tint surfaces, preserving semantic and black layers',()=>{
  const fills=new Set();
  for(const id of presets){
    const colors=accentPresetValues('dark',id);
    for(const key of ['page','pane','top-bar','menu-bg','plot-surface','input']) {
      assert.match(colors[key],/^#[0-9a-f]{6}$/);
      assert.notEqual(colors[key],defaults[key]);
    }
    fills.add(colors.pane);
    for(const key of ['menu-shadow','overlay','shadow','warning-bg','trace-1','model-driver']) {
      assert.equal(Object.hasOwn(colors,key),false,key+' must remain independent');
    }
  }
  assert.equal(fills.size,presets.length);
  assert.equal(accentPresetValues('dark','violet').pane,'#241f2e');
});

test('default restores original dark surfaces; light presets leave surfaces alone',()=>{
  for(const [key,color] of Object.entries(accentPresetValues('dark','default'))) {
    assert.equal(color,defaults[key]);
  }
  for(const id of ['default',...presets]) {
    assert.equal(Object.hasOwn(accentPresetValues('light',id),'pane'),false);
  }
});

test('dark Default keeps gray surfaces and controls instead of a warm cast',()=>{
  const colors=accentPresetValues('dark','default');
  for(const key of ['page','pane','top-bar','accent','focus','link','plot-button-on','plot-button-ink','menu-hover','ink','muted','input-text','model-horn','model-outline','topo-line','topo-muted','menu-ink']){
    const [r,g,b]=colors[key].slice(1).match(/../g);
    assert.equal(r,g,key);
    assert.equal(g,b,key);
  }
});

test('dark default does not neutralize semantic warning, driver, port and trace colors',()=>{
 const colors=accentPresetValues('dark','default');
 for(const key of ['warning-bg','warning-ink','model-driver','model-port','topo-port-line','trace-1']) assert.equal(Object.hasOwn(colors,key),false);
});

// The theme studio and context menu must both consume the same palette.
test('theme studio and right-click menus use shared theme tokens',async()=>{
  const {readFile}=await import('node:fs/promises');
  const studio=await readFile(new URL('../web-theme.css',import.meta.url),'utf8');
  const context=await readFile(new URL('../web-context-menu.css',import.meta.url),'utf8');
  assert.match(studio,/--studio-ink:var\(--hr-theme-ink\)/);
  assert.match(studio,/--studio-muted:var\(--hr-theme-muted\)/);
  for(const token of ['menu-bg','menu-ink','menu-muted','menu-hover','menu-line','menu-shadow'])
    assert.ok(context.includes('var(--hr-theme-'+token),token);
});
