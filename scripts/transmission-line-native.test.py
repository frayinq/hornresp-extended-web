"""Verify actual unfilled line + mass-loaded line solver and stock roundtrip."""
import json, subprocess, sys, tempfile, unittest, zipfile
from pathlib import Path
SOURCE = Path(__file__).resolve().parents[1]
class TransmissionLineNative(unittest.TestCase):
    def test_actual_solver_and_editable_stock_roundtrip(self):
        with tempfile.TemporaryDirectory() as d:
            with zipfile.ZipFile(SOURCE/'solver.zip') as z:z.extractall(d)
            sys.path.insert(0,d)
            try:
                from hr_gui_bridge import _templates,_build,solve_json
                from hornresp import RearAirLoad
                from desktop_exchange import export_stock,import_stock
                from hornresp_math import real_log10
                cases=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""import {catalog} from './solver-catalog.js';import {newWizardRecord} from './editor.js';console.log(JSON.stringify(catalog.templates.filter(t=>t.lineType).map(t=>newWizardRecord(t))));"""],cwd=SOURCE,text=True))
                results=[]
                for state in cases:
                    with self.subTest(id=state['id']):
                        t,r,b=_templates()[state['id']]
                        model=_build(t,r,b,state)
                        self.assertIsInstance(model.rear_chamber,RearAirLoad)
                        self.assertEqual(model.options['entry_station'],2)
                        self.assertEqual(model.options['radiation'],'combined')
                        self.assertEqual(len(model.segments),2 if state['id']=='transmission-line' else 3)
                        if len(model.segments)==3:self.assertLess(model.segments[-1].throat_area_cm2,model.segments[-2].mouth_area_cm2)
                        response=json.loads(solve_json(json.dumps({**state,'displayBand':{'min':10,'max':200}})))
                        self.assertGreater(len(response['freq']),100)
                        self.assertEqual(set(response['charts']),{'power','excursion','impedance','velocity','phase','acoustic-impedance'})
                        results.append(model.at(25).spl)
                        exported=export_stock({'state':state,'name':state['id']})
                        restored=import_stock({'text':exported['text']})
                        self.assertFalse(restored['readOnly'])
                        self.assertEqual(restored['state']['id'],state['id'])
                        self.assertEqual(restored['state']['sections'],state['sections'])
                self.assertEqual(len(results),2)
                self.assertGreater(abs(results[0]-results[1]),1)
            finally:
                sys.path.remove(d)
if __name__=='__main__':unittest.main()
