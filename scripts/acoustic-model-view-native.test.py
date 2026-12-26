from pathlib import Path
import json, subprocess, sys, tempfile, unittest, zipfile
ROOT=Path(__file__).resolve().parents[1]
JS="""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newEditorRecord} from './editor.js';
import {renderSchematic} from './visuals.js';
class E{
 constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.dataset={};this.classList={add(){}};}
 setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}removeAttribute(k){delete this.attrs[k]}
 append(...n){this.children.push(...n)}replaceChildren(...n){this.children=n}
}
const flatten=e=>[e,...e.children.flatMap(flatten)];
globalThis.document={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t)};
const catalog=JSON.parse(readFileSync(0,'utf8'));let count=0,parts=0,segments=0,networks=0,links=0;
for(const template of catalog.templates){
 const state=newEditorRecord(template),before=JSON.stringify(state);
 for(const units of ['metric','imperial']){
  const container=new E('div');renderSchematic(container,state,template,units,{acousticView:true,autoLayout:true,compactCabinet:true});
  const nodes=flatten(container),svg=nodes.find(x=>x.tag==='svg');
  assert.ok(svg,template.id);assert.equal(svg.attrs['data-acoustic-view'],'true');
  assert.equal(JSON.stringify(state),before);assert.doesNotMatch(JSON.stringify(svg),/NaN|Infinity|undefined/);
  const scale=+svg.attrs['data-size-scale'];assert.ok(scale>0);
  for(const n of nodes.filter(x=>x.attrs['data-path-group'])){
    const group=(state.sections||{})[n.attrs['data-path-group']];
    const actual=group.reduce((s,p)=>s+(+p.l||0),0);
    assert.ok(Math.abs(actual-+n.attrs['data-path-length-cm'])<1e-6);assert.equal(n.attrs['data-fold-count'],'0');segments++;
  }
  for(const n of nodes.filter(x=>x.attrs['data-acoustic-component'])){
    assert.ok(Math.abs(+n.attrs.width/scale-+n.attrs['data-model-depth-cm'])<1e-6);
    assert.ok(Math.abs(Math.PI*(+n.attrs.height/scale/2)**2-+n.attrs['data-model-area-cm2'])<1e-6);
    if(n.attrs['data-model-volume-l'])assert.ok(Math.abs(+n.attrs['data-model-volume-l']*1000-(+n.attrs['data-model-area-cm2'])*(+n.attrs['data-model-depth-cm']))<1e-6);parts++;
  }
  if(svg.attrs['data-network-layout']==='true'){
    networks++;
    assert.ok(nodes.some(n=>n.attrs['data-acoustic-from']));
    links+=nodes.filter(n=>n.attrs['data-acoustic-from']).length;
  }else if(template.family==='horn'){
    assert.ok(nodes.some(n=>n.attrs['data-acoustic-junction']),template.id+' has connected horn sources');
  }
  assert.ok(!nodes.some(n=>(n.className||'').includes('hr-schematic-fit-warning')));
  count++;
 }
}
console.log(JSON.stringify({count,parts,segments,networks,links}));
"""
class AcousticView(unittest.TestCase):
 def test_all_native_catalog_views(self):
    with tempfile.TemporaryDirectory() as work:
      with zipfile.ZipFile(ROOT/'solver.zip') as archive: archive.extractall(work)
      sys.path.insert(0,work)
      try:
        from hr_gui_bridge import catalog_json
        result=json.loads(subprocess.check_output(['node','--input-type=module','-e',JS],cwd=ROOT,input=catalog_json().encode()))
        print(result)
        self.assertEqual(result['count'],78)
        self.assertGreater(result['parts'],0)
        self.assertGreater(result['segments'],0)
        self.assertGreaterEqual(result['networks'],20)
      finally:sys.path.remove(work)
if __name__=='__main__':unittest.main()
