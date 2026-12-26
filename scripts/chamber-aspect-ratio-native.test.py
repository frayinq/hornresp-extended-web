"""Native chamber ratio changes only the existing dimension and keeps volume."""
import json, subprocess, tempfile, unittest, zipfile, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
JS=r"""
import assert from 'node:assert/strict';import fs from 'node:fs';
import {newEditorRecord,enclosureInputSpec,enclosureValueProblem,wizardSetChamber} from './editor.js';
import {chamberVolumeKey,nativeChamberSize,chamberRatioEdit} from './chamber-aspect-ratio.js';
const templates=JSON.parse(fs.readFileSync(0,'utf8')).templates,cases=[];
for(const t of templates)for(const units of ['metric','imperial']){
 const starter=newEditorRecord(t,units),starterSnapshot=JSON.stringify(starter);
 for(const p0 of t.params){
  const k=p0.key;if(!chamberVolumeKey(k))continue;
  const original=structuredClone(starter);
  if(k==="Atc"&&!nativeChamberSize(k,original.values))wizardSetChamber(t,original,"throat",true,units);
  if(k==="Lrc"&&original.values.rear_kind==="none")wizardSetChamber(t,original,"rear","closed",units);
  const snapshot=JSON.stringify(original),g=nativeChamberSize(k,original.values);if(!g)continue;
  const p=enclosureInputSpec(t,original,p0),validate=v=>enclosureValueProblem(t,original,p,v);
  const same=chamberRatioEdit(k,original.values,g.ratio,p,validate);
  assert.equal(same.value,original.values[k],t.id+' no drift '+k);
  const next=[1.05,.95,1.01,.99].map(f=>chamberRatioEdit(k,original.values,g.ratio*f,p,validate)).find(r=>!r.error&&r.value!==original.values[k]);
  assert.ok(next,t.id+' valid ratio change '+k);
  const edited=structuredClone(original);edited.values[k]=next.value;
  assert.equal(edited.values[g.volumeKey],original.values[g.volumeKey]);
  const changed=Object.keys(edited.values).filter(key=>edited.values[key]!==original.values[key]);assert.deepEqual(changed,[k]);
  cases.push({id:t.id,units,key:k,original,edited});
  assert.equal(JSON.stringify(original),snapshot,t.id+' view no mutation');
 }
 assert.equal(JSON.stringify(starter),starterSnapshot,t.id+' starter no mutation');
}
console.log(JSON.stringify({count:templates.length,cases}));
"""
class NativeChamberRatioTests(unittest.TestCase):
    def test_real_catalog_valid_native_geometry_and_solver(self):
        with tempfile.TemporaryDirectory() as work:
            with zipfile.ZipFile(ROOT/'solver.zip') as z:z.extractall(work)
            sys.path.insert(0,work)
            try:
                from hr_gui_bridge import _templates,_build,catalog_json
                native=_templates()
                data=json.loads(subprocess.check_output(['node','--input-type=module','-e',JS],cwd=ROOT,input=catalog_json().encode()))
                self.assertEqual(data['count'],39)
                self.assertEqual(len(data['cases']),112)
                self.assertIn('Atc',{c['key'] for c in data['cases']})
                self.assertIn('Lrc',{c['key'] for c in data['cases']})
                self.assertIn('Lc3',{c['key'] for c in data['cases']})
                for c in data['cases']:
                    with self.subTest(id=c['id'],key=c['key'],units=c['units']):
                        _build(*native[c['id']],c['original']).at(50.)
                        _build(*native[c['id']],c['edited']).at(50.)
                print('Native chamber ratio cases:',len(data['cases']))
            finally:sys.path.remove(work)
if __name__=='__main__':unittest.main()
