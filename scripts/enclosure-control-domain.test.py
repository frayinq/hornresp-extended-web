"""Run with python scripts/enclosure-control-domain.test.py; exercise the shipped native solver.

Use actual editor defaults and chamber-control transitions rather than synthetic
solver presets. This is a representative audit, not a proof for every numeric
combination or every imported record.
"""
import copy
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
EDITOR_CASES = """
import {newEditorRecord,wizardSetChamber,setHornDuct,usesPairedHornChambers,wizardRearOptions} from './editor.js';
import {readFileSync} from 'node:fs';
const models=JSON.parse(readFileSync(0,'utf8')), out=[];
for(const model of models){
 const fresh=newEditorRecord(model);
 const newState=()=>structuredClone(fresh);
 out.push([model.id,'fresh',fresh]);
 if(!usesPairedHornChambers(model))continue;
 const s=newState();
 wizardSetChamber(model,s,'throat',true);
 out.push([model.id,'throat enabled',structuredClone(s)]);
 s.values.Vtc*=1.25;
 out.push([model.id,'throat Vtc +25%',structuredClone(s)]);
 if(setHornDuct(model,s,'throat',true))out.push([model.id,'front duct',structuredClone(s)]);
 for(const option of wizardRearOptions(model)){
   const s=newState();
   wizardSetChamber(model,s,'rear',option.value);
   out.push([model.id,'rear '+option.value,structuredClone(s)]);
   if(model.mode==='tapped'&&setHornDuct(model,s,'rear',true))out.push([model.id,'rear duct enabled',structuredClone(s)]);
 }
}
console.log(JSON.stringify(out));
"""
with tempfile.TemporaryDirectory() as directory:
    with zipfile.ZipFile(ROOT/'solver.zip') as archive:
        archive.extractall(directory)
    sys.path.insert(0, directory)
    from hr_gui_bridge import _templates, _build
    from desktop_exchange import _flat_signature

    templates = _templates()
    cases = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', EDITOR_CASES], cwd=ROOT,
        input=json.dumps([row[0] for row in templates.values()]).encode()))
    frequencies = (10, 25, 50, 100, 250, 800, 2000)

    def response(state):
        model = _build(*templates[state['id']], state)
        values = [list(_flat_signature(model.at(f))) for f in frequencies]
        assert all(math.isfinite(x) for row in values for x in row), 'non-finite response'
        return values

    class EnclosureControls(unittest.TestCase):
        def test_editor_transition_cases_solve_and_active_throat_volume_matters(self):
            by_template = {}
            for id, transition, state in cases:
                with self.subTest(id=id, transition=transition):
                    actual = response(state)
                    by_template.setdefault(id, {})[transition] = actual
            for id, responses in by_template.items():
                if 'throat Vtc +25%' in responses:
                    with self.subTest(id=id):
                        self.assertNotEqual(responses['throat enabled'], responses['throat Vtc +25%'])
            self.assertEqual(len(by_template), len(templates))

        def test_every_default_horn_section_dimension_perturbation_solves_and_matters(self):
            for id, transition, original in cases:
                if transition != 'fresh':
                    continue
                previous = response(original)
                for group, sections in original['sections'].items():
                    for i, row in enumerate(sections):
                        for key in ('a', 'b', 'l', 'param'):
                            if key not in row:
                                continue
                            changed = copy.deepcopy(original)
                            rows = changed['sections'][group]
                            old = row[key]
                            value = old*1.1 if old else .1
                            rows[i][key] = value
                            if key == 'a' and i and sections[i-1]['b'] == old:
                                rows[i-1]['b'] = value
                            if key == 'b' and i < len(rows)-1 and sections[i+1]['a'] == old:
                                rows[i+1]['a'] = value
                            if row['profile'] == 'Cyl' and key in ('a', 'b'):
                                rows[i]['a'] = rows[i]['b'] = value
                                if i and sections[i-1]['b'] == old:
                                    rows[i-1]['b'] = value
                                if i < len(rows)-1 and sections[i+1]['a'] == old:
                                    rows[i+1]['a'] = value
                            with self.subTest(id=id, group=group, segment=i, param=key):
                                self.assertNotEqual(previous, response(changed))

    if __name__ == '__main__':
        unittest.main()
