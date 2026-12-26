"""Multiple real radiator curves use native output math; old reference stays exact."""
import json, sys, tempfile, unittest, zipfile
from pathlib import Path
from dataclasses import replace

with tempfile.TemporaryDirectory() as root:
    with zipfile.ZipFile(Path(__file__).resolve().parents[1]/'solver.zip') as archive:
        archive.extractall(root)
    sys.path.insert(0,root)
    from hr_gui_bridge import _templates, _build, _solve_model, _outlet_spec, solve_json

    class OutletTests(unittest.TestCase):
        def check_case(self, id, values=None, expected=None):
            state=dict(id=id,values=values or {},displayBand={'min':31,'max':80})
            template,record,base=_templates()[id]
            model=_build(template,record,base,state)
            result=json.loads(solve_json(json.dumps(state)))
            baseline=_solve_model(model,(31,80))
            power=result['charts']['power']
            traces=[t for t in power if t.get('outletRole')]
            self.assertEqual(len(traces),expected)
            # The existing baseline retains its ID, values, and downstream results.
            self.assertEqual(next(t['values'] for t in power if t['id']=='spl'),baseline['charts']['power'][0]['values'])
            for panel in baseline['charts']:
                if panel!='power': self.assertEqual(result['charts'][panel],baseline['charts'][panel])
            for trace in traces:
                mode=trace['outletMode']
                opt={**model.options,'radiation':mode,'spacing_cm':(values or {}).get('spacing',model.options.get('spacing_cm',0)) if mode=='combined' else 0}
                alternate=replace(model, options=opt)
                for i in (0,len(result['freq'])//2,len(result['freq'])-1):
                    self.assertAlmostEqual(trace['values'][i],alternate.at(result['freq'][i]).spl)
                self.assertEqual(trace['defaultVisible'],mode=='combined')
            return traces
        def test_all_multi_outlet_starters(self):
            for id in ('rear-loaded','ch','ch1','ch2','ch3','bp6p','bpa','bpc','dbr','bass-reflex','passive-radiator','unbaffled','flat_baffle','h_frame','u_frame'):
                with self.subTest(id=id): self.check_case(id,expected=3)
            traces=self.check_case('abc',expected=4)
            self.assertEqual([t['label'] for t in traces if t['outletRole']=='individual'],['Driver','Port 1','Port 2'])
        def test_legacy_reference_and_real_spacing(self):
            self.check_case('bp6p',{'radiation':'rear','spacing':45},3)
            self.check_case('abc',{'radiation':'port1','spacing':35},4)
            self.check_case('front-loaded',{'rear_kind':'vented','radiation':'front','spacing':25},3)
        def test_single_and_closed_outlets(self):
            for id in ('sealed','th','front-loaded','bp6s'):
                with self.subTest(id=id): self.check_case(id,expected=0)
            self.check_case('bp6p',{'radiation':'front','Ap2':0},0)
    unittest.main()
