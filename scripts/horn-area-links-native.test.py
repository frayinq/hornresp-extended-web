"""Verify area linking against every native catalog horn and unchanged solver response."""
import json
from pathlib import Path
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
import {supportsSteppedSegments,serialAreaPairs,createHornAreaModel,setAllowSteppedSegments,allowSteppedSegments,normalizeSteppedSegments} from './horn-area-links.js';
const templates=JSON.parse(readFileSync(0,'utf8')).templates, out=[],lines=[];
let pairs=0;
for(const model of templates){
  if(model.lineType){
    for(const unit of ['metric','imperial']){
      const original=newEditorRecord(model,unit),ml=model.lineType==='mass-loaded-transmission-line';
      const areas=original.sections.main.map(r=>[r.a,r.b]);
      assert.equal(allowSteppedSegments(model,original),ml);
      assert.ok(areas.every(([a,b])=>a===b));
      if(ml)assert.ok(areas.at(-1)[0]<areas.at(-2)[0]);
      const reopened=JSON.parse(JSON.stringify(original));normalizeSteppedSegments(model,reopened);
      assert.deepEqual(reopened.sections,original.sections);
      const changed=structuredClone(reopened);setAllowSteppedSegments(model,changed,true);
      const graph=createHornAreaModel(model,changed);const last=changed.sections.main.length-1;
      graph.set(graph.get('main',last,'a'),changed.sections.main[last].a*1.08);
      assert.equal(changed.sections.main[last].a,changed.sections.main[last].b);
      assert.notEqual(changed.sections.main[last].a,original.sections.main[last].a);
      const normalized=structuredClone(changed);assert.ok(setAllowSteppedSegments(model,normalized,false));
      assert.ok(normalized.sections.main.every(r=>r.a===r.b));
      assert.equal(allowSteppedSegments(model,normalized),false);
      lines.push({id:model.id,unit,original,reopened,changed,normalized});
    }
    continue;
  }
  if(!supportsSteppedSegments(model)){assert.equal(model.family,'direct');continue;}
  for(const unit of ['metric','imperial']){
    const smooth=newEditorRecord(model,unit);
    assert.equal(allowSteppedSegments(model,smooth),false);
    const graph=createHornAreaModel(model,smooth);
    const visible=g=>model.sections.map(p=>g.rowsFor(p.group).map(x=>x.node.refs[0]));
    const stepped=structuredClone(smooth);
    setAllowSteppedSegments(model,stepped,true);
    const split=createHornAreaModel(model,stepped);
    assert.deepEqual(visible(graph),visible(split));
    for(const [a,b] of serialAreaPairs(model,smooth)){
      assert.equal(graph.get(a.group,a.index,a.side),graph.get(b.group,b.index,b.side));
      assert.notEqual(split.get(a.group,a.index,a.side),split.get(b.group,b.index,b.side));
      const plan=split.rowsFor(a.group).find(x=>x.node===split.get(a.group,a.index,a.side));
      assert.equal(plan.step,split.get(b.group,b.index,b.side));
      pairs++;
    }
    assert.deepEqual(stepped.sections,smooth.sections);
    const changed=structuredClone(smooth),cg=createHornAreaModel(model,changed);
    const first=serialAreaPairs(model,changed)[0];
    if(first){
      const [a,b]=first,node=cg.get(a.group,a.index,a.side);
      cg.set(node,cg.area(node)*1.07);
      assert.equal(changed.sections[a.group][a.index][a.side],changed.sections[b.group][b.index][b.side]);
    }
    const unequal=structuredClone(smooth);
    let normalized;
    if(first){
      const [a,b]=first;
      unequal.sections[b.group][b.index][b.side]*=1.08;
      const before=JSON.stringify(unequal.sections);normalizeSteppedSegments(model,unequal);
      assert.equal(allowSteppedSegments(model,unequal),true);assert.equal(JSON.stringify(unequal.sections),before);
      normalized=structuredClone(unequal);
      assert.equal(setAllowSteppedSegments(model,normalized,false),true);
      assert.equal(allowSteppedSegments(model,normalized),false);
      const left=unequal.sections[a.group][a.index],right=unequal.sections[b.group][b.index];
      const target=normalized.sections[a.group][a.index][a.side];
      assert.equal(target,normalized.sections[b.group][b.index][b.side]);
      assert.ok(target>=Math.min(left.b,right.a)&&target<=Math.max(left.b,right.a));
      assert.equal(normalized.sections[a.group][a.index].a,left.a);
      assert.equal(normalized.sections[b.group][b.index].b,right.b);
    }
    out.push({id:model.id,unit,smooth,stepped,changed,unequal,normalized,hasPair:!!first});
  }
}
console.log(JSON.stringify({cases:out,lines,types:templates.length,pairs}));
"""
class NativeAreaLinks(unittest.TestCase):
    def test_all_horn_models_preserve_native_geometry_and_response(self):
        with tempfile.TemporaryDirectory() as work:
            with zipfile.ZipFile(ROOT/'solver.zip') as archive:
                archive.extractall(work)
            sys.path.insert(0,work)
            try:
                from hr_gui_bridge import _templates,_build,catalog_json
                from desktop_exchange import _flat_signature
                native=_templates()
                data=json.loads(subprocess.check_output(['node','--input-type=module','-e',JS],cwd=ROOT,input=catalog_json().encode()))
                self.assertEqual(data['types'],39)
                self.assertEqual(len(data['cases']),38)
                self.assertGreaterEqual(data['pairs'],190)
                for c in data['cases']:
                    with self.subTest(id=c['id'],unit=c['unit']):
                        def result(state):
                            model=_build(*native[c['id']],state)
                            return [tuple(_flat_signature(model.at(f))) for f in [25.,50.,90.]]
                        self.assertEqual(result(c['smooth']),result(c['stepped']))
                        if c['hasPair']:
                            self.assertNotEqual(result(c['smooth']),result(c['changed']))
                            self.assertNotEqual(result(c['smooth']),result(c['unequal']))
                            self.assertEqual(len(result(c['normalized'])),3)
                self.assertEqual(len(data['lines']),4)
                for c in data['lines']:
                    with self.subTest(id=c['id'],unit=c['unit']):
                        def line_result(state):
                            model=_build(*native[c['id']],state)
                            return [tuple(_flat_signature(model.at(f))) for f in [25.,50.,90.]]
                        self.assertEqual(line_result(c['original']),line_result(c['reopened']))
                        self.assertNotEqual(line_result(c['original']),line_result(c['changed']))
                        self.assertEqual(len(line_result(c['normalized'])),3)
            finally:
                sys.path.remove(work)
if __name__=='__main__':unittest.main()
