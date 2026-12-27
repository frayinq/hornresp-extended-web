import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DEFAULT_MODEL_FOOTPRINT,MODEL_FOOTPRINT_KEY,normalizeModelFootprint,modelGridMetrics,readModelFootprint,writeModelFootprint} from '../model-card.js';

test('model footprint defaults to the existing 1×1 and persists independently of graph/record settings',()=>{
  const entries=new Map([['hornresp.preview.visible-graphs.v1','["power"]']]);
  const storage={getItem:key=>entries.get(key),setItem:(key,value)=>entries.set(key,value)};
  assert.equal(DEFAULT_MODEL_FOOTPRINT,'1x1');
  assert.equal(readModelFootprint(storage),'1x1');
  for(const next of ['2x1','1x2','2x2','1x1']){
    assert.equal(writeModelFootprint(storage,next),next);
    assert.equal(readModelFootprint(storage),next);
    assert.equal(entries.get('hornresp.preview.visible-graphs.v1'),'["power"]');
  }
  assert.equal(normalizeModelFootprint('2x7'),'1x1');
  entries.set(MODEL_FOOTPRINT_KEY,'corrupt');
  assert.equal(readModelFootprint(storage),'1x1');
  assert.equal(readModelFootprint({getItem(){throw Error('blocked')}}),'1x1');
});
test('reserved rectangle fits first, ordered graph slots pack remaining tracks, narrow clamps width',()=>{
  for(const columns of [1,2,3])for(const footprint of ['1x1','2x1','1x2','2x2'])for(let graphs=0;graphs<=10;graphs++){
    const {width,height,rows}=modelGridMetrics(graphs,true,footprint,columns);
    assert.equal(width,Math.min(columns,+footprint[0]));
    assert.equal(height,+footprint[2]);
    const available=columns*rows-width*height;
    assert.ok(available>=Math.max(graphs,1));
    assert.equal(rows,Math.max(height,Math.ceil((Math.max(graphs,1)+width*height)/columns)));
    assert.equal(modelGridMetrics(graphs,false,footprint,columns).rows,Math.max(1,Math.ceil(Math.max(graphs,1)/columns)));
  }
});
test('one shared graph header, preserved accessible model actions, four size options',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),css=await readFile(new URL('../model-card.css',import.meta.url),'utf8');
  assert.match(html,/<header class="hr-plot-header hr-model-header"><h2 class="hr-plot-heading">System model/);
  assert.match(html,/<summary class="hr-plot-menu-trigger" aria-label="Options for System model">/);
  for(const id of ['model-topology','model-geometry','model-compact','model-acoustic','spec-summary-button'])assert.match(html,new RegExp('id="'+id+'"'));
  assert.doesNotMatch(html,/id="model-auto-fit"/);
  for(const footprint of ['1x1','2x1','1x2','2x2'])assert.match(html,new RegExp('data-model-footprint="'+footprint+'"'));
  assert.match(css,/grid-column:1 \/ span var\(--hr-model-width-effective/);
  assert.match(css,/grid-row:1 \/ span var\(--hr-model-height/);
  assert.match(css,/--hr-model-width-effective:1;/);
  assert.match(css,/\.independent-model-workspace \.hr-plot-header/);
});


test("Prefer labyrinth ports is a persisted Compact-only System Model menu option",async()=>{
 const html=await readFile(new URL("../index.html",import.meta.url),"utf8"),app=await readFile(new URL("../app.js",import.meta.url),"utf8"),visuals=await readFile(new URL("../visuals.js",import.meta.url),"utf8");
 const model=html.slice(html.indexOf('id="model-options"'),html.indexOf('</details>',html.indexOf('id="model-options"')));
 assert.match(model,/<button type="button"[^>]*id="model-prefer-labyrinth-ports" role="checkbox" aria-checked="true" data-compact-preference hidden>[^<]*<span[^>]*aria-hidden="true"><\/span>Prefer labyrinth ports/);
 assert.doesNotMatch(model,/<input[^>]*type=["'](?:checkbox|radio)["']/);
 assert.match(app,/\$\('model-prefer-labyrinth-ports'\)\.addEventListener\('click',e=>\{/);
 assert.match(app,/preferLabyrinthPorts=!preferLabyrinthPorts;\s*e.currentTarget.setAttribute\('aria-checked',String\(preferLabyrinthPorts\)\)/);
 assert.match(app,/\$\('model-prefer-labyrinth-ports'\)\.hidden=showTopology\|\|experimentalView==='acoustic'/);
 assert.match(app,/preferLabyrinthPorts=getLocal\(preferLabyrinthPortsKey\)!=='false'/);
 assert.match(app,/saveLocal\(preferLabyrinthPortsKey,String\(preferLabyrinthPorts\)\);updateSchematic\(\)/);
 assert.match(visuals,/const policyKey=.*String\(preferLabyrinthPorts\)/);
 assert.match(visuals,/free\?\{autoLayout:false,compactCabinet:false,compactRouting:false/);
});

test('Classic is the default; only the Settings-controlled Experimental mode exposes the model view group',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),app=await readFile(new URL('../app.js',import.meta.url),'utf8');
  const menu=html.slice(html.indexOf('id="model-options"'),html.indexOf('</details>',html.indexOf('id="model-options"')));
  assert.match(menu,/<div class="hr-model-menu-group" role="group" aria-label="Model view" data-experimental-preference hidden>/);
  assert.match(menu,/<div class="hr-model-menu-group" role="group" aria-label="Card size, width by height in graph slots">/);
  assert.match(menu,/id="spec-summary-button"/);
  assert.match(app,/let modelView = getLocal\(modelViewKey\)==='geometry'\?'geometry':'topology'/);
  assert.match(app,/const enabled=modelView==="geometry";[\s\S]*?querySelectorAll\("\[data-experimental-preference\]"\)\)node.hidden=!enabled/);
  assert.match(app,/modelView=next;saveLocal\(modelViewKey,next\);[\s\S]*?updateExperimentalPreferences\(\)/);
});
