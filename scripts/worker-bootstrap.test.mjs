import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const code=fs.readFileSync(new URL('../solver-worker.js', import.meta.url),'utf8');
const page='https://frayinq.github.io/hornresp-extended-web/solver-worker.js?v=test';
for(const local of [true,false])test(local?'uses the vendored runtime when present':'uses the version-pinned runtime for GitHub Pages',async()=>{
 const imports=[];
 let indexURL;
 const messages=[];
 const fakePy={
  unpackArchive(bytes,type,opts){assert.equal(type,'zip');assert.equal(opts.extractDir,'/hornresp');},
  runPython(){},
  pyimport(name){return name==='hr_gui_bridge'?{catalog_json:()=>JSON.stringify({templates:['demo']})}:{};}
 };
 const env={URL,Uint8Array,location:{href:page},self:{postMessage:m=>messages.push(m)},importScripts:x=>imports.push(x),
  fetch:async(url,opts)=>{
    if(opts.method==='HEAD')return {ok:local,headers:{get:()=>local?'application/wasm':'text/html'}};
    assert.equal(String(url),'https://frayinq.github.io/hornresp-extended-web/solver.zip?v=test');
    return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};
  },
  loadPyodide:async(opts)=>{indexURL=opts.indexURL;return fakePy;}
 };
 vm.runInNewContext(code,env);
 await env.self.onmessage({data:{kind:'catalog',id:4}});
 assert.equal(imports.length,1);
 assert.equal(indexURL,local?'https://frayinq.github.io/hornresp-extended-web/vendor/':'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/');
 assert.equal(messages[0].id,4);
 assert.equal(messages[0].result.templates[0],'demo');
});
