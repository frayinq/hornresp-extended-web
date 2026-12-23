"""Check revision and profile isolation for release and preview staging."""
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec
from tempfile import TemporaryDirectory
from unittest.mock import patch
import json
import unittest

spec=spec_from_file_location("stage_pages",Path(__file__).with_name("stage-pages.py"))
stage_pages=module_from_spec(spec)
spec.loader.exec_module(stage_pages)

class StagePagesTests(unittest.TestCase):
    def test_release_and_previews_use_actual_revision(self):
        with TemporaryDirectory() as work:
            source=Path(work)/"source"
            source.mkdir()
            old="0f262d1db28bbf17"
            commit="a"*40
            (source/"index.html").write_text(f'<title>Hornresp Preview</title><body><script src="app.js?v={old}"></script></body>')
            (source/"app.js").write_text('const key="hornresp.preview.settings";')
            (source/"revision.json").write_text(json.dumps({"revision":old}))
            (source/"solver.zip").write_bytes(b"fixture")
            for branch in ("main","fray","aaron"):
                dest=Path(work)/branch
                with patch.object(stage_pages.subprocess,"check_output",return_value=commit+"\n"):
                    stage_pages.stage(branch,source,dest)
                index=(dest/"index.html").read_text()
                self.assertIn(commit[:16],index)
                self.assertEqual(json.loads((dest/"revision.json").read_text()),{"revision":commit[:16]})
                self.assertEqual(json.loads((dest/"build-info.json").read_text()),{"branch":branch,"commit":commit})
                self.assertEqual("Branch preview" in index,branch!="main")
                key=(dest/"app.js").read_text()
                self.assertIn(f'"preview.{branch}.hornresp.preview.settings"' if branch!="main" else '"hornresp.preview.settings"',key)

if __name__=="__main__":unittest.main()
