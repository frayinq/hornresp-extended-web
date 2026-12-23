"""Run with python scripts/port-options.test.py; test the shipped solver archive."""
import json
from dataclasses import replace
from math import isfinite
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

with tempfile.TemporaryDirectory() as path:
    with zipfile.ZipFile(Path(__file__).resolve().parents[1]/"solver.zip") as z:
        z.extractall(path)
    sys.path.insert(0,path)
    from hr_gui_bridge import _templates, _build, solve_json
    from desktop_exchange import _flat_signature, export_stock, import_stock
    from hornresp_enclosures import enclosure_load
    from hornresp import EnclosureSelection
    from hornresp_port_options import port_treatment
    from hornresp_chambers import port_end_corrections

    def state(id):
        v={}
        if id=='front-loaded':
            v.update(rear_kind='vented',Vrc=30,Lrc=25,Ap=80,Lpt=15)
        if id in ('th','th1'):
            v.update(Vtc=1000,Atc=100,Vrc=10,Lrc=15,rear_kind='closed',Ap1=25,Lp=10,Ap=30,Lpt=15)
        if id=='rear-loaded':
            v.update(Vtc=1000,Atc=100,Ap1=25,Lp=10)
        return {'id':id,'values':v,'sections':{}}

    def model(s):
        return _build(*_templates()[s['id']],s)

    frequencies=(10,25,50,100,250,800,2000)
    def signature(m):
        return [list(_flat_signature(m.at(f))) for f in frequencies]

    class PortTests(unittest.TestCase):
        def test_each_port_changes_the_acoustic_solution(self):
            for id,(t,_,_) in _templates().items():
                s=state(id)
                original=signature(model(s))
                for p in t['params']:
                    if not p.get('portControl'):
                        continue
                    with self.subTest(id=id,parameter=p['key']):
                        changed={**s,'values':{**s['values'],p['key']:2 if p['portControl']=='qp' else 1.6}}
                        actual=signature(model(changed))
                        self.assertTrue(all(isfinite(x) for row in actual for x in row))
                        self.assertNotEqual(original,actual)

        def test_blank_options_preserve_native_defaults(self):
            for id,(t,_,_) in _templates().items():
                s=state(id)
                defaults={p['key']:p['nativeValue'] for p in t['params'] if p.get('portControl')}
                with self.subTest(id=id):
                    self.assertEqual(signature(model(s)),signature(model({**s,'values':{**s['values'],**defaults}})))

        def test_fresh_port_defaults_are_numeric_and_import_keeps_native_solver(self):
            for id,(t,_,_) in _templates().items():
                for p in t['params']:
                    if p.get('portControl')=='qp':
                        self.assertEqual(p['value'],80)
                        self.assertEqual(p['nativeValue'],0)
                    elif p.get('portControl')=='k':
                        self.assertEqual(p['value'],.732)
                        self.assertEqual(p['nativeValue'],-1)
            s=state('bass-reflex')
            fresh={**s,'values':{'Qp':80,'Kp':.732}}
            self.assertNotEqual(signature(model(s)),signature(model(fresh)))
            source=Path(path)/'analysis/recovery/dat/examples/bass-reflex-loudspeaker.txt'
            imported=import_stock({'text':source.read_text(),'name':'Stock reflex'})
            self.assertFalse(imported['readOnly'])
            self.assertEqual(imported['state']['values']['Qp'],0)
            self.assertEqual(imported['state']['values']['Kp'],-1)

        def test_k_is_total_diameter_correction_and_qp_adds_loss(self):
            area=100
            rad,_=port_end_corrections(area,2,True)
            a,r,scale=port_treatment(area,20,4,100,.8,[50],radiation_length=rad)
            self.assertAlmostEqual(a+scale*rad,.8*2*(area/3.141592653589793)**.5)
            _,r2,_=port_treatment(area,20,4,10,.8,[50],radiation_length=rad)
            self.assertAlmostEqual(r2/r,10)
            a,r,scale=port_treatment(area,20,4,0,0,[50],radiation_length=rad)
            self.assertEqual((a,r,scale),(0,0,0))

        def test_box_port_losses_are_passive(self):
            for id,(t,_,_) in _templates().items():
                s=state(id)
                s['values'].update({p['key']:3 for p in t['params'] if p.get('portControl')=='qp'})
                m=model(s)
                e=m.segments
                if not isinstance(e,EnclosureSelection):
                    continue
                e=replace(e,chambers=tuple(replace(c,leakage_resistance=0) for c in e.chambers))
                for f in frequencies:
                    z=enclosure_load(f,e.mode,e.chambers,e.ports,driver_area_cm2=m.driver.area_cm2,space_factor=m.options['space_factor'])
                    out=sum(r.radiation_impedance.real*abs(r.volume_velocity_ratio)**2 for r in z.radiators)
                    with self.subTest(id=id,f=f):
                        self.assertGreaterEqual(z.input_impedance.real+1e-9,out)

        def test_port_options_are_not_silently_exported_as_stock(self):
            s=state('bass-reflex')
            self.assertTrue(export_stock({'state':s})['text'])
            s['values']['Qp']=12
            with self.assertRaisesRegex(ValueError,'cannot preserve custom port Qp or K'):
                export_stock({'state':s})

        def test_full_gui_curves_include_custom_ports(self):
            s=state('bp8p')
            s['values'].update(Qp1=12,Kp1=.8,Qp2=20,Kp3=0)
            s['displayBand']={'min':10,'max':200}
            out=json.loads(solve_json(json.dumps(s)))
            self.assertGreater(len(out['freq']),30)
            self.assertTrue(out['charts']['velocity'])

    unittest.main()
