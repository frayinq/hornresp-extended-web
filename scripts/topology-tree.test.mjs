import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildTopologyTree,initialTopologyExpansion,filterTopologyTree,visibleTopologyNodes,readTopologyExpansionPreferences,rememberTopologyExpansion,TOPOLOGY_EXPANSION_KEY} from '../topology-tree.js';
import {editorTopologyOptions,editorTopologyOptionValue} from '../editor.js';
const known=['front-loaded','rear-loaded','th','th1','od','od1','od2','transmission-line','mass-loaded-transmission-line','sh1','sh2','sh3','sh4','ch','ch1','ch2','ch3','ph1','ph2','ph3','ph4','sealed','bass-reflex','passive-radiator','bp4','bp6s','bp6p','bp8s','bp8p','bpa','bpb','bpc','dbr','abc','unbaffled','infinite_baffle','flat_baffle','h_frame','u_frame'];
const options=editorTopologyOptions(known.map(id=>({id,label:id})));
const leaves=tree=>tree.flatMap(f=>f.fixed?f.children:f.children.flatMap(g=>g.children));
test('tree keeps all 32 choices and all 39 native alias IDs; active family first',()=>{
 assert.equal(options.length,32);
 for(const id of known){
   const selected=editorTopologyOptionValue(known.map(id=>({id,label:id})),id),tree=buildTopologyTree(options,id);
   assert.equal(leaves(tree).length,32);
   assert.deepEqual(new Set(leaves(tree).flatMap(x=>x.option.variants)),new Set(known));
   const leaf=leaves(tree).find(x=>x.value===selected),active=tree[0];
   assert.equal(active.family,leaf.family);
   assert.ok(initialTopologyExpansion(tree,id).has(active.key));
   assert.ok(initialTopologyExpansion(tree,id).has(leaf.parent));
   assert.ok(visibleTopologyNodes(tree,initialTopologyExpansion(tree,id)).some(x=>x.key===leaf.key));
 }
});
test('family and subgroup expansions independent; collapsed siblings do not expose leaves',()=>{
 const tree=buildTopologyTree(options,'bp6s'),open=initialTopologyExpansion(tree,'bp6s');
 assert.deepEqual(tree.map(f=>f.family),['D','H']);
 const initial=visibleTopologyNodes(tree,open);assert.ok(initial.some(n=>n.value==='bp6s'));assert.ok(!initial.some(n=>n.value==='th'));
 const horn=tree[1];open.add(horn.key);open.add(horn.children[0].key);
 const both=visibleTopologyNodes(tree,open);assert.ok(both.some(n=>n.value==='th'));assert.ok(both.some(n=>n.value==='bp6s'));
 open.delete(tree[0].key);assert.ok(!visibleTopologyNodes(tree,open).some(n=>n.value==='bp6s'));assert.ok(visibleTopologyNodes(tree,open).some(n=>n.value==='th'));
});
test('case-insensitive code/name/native aliases search collapses unmatched groups and exposes all hits',()=>{
 const tree=buildTopologyTree(options,'bp6s');
 assert.deepEqual(leaves(filterTopologyTree(tree,'TH1')).map(x=>x.value),['th']);
 assert.deepEqual(leaves(filterTopologyTree(tree,'bp6p')).map(x=>x.value),['bp6p']);
 assert.deepEqual(leaves(filterTopologyTree(tree,'Paraflex upper')).map(x=>x.value),['ph4']);
 assert.deepEqual(leaves(filterTopologyTree(tree,'sealed rear')).map(x=>x.value),['bpb']);
 assert.deepEqual(leaves(filterTopologyTree(tree,'BPCX')).map(x=>x.value),['bpa']);
 assert.deepEqual(leaves(filterTopologyTree(tree,'BPVR')).map(x=>x.value),['bpc']);
 assert.deepEqual(options.filter(x=>["bpa","bpb","bpc"].includes(x.value)).map(x=>x.code),["BPA","BPB","BPC"]);
 assert.equal(filterTopologyTree(tree,'no such enclosure').length,0);
 const found=filterTopologyTree(tree,'horn');
 assert.ok(visibleTopologyNodes(found,new Set(),{searching:true}).some(n=>n.value==='th'));
});
test('initial defaults: selected family first and selected path open; only specified groups default expanded',()=>{
 const tree=buildTopologyTree(options,'bp6s'),open=initialTopologyExpansion(tree,'bp6s');
 assert.equal(tree[0].family,'D');assert.ok(open.has('family/D'));assert.ok(!open.has('family/H'));
 const groupNames=tree[0].children.filter(g=>open.has(g.key)).map(g=>g.label);
 assert.deepEqual(groupNames,['Sealed, ported and passive radiator boxes','4th-order bandpass','6th-order bandpass']);
 // Opening the Horn family for the first time exposes its default group only.
 open.add('family/H');
 assert.ok(visibleTopologyNodes(tree,open).some(n=>n.value==='th'));
 assert.ok(!visibleTopologyNodes(tree,open).some(n=>n.value==='ph1'));
 const ph=buildTopologyTree(options,'ph4'),phOpen=initialTopologyExpansion(ph,'ph4');
 assert.equal(ph[0].family,'H');assert.ok(phOpen.has('group/H/Horn layouts'));assert.ok(phOpen.has('group/H/Paraflex horns'));
 assert.ok(visibleTopologyNodes(ph,phOpen).some(n=>n.value==='ph4'));
});
test('persist explicit group and family toggles; force current path visible without changing stored preferences',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
 rememberTopologyExpansion('family/D',false,storage);
 rememberTopologyExpansion('family/H',true,storage);
 rememberTopologyExpansion('group/D/6th-order bandpass',false,storage);
 rememberTopologyExpansion('group/D/Other bandpass layouts',true,storage);
 const stored=readTopologyExpansionPreferences(storage);
 assert.deepEqual(stored,{'family/D':false,'family/H':true,'group/D/6th-order bandpass':false,'group/D/Other bandpass layouts':true});
 const direct=buildTopologyTree(options,'bp6s'),open=initialTopologyExpansion(direct,'bp6s',stored);
 assert.ok(open.has('family/D'));assert.ok(open.has('family/H'));
 assert.ok(open.has('group/D/6th-order bandpass'));assert.ok(open.has('group/D/Other bandpass layouts'));
 assert.deepEqual(readTopologyExpansionPreferences(storage),stored);
 // Selection override is not persistent. When a horn is active, the previously
 // manually collapsed direct family and sixth-order group remain collapsed.
 const horn=buildTopologyTree(options,'th'),other=initialTopologyExpansion(horn,'th',readTopologyExpansionPreferences(storage));
 assert.ok(!other.has('family/D'));assert.ok(!other.has('group/D/6th-order bandpass'));assert.ok(other.has('group/D/Other bandpass layouts'));
 const filtered=filterTopologyTree(horn,'bp6p');
 assert.ok(visibleTopologyNodes(filtered,other,{searching:true}).some(n=>n.value==='bp6p'));
 assert.deepEqual(readTopologyExpansionPreferences(storage),stored);
 assert.equal(values.has(TOPOLOGY_EXPANSION_KEY),true);
});
test('corrupt/unknown expansion storage is ignored, and native solver IDs never enter saved preference keys',()=>{
 const storage={getItem:()=>JSON.stringify({'family/H':'bad','leaf/th':true,'group/D/4th-order bandpass':false,'bad':true}),setItem(){}};
 assert.deepEqual(readTopologyExpansionPreferences(storage),{'group/D/4th-order bandpass':false});
 const tree=buildTopologyTree(options,'th1'),open=initialTopologyExpansion(tree,'th1',readTopologyExpansionPreferences(storage));
 assert.ok(open.has('family/H'));assert.ok(open.has('group/H/Horn layouts'));assert.ok(!open.has('group/D/4th-order bandpass'));
});

test('optional acoustic-order grouping retains every option and never invents the order of complex layouts',async()=>{
 const {readTopologyGrouping,setTopologyGrouping,TOPOLOGY_GROUPING_KEY}=await import('../topology-tree.js');
 const order=buildTopologyTree(options,'bp6s','order'),original=buildTopologyTree(options,'bp6s'),flatten=x=>leaves(x).map(v=>v.value).sort();
 assert.deepEqual(flatten(order),flatten(original));
 const direct=order[0];assert.equal(direct.family,'D');
 assert.equal(direct.children[0].label,'2nd-order');assert.ok(direct.children[1].children.some(x=>x.value==='bass-reflex'));assert.ok(direct.children[1].children.some(x=>x.value==='bp4'));
 assert.ok(direct.children.find(x=>x.label==='Other bandpass layouts').children.some(x=>x.value==='bpa'));
 assert.deepEqual(flatten(buildTopologyTree(options,'bp6s','family')),flatten(original));
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 assert.equal(readTopologyGrouping(storage),'layout');setTopologyGrouping('order',storage);assert.equal(readTopologyGrouping(storage),'order');assert.equal(map.get(TOPOLOGY_GROUPING_KEY),'order');
});

test("existing-record family headings are fixed, complete, searchable and never create an All layouts branch",()=>{
 for(const current of known){
  const tree=buildTopologyTree(options,current,"family");
  assert.deepEqual(tree.map(f=>f.label),["Direct radiators","Segmented layouts"]);
  assert.ok(tree.every(f=>f.kind==="family"&&f.fixed&&f.children.every(n=>n.kind==="leaf"&&n.parent===f.key)));
  assert.equal(leaves(tree).length,32);
  const oldCollapsed={"family/H":false,"family/D":false,"group/H/All layouts":false,"group/D/All layouts":false};
  const open=initialTopologyExpansion(tree,current,oldCollapsed);
  assert.equal(open.size,0);
  assert.equal(visibleTopologyNodes(tree,open).length,32);
  assert.ok(visibleTopologyNodes(tree,new Set()).every(n=>n.kind==="leaf"));
  assert.ok(visibleTopologyNodes(tree,open).some(n=>n.option.variants.includes(current)));
 }
 const tree=buildTopologyTree(options,"bp6s","family");
 assert.deepEqual(leaves(filterTopologyTree(tree,"th1")).map(x=>x.value),["th"]);
 assert.equal(filterTopologyTree(tree,"Direct radiators")[0].label,"Direct radiators");
 assert.ok(leaves(filterTopologyTree(tree,"bp6")).some(n=>n.value==="bp6s"));
 assert.equal(filterTopologyTree(tree,"no such enclosure").length,0);
});
