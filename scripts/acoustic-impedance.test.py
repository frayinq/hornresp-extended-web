"""Physical local acoustic impedance and per-driver real electrical power."""
import json
import math
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

with tempfile.TemporaryDirectory() as root:
    with zipfile.ZipFile(Path(__file__).resolve().parents[1] / 'solver.zip') as z:
        z.extractall(root)
    sys.path.insert(0,root)
    from hr_gui_bridge import _templates, _build, solve_json
    from hornresp_preview_acoustic_impedance import ratios

    def state(id='th',**kw):
        return dict(id=id,values={},sections={},displayBand={'min':20,'max':200},**kw)

    def solve(s):
        return json.loads(solve_json(json.dumps(s)))

    def trace(result,station,part):
        return next(t for t in result['charts']['acoustic-impedance']
                    if t['id']==f'acoustic-impedance:{station}:{part}')

    def at(result,station,i):
        return complex(trace(result,station,'resistance')['values'][i],
                       trace(result,station,'reactance')['values'][i])

    class AcousticImpedanceTests(unittest.TestCase):
        def assertComplexClose(self, measured, expected):
            self.assertLessEqual(abs(measured-expected),max(abs(expected)*1e-7,1e-7),
                                 (measured,expected))

        def test_ratio_si_and_undefined(self):
            z=ratios([('1','S1',2+3j,1-2j),('2','S2',0j,5j),('3','S3',1e-16,2j)])
            self.assertComplexClose(z['1'][1],1e5*(1-2j)/(2+3j))
            self.assertIsNone(z['2'][1]);self.assertIsNone(z['3'][1])

        def test_multisegment_native_front_loaded_matches_junction_loads(self):
            s=state('front-loaded')
            s['sections']={'main':[{'profile':'Con','a':200,'b':500,'l':50},
                                   {'profile':'Exp','a':500,'b':1500,'l':75},
                                   {'profile':'Con','a':1500,'b':3200,'l':20}]}
            r=solve(s)
            model=_build(*_templates()[s['id']],s)
            self.assertEqual(len(r['charts']['acoustic-impedance']),8)
            for i,f in enumerate(r['freq']):
                p=model.at(f)
                for j,z in enumerate(p.horn.junction_impedances,1):
                    self.assertComplexClose(at(r,f'S{j}',i),z*1e5)
                self.assertComplexClose(at(r,'S4',i),p.horn.mouth_radiation_impedance*1e5)

        def test_extended_th_native_and_coupled_single_match_at_all_stations(self):
            s=state('th',taps=[3,6]);s['values']={'Vtc':0,'Atc':0,'Vrc':0,'Lrc':0,'rear_kind':'none'}
            a=solve(s)
            b=solve({**s,'drivers':{'wiring':'parallel','rows':[{'mount':'single','taps':[3,6]}]}})
            for x in a['charts']['acoustic-impedance']:
                self.assertNotIn('acoustic-impedance:S1:',x['id'])
                self.assertEqual(x['unit'],'Pa·s/m³')
                y=next(t for t in b['charts']['acoustic-impedance'] if t['id']==x['id'])
                for v,w in zip(x['values'],y['values']):
                    if v is None or w is None:
                        self.assertIsNone(v);self.assertIsNone(w)
                    else:
                        self.assertLessEqual(abs(v-w),max(abs(v)*1e-6,1e-6))

        def test_tapped_distinct_mounts_real_driver_watts_and_signal(self):
            s=state('th',taps=[2,6],drivers={'wiring':'parallel','rows':[
                {'mount':'single','taps':[2,6]},{'mount':'isobaric','coilWiring':'series','taps':[3,7]}]},
                signal={'independent':True,'system':{'delayMs':1,'filters':[{'hz':80,'db':6,'q':1}]},
                        'mounts':{'2':{'delayMs':3}}})
            r=solve(s)
            self.assertEqual(len(r['charts']['acoustic-impedance']),14)
            power={c['id']:c['values'] for c in r['charts']['power']}
            for t,a,b in zip(power['electrical-watts'],power['driver-watts-1'],power['driver-watts-2']):
                self.assertAlmostEqual(t,a+2*b,places=8)

        def test_common_symmetric_power(self):
            s=state('sealed',drivers={'wiring':'parallel','rows':[
                {'mount':'isobaric','coilWiring':'series'},{'mount':'isobaric','coilWiring':'series'}]})
            r=solve(s)
            power={c['id']:c['values'] for c in r['charts']['power']}
            self.assertEqual(r['charts']['acoustic-impedance'],[])
            for t,a,b in zip(power['electrical-watts'],power['driver-watts-1'],power['driver-watts-2']):
                self.assertAlmostEqual(t,2*a+2*b,places=8)

        def test_compound_maps_both_paths_and_stub_cap_unavailable(self):
            c=solve(state('ch'));s=solve(state('sh1'))
            self.assertIn('acoustic-impedance:front-S1:resistance',
                          [t['id'] for t in c['charts']['acoustic-impedance']])
            self.assertIn('acoustic-impedance:rear-S1:reactance',
                          [t['id'] for t in c['charts']['acoustic-impedance']])
            self.assertIn('acoustic-impedance:stub-S2:reactance',
                          [t['id'] for t in s['charts']['acoustic-impedance']])
            self.assertNotIn('acoustic-impedance:stub-S3:reactance',
                            [t['id'] for t in s['charts']['acoustic-impedance']])

    if __name__=='__main__': unittest.main()
