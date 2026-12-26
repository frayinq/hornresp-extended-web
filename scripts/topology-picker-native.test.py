"""Exact native acoustic equivalence, alias export and import regression."""
import json
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
SOURCE=Path(__file__).resolve().parents[1]
JS=r"""
import fs from 'node:fs';
import {newEditorRecord,editorTopologyOptions,editorTopologyOptionValue,wizardEnclosureOptions} from './editor.js';
import {stockExportVariant} from './stock-export-variant.js';
const {templates}=JSON.parse(fs.readFileSync(0,'utf8'));
const states=Object.fromEntries(templates.map(t=>[t.id,newEditorRecord(t,'metric')]));
const pairs=[['th','th1'],['od','od1'],['od','od2'],['sh1','sh2'],['sh1','sh3'],['sh1','sh4'],['ch1','ch2']];
const cases=[];
for(const [a,b] of pairs){const original=structuredClone(states[b]);for(const mode of a==='ch1'?['front','rear','combined']:[null]){const old=structuredClone(original);if(mode)old.values.radiation=mode;cases.push([a,b,{...old,id:a},old]);}}
const exports=[];
const make=(id,target,setup)=>{const r=structuredClone(states[id]);setup(r);for(const p of templates.find(t=>t.id===id).params||[])if(p.portControl)r.values[p.key]=p.nativeValue;const original=structuredClone(r);const mapped=stockExportVariant(r);exports.push({id,target,original,mapped,unchanged:JSON.stringify(r)===JSON.stringify(original)});};
make('th','th1',r=>{r.sections.main=r.sections.main.slice(0,4);r.taps=[2,3]});
make('od','od1',r=>{r.sections.main=r.sections.main.slice(0,3);r.values.entry_station=3});
make('od','od2',r=>{r.sections.main=r.sections.main.slice(0,4);r.values.entry_station=4});
make('sh1','sh4',r=>{r.sections.main=structuredClone(states.sh4.sections.main);r.sections.stub=r.sections.stub.slice(0,1);r.values.stub_station=4});
make('ch1','ch2',r=>{r.sections.front=r.sections.front.slice(0,2);r.sections.rear=r.sections.rear.slice(0,2);r.values.front_entry_station=2;r.values.Vtc=1200;r.values.Atc=500});
const picks=editorTopologyOptions(templates);
console.log(JSON.stringify({cases,exports,ids:templates.map(t=>t.id),choices:picks,selected:templates.map(t=>[t.id,editorTopologyOptionValue(templates,t.id)]),wizard:wizardEnclosureOptions(templates.filter(t=>t.family==='horn'),'horn')}));
"""
class PickerNative(unittest.TestCase):
 def test_native_aliases_and_roundtrip(self):
  with tempfile.TemporaryDirectory() as work:
   with zipfile.ZipFile(SOURCE/'solver.zip') as z:z.extractall(work)
   sys.path.insert(0,work)
   try:
    from hr_gui_bridge import catalog_json,solve_json
    from desktop_exchange import export_stock,import_stock
    d=json.loads(subprocess.run(['node','--input-type=module','-e',JS],cwd=SOURCE,input=catalog_json(),text=True,capture_output=True,check=True).stdout)
    self.assertEqual(len(d['ids']),39)
    self.assertEqual(len(d['choices']),32)
    self.assertEqual(len(d['wizard']),12)
    self.assertEqual(set(x for row in d['choices'] for x in row['variants']),set(d['ids']))
    self.assertTrue(all(any(row['value']==selected and id in row['variants'] for row in d['choices']) for id,selected in d['selected']))
    for a,b,x,y in d['cases']:
     with self.subTest(alias=(a,b),radiation=y['values'].get('radiation')):
      p=json.loads(solve_json(json.dumps({**x,'displayBand':{'min':20,'max':120}})))
      q=json.loads(solve_json(json.dumps({**y,'displayBand':{'min':20,'max':120}})))
      self.assertGreater(len(p['freq']),100)
      self.assertEqual(p,q)
    for item in d['exports']:
     with self.subTest(stock_export=item['target']):
      self.assertTrue(item['unchanged'])
      self.assertEqual(item['mapped']['id'],item['target'])
      result=export_stock({'state':item['mapped'],'filename':'Test design'})
      self.assertTrue(result['text'])
      restored=import_stock({'text':result['text'],'name':'Test design'})
      self.assertEqual(restored['state']['id'],item['target'])
   finally:sys.path.remove(work)
if __name__=='__main__':unittest.main()
