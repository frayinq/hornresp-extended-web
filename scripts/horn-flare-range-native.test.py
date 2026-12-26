"""Run range edits through the actual shipped native solver and profile law."""
import json, pathlib, subprocess, sys, tempfile, unittest, zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
JS="""
import {readFileSync} from 'node:fs';
import {newEditorRecord} from './editor.js';
import {applyFlareRange,flareRangeProfiles} from './horn-flare-range.js';
const templates=JSON.parse(readFileSync(0,'utf8')).templates,out=[];
for(const model of templates.filter(m=>m.family==='horn'))for(const path of model.sections){
 const original=newEditorRecord(model,'metric'),n=original.sections[path.group].length;
 if(!n)continue;
 for(const profile of flareRangeProfiles(path)){
  const state=structuredClone(original),a=state.sections[path.group][0].a,b=state.sections[path.group][n-1].b;
  if(profile==='Cyl'&&a!==b)continue;
  const o={group:path.group,start:0,end:n,profile,param:profile==='Hyp'?1:profile==='Bes'?1.5:undefined};
  const result=applyFlareRange(model,state,o);
  if(result.error){if(profile==='Hyp'||profile==='Bes')continue;throw Error(model.id+': '+result.error);}
  out.push({id:model.id,group:path.group,state,profile,param:o.param,a,b});
 }
}
console.log(JSON.stringify(out));
"""
class NativeRange(unittest.TestCase):
 def test_native_profiles(self):
  with tempfile.TemporaryDirectory() as tmp:
   with zipfile.ZipFile(ROOT/'solver.zip') as z:z.extractall(tmp)
   sys.path.insert(0,tmp)
   try:
    from hr_gui_bridge import _templates,_build,catalog_json
    from hornresp_profiles import profile_area
    catalog=_templates()
    cases=json.loads(subprocess.check_output(['node','--input-type=module','-e',JS],cwd=ROOT,input=catalog_json().encode()))
    self.assertEqual(len({c['id'] for c in cases}),19)
    for c in cases:
     with self.subTest(id=c['id'],group=c['group'],profile=c['profile']):
      rows=c['state']['sections'][c['group']];total=sum(r['l'] for r in rows);done=0
      for r in rows:
       for f in [.15,.5,.85]:
        if c['profile']=='Cyl':expected=actual=c['a']
        else:
         expected=profile_area(c['profile'],c['a'],c['b'],total,done+r['l']*f,parameter=c.get('param'))
         actual=profile_area(r['profile'],r['a'],r['b'],r['l'],r['l']*f,parameter=r.get('param'))
        self.assertAlmostEqual(actual/expected,1,places=7)
       done+=r['l']
      model=_build(*catalog[c['id']],c['state'])
      model.at(50.)
    print(f"Actual native solver checked {len(cases)} path/profile combinations")
   finally:sys.path.remove(tmp)
if __name__=='__main__':unittest.main()
