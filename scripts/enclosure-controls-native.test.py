"""Exercise presentation-only Basic/Advanced classification against exact native catalog."""
import json, subprocess, sys, tempfile, unittest, zipfile
from pathlib import Path
SOURCE=Path(__file__).resolve().parents[1]
JS=r"""
import fs from 'node:fs';
import {newEditorRecord,enclosureParamVisible} from './editor.js';
import {enclosureControlShown,enclosureControlSpec, isAdvancedEnclosureParam} from './enclosure-controls.js';
const {templates}=JSON.parse(fs.readFileSync(0,'utf8'));
const results=[];
for(const t of templates){
 const state=newEditorRecord(t),before=JSON.stringify(state);
 const params=t.params.filter(p=>['geometry','chambers','radiation'].includes(p.group));
 const basic=[],advanced=[];
 for(const p of params){
  if(!isAdvancedEnclosureParam(p) && !enclosureControlShown(p,state.values,false))throw Error(t.id+': lost essential '+p.key);
  if(!enclosureControlShown(p,state.values,true))throw Error(t.id+': lost advanced '+p.key);
  (enclosureControlShown(p,state.values,false)?basic:advanced).push(p.key);
  const spec=enclosureControlSpec(p);if(spec.key!==p.key||spec.unit!==p.unit||spec.value!==p.value)throw Error(t.id+': changed spec '+p.key);
 }
 if(before!==JSON.stringify(state))throw Error(t.id+': changed state');
 results.push({id:t.id,basic,advanced,count:params.length});
}
console.log(JSON.stringify(results));
"""
class NativeEnclosureControlTests(unittest.TestCase):
    def test_exact_37_model_catalog_coverage(self):
        with tempfile.TemporaryDirectory() as work:
            with zipfile.ZipFile(SOURCE/'solver.zip') as z:z.extractall(work)
            sys.path.insert(0,work)
            try:
                from hr_gui_bridge import catalog_json
                raw=subprocess.run(['node','--input-type=module','-e',JS],cwd=SOURCE,input=catalog_json(),text=True,capture_output=True,check=True)
                results=json.loads(raw.stdout)
                self.assertEqual(len(results),37)
                self.assertEqual(sum(r['count'] for r in results),382)
                self.assertTrue(all(len(r['basic'])+len(r['advanced'])==r['count'] for r in results))
                for r in results:
                    if r['id'] in ('bp4','bp6s','bp6p'):self.assertIn('Lo1',r['advanced'])
                    if r['id']=='bpb':self.assertIn('Ap3',r['basic']);self.assertNotIn('Ap2',r['basic'])
                    if r['id']=='passive-radiator':self.assertIn('Rmp',r['basic'])
            finally:sys.path.remove(work)
if __name__=='__main__':unittest.main()
