"""Exercise the actual bundled desktop bridge, not a mocked export."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

with tempfile.TemporaryDirectory() as root:
    with zipfile.ZipFile(Path(__file__).resolve().parents[1] / 'solver.zip') as z:
        z.extractall(root)
    sys.path.insert(0, root)
    from desktop_exchange import exchange_json
    from hornresp_record_exchange import parse_record_exchange, export_record_exchange
    from hr_gui_bridge import _templates

    def exchange(kind, **payload):
        return json.loads(exchange_json(json.dumps(dict(kind=kind,payload=payload))))

    class NativeFileAudit(unittest.TestCase):
        def state(self,topology='sealed',**extra):
            return dict(id=topology,values={},sections={},**extra)

        def test_stock_and_akabak_native_roundtrip_and_label(self):
            for topology in ('sealed','bass-reflex'):
                r=exchange('export-stock',state=self.state(topology),name='Synthetic café',filename='Synthetic café')
                self.assertTrue(r['ok'],r.get('error'))
                self.assertEqual(r['suggestedName'],'Synthetic café.txt')
                self.assertIn('Comment = Synthetic café',r['text'])
                self.assertEqual(r['encoding'],'windows-1252')
                loaded=exchange('import-stock',text=r['text'],filename=r['suggestedName'])
                self.assertTrue(loaded['ok'],loaded.get('error'))
                self.assertFalse(loaded['readOnly'])
                self.assertEqual(loaded['state']['id'],topology)
                self.assertEqual(loaded['name'],'Synthetic café')
                script=exchange('export-akabak',state=self.state(topology),name='Synthetic audit')
                self.assertTrue(script['ok'],script.get('error'))
                self.assertEqual(script['suggestedName'],'Synthetic audit.aks')
                self.assertIn('| Synthetic audit',script['text'])
                self.assertIn('Legacy AkAbak 2.1',script['warnings'][0])

        def test_measured_ratings_and_enabled_or_disabled_sle_survive_native_roundtrip(self):
            for flag in (0,1):
                extra=dict(Pmax=800,Xmax=19,rePrime=4.02,Leb=1.69,semiLe=6.01,Ke=.46,Rss=50,SemiInductance=flag)
                s=self.state(hornrespDriver=dict(name='Synthetic driver',extra=extra))
                r=exchange('export-stock',state=s,name='Synthetic audit')
                self.assertTrue(r['ok'],r.get('error'))
                record=parse_record_exchange(r['text'])
                self.assertEqual(float(record.values[46]),800)
                self.assertEqual(float(record.values[47]),19)
                imported=exchange('import-stock',text=r['text'])
                self.assertTrue(imported['ok'],imported.get('error'))
                self.assertFalse(imported['readOnly'])
                self.assertEqual(imported['state']['hornrespDriver']['extra']['SemiInductance'],flag)
                for k,v in extra.items():
                    self.assertAlmostEqual(imported['state']['hornrespDriver']['extra'][k],v)

        def test_missing_rating_is_not_inherited_from_template(self):
            r=exchange('export-stock',state=self.state())
            self.assertTrue(r['ok'],r.get('error'))
            record=parse_record_exchange(r['text'])
            self.assertEqual(float(record.values[46]),0)
            self.assertEqual(float(record.values[47]),0)
            self.assertTrue(any('Unknown driver Pmax and Xmax' in w for w in r['warnings']))
            loaded=exchange('import-stock',text=r['text'])
            self.assertFalse(loaded['readOnly'])
            self.assertNotIn('Pmax',loaded['state'].get('hornrespDriver',{}).get('extra',{}))

        def test_original_stock_readonly_fallback_keeps_native_filter_and_ratings(self):
            _,record,_=_templates()['sealed']
            # A valid original stock active crossover is not currently editable.
            modified=record.with_values({111:'2',71:'1',72:'3',57:'40',59:'100',61:'2',62:'2',46:'650',47:'18'})
            original=export_record_exchange(modified)
            imported=exchange('import-stock',text=original)
            self.assertTrue(imported['ok'],imported.get('error'))
            self.assertTrue(imported['readOnly'])
            self.assertEqual(imported['state']['stockText'],original)
            saved=exchange('export-stock',state=imported['state'])
            self.assertTrue(saved['ok'],saved.get('error'))
            self.assertEqual(parse_record_exchange(saved['text']).fields,modified.fields)

        def test_native_refuses_unrepresentable_geometry_filters_and_custom_port_parameters(self):
            for kind,state in (
                ('export-stock',self.state('th')),
                ('export-stock',self.state(signal={'system':{'delayMs':2}})),
                ('export-stock',dict(id='bass-reflex',values={'Kp':.732},sections={})),
                ('export-akabak',self.state(hornrespDriver={'extra':{'SemiInductance':1,'rePrime':4,'Leb':1,'semiLe':6,'Ke':.5,'Rss':50}})),
                ('import-stock',None)):
                r=exchange(kind,**({'state':state} if state is not None else {'text':'not a record'}))
                self.assertFalse(r['ok'],r)
                self.assertTrue(r['error'])
                self.assertNotIn('text',r)

    if __name__=='__main__':unittest.main()
