import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GRAPH_ROW_HEIGHTS_KEY,normalizeGraphRowHeights,readGraphRowHeights,writeGraphRowHeights,graphRowLayout,graphRowDisplayHeight} from '../graph-row-heights.js';
test('row size settings are independent, bounded and layout-specific',()=>{
 const map=new Map([['hornresp.preview.visible-graphs.v1','["power"]']]);
 const storage={getItem:key=>map.get(key),setItem:(key,value)=>map.set(key,value)};
 assert.deepEqual(readGraphRowHeights(storage),{});
 const saved=writeGraphRowHeights(storage,{'grid-2:1':320.6,'grid-2:2':402,'stack-1:2':900,'grid-3:4':2000,invalid:999,'grid-2:9':12});
 assert.deepEqual(saved,{'grid-2:1':321,'grid-2:2':402,'stack-1:2':900,'grid-3:4':1400,'grid-2:9':150});
 assert.deepEqual(readGraphRowHeights(storage),saved);
 assert.equal(map.get('hornresp.preview.visible-graphs.v1'),'["power"]');
 map.set(GRAPH_ROW_HEIGHTS_KEY,'bad');assert.deepEqual(readGraphRowHeights(storage),{});
 assert.deepEqual(normalizeGraphRowHeights({'grid-2:0':200,'grid-2:1':NaN,'grid-4:1':400,'stack-1:17':1000}),{});
});
test('ordered graph row assignments handle hidden graphs, model footprints, and column changes',()=>{
 const ids=['power','excursion','impedance','velocity','group-delay'];
 const shape=rows=>rows.map(r=>[r.key,r.model,r.graphs]);
 assert.deepEqual(shape(graphRowLayout(ids,true,'1x1',2)),[
 ['grid-2:1',true,['power']],['grid-2:2',false,['excursion','impedance']],['grid-2:3',false,['velocity','group-delay']]]);
 assert.deepEqual(shape(graphRowLayout(ids,true,'1x2',2)),[
 ['grid-2:1',true,['power']],['grid-2:2',true,['excursion']],['grid-2:3',false,['impedance','velocity']],['grid-2:4',false,['group-delay']]]);
 assert.deepEqual(shape(graphRowLayout(ids,false,'1x1',3)),[
 ['grid-3:1',false,['power','excursion','impedance']],['grid-3:2',false,['velocity','group-delay']]]);
 assert.deepEqual(shape(graphRowLayout(['velocity','power'],true,'2x1',1,'stack')),[
 ['stack-1:1',true,[]],['stack-1:2',false,['velocity']],['stack-1:3',false,['power']]]);
});
test('all footprints and graph counts retain every graph exactly once',()=>{
 for(const cols of [1,2,3])for(const footprint of ['1x1','2x1','1x2','2x2'])for(const model of [true,false])for(let n=0;n<11;n++){
  const ids=Array.from({length:n},(_,i)=>String(i));const rows=graphRowLayout(ids,model,footprint,cols);
  assert.deepEqual(rows.flatMap(r=>r.graphs),ids);assert.equal(new Set(rows.map(r=>r.key)).size,rows.length);
 }
});
test('row-height reset is separate from visibility, order and axis reset',async()=>{
 const [visuals,settings,css]=await Promise.all(['visuals.js','graph-settings.js','visuals.css'].map(f=>readFile(new URL('../'+f,import.meta.url),'utf8')));
 assert.match(visuals,/resetRowHeights:rowHeights\?/);assert.match(settings,/Reset row heights/);
 assert.match(settings,/Keep current axis limits/);assert.match(css,/touch-action:none/);
});

test('power response defaults to twice the original natural row height while other rows grow 1.5× only when it is visible; explicit row sizes win',()=>{
 const layout=graphRowLayout(['power','excursion','impedance','velocity'],true,'1x1',2);
 assert.deepEqual(layout.map((row,i)=>graphRowDisplayHeight(row,[216,210,240][i],150)),[432,315,360]);
 assert.equal(graphRowDisplayHeight(layout[0],216,150,{'grid-2:1':300}),300);
 const reordered=graphRowLayout(['excursion','impedance','power','velocity'],true,'1x1',2);
 assert.deepEqual(reordered.map(row=>graphRowDisplayHeight(row,210,150)),[315,420,315]);
 const hidden=graphRowLayout(['excursion','impedance'],true,'1x1',2);
 assert.deepEqual(hidden.map(row=>graphRowDisplayHeight(row,210,150)),[315,315]);
 const stack=graphRowLayout(['excursion','power'],true,'1x1',1,'stack');
 assert.deepEqual(stack.map(row=>graphRowDisplayHeight(row,220,150)),[220,330,440]);
 assert.equal(graphRowDisplayHeight(stack[2],220,150,{'stack-1:3':200}),200);
 // Reset removes the explicit entry, not the default power-specific multiplier.
 assert.equal(graphRowDisplayHeight(stack[2],220,150,{}),440);
});

test('graph redraw restores the scroll offset after synchronous layout clamping',async()=>{
 const {withGraphScrollPosition}=await import('../graph-row-heights.js');
 const doc={};
 const page={ownerDocument:doc,scrollTop:50,scrollLeft:2,parentElement:null,isConnected:true};
 doc.scrollingElement=page;
 const workspace={ownerDocument:doc,scrollTop:2323,scrollLeft:4,parentElement:page,isConnected:true};
 const result=withGraphScrollPosition(workspace,()=>{workspace.scrollTop=0;workspace.scrollLeft=0;page.scrollTop=0;return 'changed';});
 assert.equal(result,'changed');
 assert.equal(workspace.scrollTop,2323);assert.equal(workspace.scrollLeft,4);
 assert.equal(page.scrollTop,50);assert.equal(page.scrollLeft,2);
});
