"""Exercise the exact shipped catalog, converter and acoustic solver together."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

SOURCE = Path(__file__).resolve().parents[1]
MATRIX_JS = r"""
import fs from 'node:fs';
import {newEditorRecord,editorTopologyOptions} from './editor.js';
import {convertTopology} from './topology-switch.js';
const {templates}=JSON.parse(fs.readFileSync(0,'utf8'));
const options=editorTopologyOptions(templates);
const pairs=[];
for(const from of templates)for(const to of templates){
 if(from.id===to.id)continue;
 const state=convertTopology(newEditorRecord(from,'metric'),from,to,newEditorRecord(to,'metric')).record;
 pairs.push({from:from.id,to:to.id,state});
}
const byId=Object.fromEntries(templates.map(t=>[t.id,t]));
const ph=newEditorRecord(byId.ph1,'metric');
ph.values.Eg=12;ph.values.Rg=.25;
const th=convertTopology(ph,byId.ph1,byId.th,newEditorRecord(byId.th,'metric')).record;
th.taps=[2,4];
th.drivers={wiring:'series',rows:[{mount:'single',taps:[2,4]},{mount:'single',taps:[2,3]}]};
th.signal={system:{delayMs:0,filters:[]},independent:true,mounts:{'2':{delayMs:.4,filters:[]}}};
const bp=convertTopology(th,byId.th,byId.bp6s,newEditorRecord(byId.bp6s,'metric')).record;
console.log(JSON.stringify({ids:templates.map(t=>t.id),options:options.map(o=>o.value),allOptionIds:options.flatMap(o=>o.variants),pairs,representative:[ph,th,bp]}));
"""

class TopologySwitchNativeTests(unittest.TestCase):
    def test_all_directed_pairs_and_representative_sweeps(self):
        with tempfile.TemporaryDirectory() as work:
            with zipfile.ZipFile(SOURCE / "solver.zip") as z:
                z.extractall(work)
            sys.path.insert(0, work)
            try:
                from hr_gui_bridge import _templates, _build, catalog_json, solve_json
                raw = subprocess.run(
                    ["node", "--input-type=module", "-e", MATRIX_JS],
                    cwd=SOURCE, input=catalog_json(), text=True,
                    capture_output=True, check=True,
                )
                data = json.loads(raw.stdout)
                self.assertEqual(set(data["ids"]), set(data["allOptionIds"]))
                self.assertEqual(len(data["ids"]), len(data["allOptionIds"]))
                self.assertEqual(len(data["options"]),32)
                self.assertEqual(len(data["pairs"]), len(data["ids"]) * (len(data["ids"]) - 1))
                native = _templates()
                for pair in data["pairs"]:
                    with self.subTest(before=pair["from"], after=pair["to"]):
                        t, r, base = native[pair["to"]]
                        model = _build(t, r, base, pair["state"])
                        model.at(50.)
                for state in data["representative"]:
                    with self.subTest(sweep=state["id"]):
                        result=json.loads(solve_json(json.dumps({**state,"displayBand":{"min":20,"max":90}})))
                        self.assertGreater(len(result["freq"]), 30)
                        self.assertTrue(result["charts"]["power"])
            finally:
                sys.path.remove(work)

if __name__ == "__main__":
    unittest.main()
