"""Verify the shipped solver's advanced voice coil and Hornresp compatibility."""
from pathlib import Path
import json,sys,tempfile,unittest,zipfile

ROOT=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as td:
    zipfile.ZipFile(ROOT/"solver.zip").extractall(td)
    sys.path.insert(0,td)
    from hr_gui_bridge import solve_json
    from desktop_exchange import export_stock,import_stock
    text=(ROOT/"bundled-drivers.js").read_text(encoding="utf-8")
    drivers=json.loads(text[text.index("["):text.rindex("]")+1])
    driver=next(x["driver"] for x in drivers if x["name"].startswith("Dayton MX15 D2"))
    state=dict(id="sealed",values=driver["values"],hornrespDriver=driver["hornrespDriver"],
               displayBand={"min":10,"max":2000})
    def solve(s):return json.loads(solve_json(json.dumps(s)))
    def z(r):return next(t["values"][-1] for t in r["charts"]["impedance"] if t["id"]=="impedance")
    class SemiInductanceTests(unittest.TestCase):
        def test_advanced_circuit_changes_impedance(self):
            self.assertGreater(abs(z(solve(state))-z(solve({**state,"hornrespDriver":None}))),.1)
        def test_native_hornresp_roundtrip(self):
            e=export_stock({"state":state,"filename":"Semi-test.txt"})
            i=import_stock({"text":e["text"],"name":"Semi-test.txt"})
            self.assertFalse(i["readOnly"])
            self.assertEqual(i["state"]["hornrespDriver"]["extra"]["SemiInductance"],1)
            self.assertAlmostEqual(z(solve(state)),z(solve({**i["state"],"displayBand":state["displayBand"]})),places=8)
        def test_multiple_mounts_keep_advanced_coil_and_power_samples(self):
            a=solve({**state,"drivers":{"wiring":"parallel","rows":[{"mount":"single"},{"mount":"single"}]}})
            self.assertEqual(len(a["charts"]["excursion"]),2)
            self.assertIn("driver-watts-1",[t["id"] for t in a["charts"]["power"]])
    unittest.main()
