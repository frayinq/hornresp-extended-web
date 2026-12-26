"""Run the bundled solver directly on each portable project."""
import json,sys,zipfile,tempfile,pathlib
out=pathlib.Path(sys.argv[1])
with tempfile.TemporaryDirectory() as d:
 with zipfile.ZipFile(pathlib.Path(__file__).resolve().parents[1]/'solver.zip') as z:z.extractall(d)
 sys.path.insert(0,d)
 from hr_gui_bridge import solve_json
 results={}
 for case in json.loads((out/'cases.json').read_text()):
  name=case['name']
  try:
   data=json.loads((out/(name+'.hrgui.json')).read_text())
   response=json.loads(solve_json(json.dumps(data['record'])))
   if not results:print(list(response)[:12])
   results[name]='pass' if not response.get('error') else response['error']
  except Exception as e: results[name]=str(e)
  if results[name]!='pass':print(name,results[name])
 (out/'native.json').write_text(json.dumps(results,indent=2))
 print(len(results),'records')
