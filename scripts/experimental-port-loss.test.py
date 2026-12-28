"""Regression tests against the distributed solver archive, not host imports."""
import json, math, pathlib, sys, tempfile, unittest, zipfile

with tempfile.TemporaryDirectory() as directory:
    with zipfile.ZipFile(pathlib.Path(__file__).resolve().parents[1]/'solver.zip') as z:
        z.extractall(directory)
    sys.path.insert(0,directory)
    from hr_port_flow_loss import port_loss_terms,roundover_entrance_k,RHO
    from hr_gui_bridge import catalog_json,solve_json
    from hr_port_loss_estimate import solve_with_port_loss_json

    def loss(inner=0,outer=0,d=.1,k=1,v=20,a=.02):
        return port_loss_terms(v,40,a,.5,k,hydraulic_diameter_m=d,inner_roundover_m=inner,outer_roundover_m=outer)

    def record(id):
        t=next(t for t in json.loads(catalog_json())['templates'] if t['id']==id)
        return dict(id=id,values={**{p['key']:p['value'] for p in t['params']},'Eg':20},sections={},displayBand={'min':10,'max':100})

    def solve(r): return json.loads(solve_with_port_loss_json(json.dumps(r)))

    class ExperimentalLossTests(unittest.TestCase):
        def test_quadratic_resistance_and_zero_speed(self):
            r=port_loss_terms(10,40,.04,0,2)
            self.assertAlmostEqual(r['addedResistance'],4*RHO*10*2/(3*math.pi*.04))
            self.assertEqual(loss(.03,.03,v=0)['addedResistance'],0)
            self.assertEqual(port_loss_terms(.01,30,.01,1,0,.06)['addedResistance'],0)
        def test_roundover_geometry_and_symmetry(self):
            self.assertEqual(roundover_entrance_k(0,.1),.5)
            self.assertEqual(roundover_entrance_k(.03,.1),.05)
            self.assertGreater(roundover_entrance_k(.03,.5),.05)
            self.assertLess(loss(.03,.03)['endK'],loss(.03,0)['endK'])
            self.assertLess(loss(.03,0)['endK'],loss()['endK'])
            self.assertEqual(loss(.03,0)['addedResistance'],loss(0,.03)['addedResistance'])
            self.assertEqual(loss(.03,.03)['endK'],loss(.06,.06,d=.2)['endK'])
            self.assertEqual(loss(.03,.03,k=0)['endK'],0)
            self.assertEqual(loss(.03,.03)['frictionK'],loss()['frictionK'])
            self.assertAlmostEqual(loss(.03,.03)['endK'],.7)
            self.assertEqual(loss()['endK'],1)
        def test_invalid_roundover(self):
            for bad in (-1,float('nan'),float('inf')):
                with self.subTest(bad=bad),self.assertRaises(ValueError):loss(bad)
        def test_friction_and_bend(self):
            a=port_loss_terms(15,40,.02,.3,0)
            b=port_loss_terms(15,40,.02,.6,0)
            self.assertGreater(a['frictionK'],0)
            self.assertAlmostEqual(2*a['addedResistance'],b['addedResistance'])
            a=port_loss_terms(15,40,.02,1,0,.1)
            b=port_loss_terms(15,40,.02,1,0,.25)
            self.assertGreater(a['bendK'],b['bendK'])
            self.assertGreater(b['bendK'],0)
            self.assertAlmostEqual(a['details']['straightLengthM'],1-.1*math.pi/2)
        def test_response_and_reversibility(self):
            for typ,keys in [('bass-reflex',['Qp']),('bp6s',['Qp1','Qp2'])]:
                with self.subTest(typ=typ):
                    r=record(typ)
                    r['portLossEstimate']={k:dict(enabled=True,lossK=1) for k in keys}
                    a=solve(r)
                    r['portLossEstimate']={k:dict(enabled=True,lossK=1,innerRoundoverCm=3,outerRoundoverCm=3) for k in keys}
                    b=solve(r)
                    for k in keys:
                        x,y=a['portLossEstimates'][k],b['portLossEstimates'][k]
                        self.assertLess(y['endK'],x['endK'])
                        self.assertGreater(y['q'],x['q'])
                    self.assertNotEqual(a['charts'],b['charts'])
                    r['portLossEstimate']={k:dict(enabled=False,lossK=1,innerRoundoverCm=3,outerRoundoverCm=3) for k in keys}
                    self.assertEqual(solve(r),json.loads(solve_json(json.dumps(r))))
                    r['portLossEstimate']={k:dict(enabled=True,lossK=1,innerRoundoverCm=-3) for k in keys}
                    self.assertTrue(all('error' in solve(r)['portLossEstimates'][k] for k in keys))
        def test_maximum_output(self):
            r=record('bass-reflex')
            r['hornrespDriver']={'extra':{'Xmax':12,'Pmax':1000}}
            r['portLossEstimate']={'Qp':dict(enabled=True,lossK=1,innerRoundoverCm=3,outerRoundoverCm=3)}
            r['_portLossMaximumOptions']=dict(enabled=True,xmaxEnabled=True,pmaxEnabled=True,voltageEnabled=True,voltageLimit=100)
            m=solve(r)
            x=next(t for t in m['charts']['excursion'] if t['id']=='driver')['values']
            p=next(t for t in m['charts']['power'] if t['id']=='electrical-watts')['values']
            self.assertLessEqual(max(v for v in x if v is not None),12.00001)
            self.assertLessEqual(max(v for v in p if v is not None),1000.0001)
            self.assertLessEqual(max(v for v in m['portLossMaximum']['driveScale'] if v is not None)*20,100.0001)

    if __name__=='__main__':unittest.main()
