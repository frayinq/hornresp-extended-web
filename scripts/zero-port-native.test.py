"""Exact zero physical port length is an aperture, not a missing port."""
import json, math, sys, tempfile, unittest, zipfile
from pathlib import Path
SOURCE=Path(__file__).resolve().parents[1]
class ZeroPortNative(unittest.TestCase):
    def test_all_direct_ports_are_finite_and_retained(self):
        with tempfile.TemporaryDirectory() as d:
            with zipfile.ZipFile(SOURCE/'solver.zip') as z:z.extractall(d)
            sys.path.insert(0,d)
            try:
                from hr_gui_bridge import _templates,_build,solve_json
                from desktop_exchange import _flat_signature,export_stock,import_stock
                count=0
                for id,(t,r,b) in _templates().items():
                    if t['family']!='direct':continue
                    for param in t['params']:
                        key=param['key']
                        if key!='Lpt' and not(key.startswith('Lp') and key[2:].isdigit()):continue
                        n=key[2:]; k='Kp' if key=='Lpt' else 'Kp'+n
                        for correction in (.732,-1,0):
                            with self.subTest(id=id,key=key,K=correction):
                                s={'id':id,'values':{key:0,k:correction},'sections':{}}
                                m=_build(t,r,b,s)
                                port=m.rear_chamber if key=='Lpt' else m.segments.ports[int(n)-1]
                                self.assertGreater(port.port_area_cm2 if key=='Lpt' else port.area_cm2,0)
                                self.assertEqual(port.port_length_cm if key=='Lpt' else port.length_cm,0)
                                sig=[list(_flat_signature(m.at(f))) for f in (10,25,50,100,250,800,2000)]
                                self.assertTrue(all(math.isfinite(x) for row in sig for x in row))
                                if key=='Lpt':
                                    near=_build(t,r,b,{**s,'values':{**s['values'],key:1e-8}})
                                    reference=[list(_flat_signature(near.at(f))) for f in (10,25,50,100,250,800,2000)]
                                    self.assertLess(max(abs(a-b)/max(1,abs(a),abs(b)) for aa,bb in zip(sig,reference) for a,b in zip(aa,bb)),1e-6)
                        count+=1
                self.assertEqual(count,25)
                for id,key in [('bass-reflex','Lpt'),('bp6s','Lp2')]:
                    t=_templates()[id][0]
                    v={p['key']:p['value'] for p in t['params']};v[key]=0
                    state={'id':id,'values':v,'sections':{}}
                    response=json.loads(solve_json(json.dumps({**state,'displayBand':{'min':10,'max':200}})))
                    self.assertGreater(len(response['freq']),100)
                    # Stock formats do not support custom corrections; their
                    # existing explicit warning/requirement remains unchanged.
                    state['values'].update({p['key']:p['nativeValue'] for p in t['params'] if 'nativeValue' in p})
                    restored=import_stock({'text':export_stock({'state':state,'name':'zero aperture'})['text']})
                    self.assertFalse(restored['readOnly'])
                    self.assertEqual(restored['state']['values'][key],0)
            finally:sys.path.remove(d)
if __name__=='__main__':unittest.main()
