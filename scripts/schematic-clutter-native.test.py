"""Project-wide visual clutter regression against every native catalog preset."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
import unittest
import zipfile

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
const catalog=JSON.parse(readFileSync(0,'utf8')), summary={models:0,cases:0,warnings:0,interfaces:0};
const routine=/assumed (?:internal|chamber|width)|equivalent circular chamber|series bandpass:|auto layout:|auto depth enabled:|illustrative not to scale/i;
for(const template of catalog.templates){
 const state=newEditorRecord(template),before=JSON.stringify(state);summary.models++;
 for(const autoLayout of [false,true])for(const compactCabinet of [false,true]){
  const container=new E('div');renderSchematic(container,state,template,'metric',{autoLayout,compactCabinet});
  const nodes=flatten(container),svg=nodes.find(x=>x.tag==='svg');
  assert.ok(svg,template.id);assert.equal(JSON.stringify(state),before);
  assert.equal(nodes.filter(n=>n.className==='hr-schematic-model-note').length,0,template.id+' no routine visible notes');
  for(const n of nodes.filter(n=>n.tag==='text'||n.tag==='p'&&n.className!=='hr-schematic-readout-path')){
   assert.doesNotMatch(n.textContent||'',routine,template.id+' no routine content');
  }
  for(const end of nodes.filter(n=>n.attrs['data-chamber-end-section'])){
   const label=end.children.find(n=>n.tag==='text'),tip=end.children.find(n=>n.tag==='title');
   assert.match(label.textContent,/^C[1-9]$/,template.id+' component label');
   assert.match(tip.textContent,/^C[1-9] · .+ × .+$/,template.id+' concise dimension tooltip');
   assert.ok(+end.attrs['data-section-scale']>0);summary.interfaces++;
  }
  for(const warning of nodes.filter(n=>(n.className||'').split(' ').includes('hr-schematic-fit-warning'))){
   assert.match(warning.textContent,/^No clear 2D fit[.:]|^Driver size estimated;/,template.id+' actionable warning');
   summary.warnings++;
  }
  summary.cases++;
 }
}
console.log(JSON.stringify(summary));
"""
class SchematicClutter(unittest.TestCase):
    def test_all_native_templates_keep_schematic_copy_minimal(self):
        with tempfile.TemporaryDirectory() as work:
            with zipfile.ZipFile(ROOT/'solver.zip') as archive:
                archive.extractall(work)
            sys.path.insert(0,work)
            try:
                from hr_gui_bridge import catalog_json
                result=json.loads(subprocess.check_output(['node','--input-type=module','-e',JS],cwd=ROOT,input=catalog_json().encode()))
                self.assertEqual(result['models'],39)
                self.assertEqual(result['cases'],156)
                self.assertGreater(result['warnings'],0)
                self.assertGreater(result['interfaces'],0)
                print("Native schematic clutter:",result)
            finally:
                sys.path.remove(work)
if __name__=='__main__':unittest.main()
