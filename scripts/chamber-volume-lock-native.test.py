"""Verify fixed aspect ratio volume edits against every applicable native model."""
import json,subprocess,tempfile,unittest,zipfile,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
JS=r"""
import assert from 'node:assert/strict';import fs from 'node:fs';
import {newEditorRecord,enclosureInputSpec,enclosureValueProblem,wizardSetChamber} from './editor.js';
import {chamberVolumeKey,nativeChamberSize,chamberVolumeResize} from './chamber-aspect-ratio.js';
const templates=JSON.parse(fs.readFileSync(0,'utf8')).templates,cases=[];
for(const t of templates)for(const units of ['metric','imperial']){
 const starter=newEditorRecord(t,units),snapshot=JSON.stringify(starter);
 for(const dim of t.params){
  const k=dim.key,volume=chamberVolumeKey(k);if(!volume)continue;
  const original=structuredClone(starter);
  if(k==='Atc'&&!nativeChamberSize(k,original.values))wizardSetChamber(t,original,'throat',true,units);
  if(k==='Lrc'&&original.values.rear_kind==='none')wizardSetChamber(t,original,'rear','closed',units);
  const g=nativeChamberSize(k,original.values);if(!g)continue;
  const p=t.params.find(p=>p.key===volume),spec=enclosureInputSpec(t,original,dim);
  for(const factor of [.8,1.2]){
   const v=original.values[volume]*factor;
   const result=chamberVolumeResize(volume,original.values,v,spec,next=>{
    const shadow={...original,values:next};return enclosureValueProblem(t,shadow,p,v)||enclosureValueProblem(t,shadow,dim,next[k]);
   });
   assert.ok(!result.error,t.id+' '+k+': '+result.error);
   const edited=structuredClone(original);Object.assign(edited.values,result.values);
   const h=nativeChamberSize(k,edited.values);
   assert.ok(Math.abs(h.ratio/g.ratio-1)<1e-10);
   assert.ok(Math.abs(h.depth/g.depth-Math.cbrt(factor))<1e-10);
   assert.ok(Math.abs(h.diameter/g.diameter-Math.cbrt(factor))<1e-10);
   assert.deepEqual(Object.keys(edited.values).filter(key=>edited.values[key]!==original.values[key]).sort(),[volume,k].sort());
   cases.push({id:t.id,units,key:k,original,edited});
  }
 }
 assert.equal(JSON.stringify(starter),snapshot,t.id+' starter no mutation');
}
console.log(JSON.stringify({count:templates.length,cases}));
"""
class NativeVolumeLock(unittest.TestCase):
 def test_native_geometry_and_solver(self):
  with tempfile.TemporaryDirectory() as work:
   with zipfile.ZipFile(ROOT/'solver.zip') as z:z.extractall(work)
   sys.path.insert(0,work)
   try:
    from hr_gui_bridge import _templates,_build,catalog_json
    native=_templates()
    data=json.loads(subprocess.check_output(['node','--input-type=module','-e',JS],cwd=ROOT,input=catalog_json().encode()))
    self.assertEqual(data['count'],37)
    self.assertEqual(len(data['cases']),224)
    for c in data['cases']:
     with self.subTest(id=c['id'],key=c['key'],units=c['units']):
      _build(*native[c['id']],c['original']).at(50.)
      _build(*native[c['id']],c['edited']).at(50.)
    print('Native volume-lock growth/shrink cases:',len(data['cases']))
   finally:sys.path.remove(work)
if __name__=='__main__':unittest.main()
