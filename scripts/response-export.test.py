"""Verify real V/I phase is exposed alongside impedance magnitude."""
import cmath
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
    sys.path.insert(0, root)
    from hr_gui_bridge import _templates, _build, solve_json

    class ImpedanceExportTests(unittest.TestCase):
        def state(self, id, **kw):
            return dict(id=id,values={},sections={},displayBand={'min':20,'max':200},**kw)

        def test_native_matches_complex_impedance(self):
            for topology in ('sealed','th'):
                state=self.state(topology)
                result=json.loads(solve_json(json.dumps(state)))
                model=_build(*_templates()[topology],state)
                trace=result['charts']['impedance'][0]
                for i,f in enumerate(result['freq']):
                    driver=model.at(f).main_driver
                    z=driver.input_electrical_impedance if driver.input_electrical_impedance is not None else driver.system_electrical_impedance
                    self.assertAlmostEqual(trace['phaseValues'][i],math.degrees(cmath.phase(z)))
                    self.assertAlmostEqual(trace['values'][i],abs(z))

        def test_multi_mounts_include_phase_for_each_curve(self):
            for topology in ('sealed','th'):
                state=self.state(topology,drivers={'wiring':'parallel','rows':[{'mount':'single'},{'mount':'single'}]})
                result=json.loads(solve_json(json.dumps(state)))
                traces=result['charts']['impedance']
                self.assertEqual(len(traces),3)
                for trace in traces:
                    self.assertEqual(len(trace['phaseValues']),len(result['freq']))
                    self.assertTrue(any(abs(v)>1 for v in trace['phaseValues'] if v is not None))

    if __name__=='__main__':unittest.main()
