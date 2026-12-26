"""From source/, run with a records directory and evidence directory."""
import os,sys,json,threading,functools,http.server,pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve()
out=pathlib.Path(sys.argv[2]);out.mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  # Optional loopback experiment only. No package files go into dist.
  dependency=os.getenv('AVOID_DIR')
  name=path.split('?')[0]
  if dependency:
   if name in ['/lab/index.js','/lab/libavoid.wasm']:return str(pathlib.Path(dependency)/'dist'/pathlib.Path(name).name)
   if name in ['/avoid-adapter.mjs','/avoid-study.mjs']:return str(pathlib.Path('scripts')/pathlib.Path(name).name)
  local=os.getenv('PYODIDE_DIR')
  if local and path.startswith('/vendor/'):
   file=pathlib.Path(local)/pathlib.Path(path.split('?')[0]).name
   if file.is_file():return str(file)
  return super().translate_path(path)
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory='../dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--disable-dev-shm-usage'])
 p=browser.new_page(viewport={'width':1500,'height':960})
 p.on('pageerror',lambda e: print('page error',e))
 p.on('console',lambda e: print(e.text[:140]) if e.type=='error' else None)
 p.set_default_timeout(15000)
 # Exercise the file input fallback for browsers without File System Access.
 p.add_init_script('delete window.showOpenFilePicker')
 if os.getenv('AVOID_DIR'):
  def lab(route):
   original=route.fetch().text()
   # Substitute the test dependency only in this isolated browser context.
   hook="""const {AvoidLib}=await import('/lab/index.js');
await AvoidLib.load('/lab/libavoid.wasm');
const testRouter=(await import('/avoid-adapter.mjs')).avoidAdapter(AvoidLib.getInstance());
"""
   assert 'nativeCabinet:true' in original
   route.fulfill(content_type='text/javascript',body=hook+original.replace('nativeCabinet:true','nativeCabinet:true,portRouter:testRouter'))
  p.route('**/app.js*',lab)
 p.goto('http://127.0.0.1:'+str(server.server_port))
 p.wait_for_selector('#model-options summary')
 def menu(button):
  if not p.locator('#model-options').evaluate('e=>e.open'):p.click('#model-options summary')
  p.click(button)
  p.keyboard.press('Escape')
 menu('#model-geometry')
 if os.getenv('AVOID_DIR'):
  print('Browser study',p.evaluate("""async()=>{const {AvoidLib}=await import('/lab/index.js');return (await import('/avoid-study.mjs')).study(AvoidLib,'/lab/libavoid.wasm')}"""))
 for name in sys.argv[3:]:
  p.get_by_text('File',exact=True).first.click()
  native=name.endswith('.txt')
  with p.expect_file_chooser() as choose:p.get_by_text('Import Hornresp record' if native else 'Open record file',exact=True).first.click()
  choose.value.set_files(pathlib.Path(name).resolve() if native else root/(name+'.hrgui.json'))
  if native:
   name='original'
   p.wait_for_selector('#schematic [data-folded-series-reference]',timeout=45000)
  else:
   p.locator('#record-tabs [aria-selected=true]').filter(has_text=name).first.wait_for()
  p.wait_for_timeout(250)
  print(name,p.locator('[role=tab][aria-selected=true]').all_text_contents(),flush=True)
  for mode in ['compact','acoustic']:
   menu('#model-'+mode)
   pane=p.locator('#system-model-pane')
   print(mode,pane.locator('#schematic svg').first.evaluate('e=>[e.getAttribute("aria-label"),e.dataset.sizeScale,e.dataset.schematicFallback,e.dataset.cabinetGenerator]'),flush=True)
   pane.screenshot(path=out/(name+'-'+mode+'.png'))
  if name=='reflex':
   menu('#model-compact')
   p.click('#model-options summary')
   p.locator('#model-views').screenshot(path=out/'menu.png')
   p.keyboard.press('Escape')
   p.get_by_role('tab',name='Enclosure',exact=True).click()
   field=p.locator('#editor input:visible:has(+ select[data-unit-key$="Lpt"])').first
   for value in [32,35,36,37,40,37,36,35,32]:
    field.fill(str(value))
    field.press('Enter')
    p.wait_for_function('''v=>{const pts=JSON.parse(document.querySelector('#schematic [data-centerline-cm]')?.dataset.centerlineCm||'[]');
      return Math.abs(pts.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-pts[i][0],b[1]-pts[i][1]),0)-v)<1e-6}''',arg=value)
    print('live',value,p.locator('#schematic [data-centerline-cm]').first.get_attribute('data-centerline-cm'))
  if native:
   for fp in ['2x2','1x2','2x1','1x1']:
    menu('[data-model-footprint="'+fp+'"]')
    pane.screenshot(path=out/(name+'-'+fp+'.png'))
    print(fp,pane.locator('#schematic svg').first.evaluate('e=>[e.clientWidth,e.clientHeight,getComputedStyle(e).paddingBottom,e.querySelector("[data-native-lo-cm]").dataset.nativeLoCm]'))
   menu('#model-topology')
   assert p.is_visible('#schematic-topology svg')
   menu('#model-geometry')
   menu('#model-compact')
   assert p.is_visible('#schematic [data-folded-series-reference]')
 browser.close()
