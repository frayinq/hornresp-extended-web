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

import {createHash,webcrypto} from 'node:crypto';
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
function setup({local=true,hashing=true,failZip=false,failRuntime=false}={}){
 const bundle=new Uint8Array([1,2,3,4]);
 const sha=createHash('sha256').update(bundle).digest('hex');
 const calls=[],messages=[],runtime=deferred();let unpacked=0;
 const fakePy={
  unpackArchive(bytes,type,opts){assert.deepEqual(Array.from(bytes),Array.from(bundle));assert.equal(type,'zip');assert.equal(opts.extractDir,'/hornresp');unpacked++;},
  runPython(){},
  pyimport(name){calls.push('import:'+name);return name==='hr_gui_bridge'?{
    catalog_json:()=>JSON.stringify({schemaVersion:1,templates:['live']}),
    solve_json:s=>JSON.stringify({request:JSON.parse(s),response:'actual solver'})
  }:{exchange_json:s=>JSON.stringify({exchange:JSON.parse(s)})};}
 };
 const env={URL,Uint8Array,location:{href:page},self:{postMessage:m=>messages.push(m)},importScripts:x=>calls.push('script:'+x),
  ...(hashing?{crypto:webcrypto}:{}),
  fetch:async(url,opts)=>{
    if(opts.method==='HEAD'){calls.push('probe');return {ok:local,headers:{get:()=>local?'application/wasm':'text/html'}};}
    calls.push('zip');return {ok:!failZip,arrayBuffer:async()=>bundle.buffer};
  },
  loadPyodide:async(opts)=>{calls.push('runtime:'+opts.indexURL);if(failRuntime)throw new Error('runtime failure');await runtime.promise;return fakePy;}
 };
 vm.runInNewContext(code,env);
 return {calls,messages,runtime,sha,unpacked:()=>unpacked,send:(kind,id,payload)=>env.self.onmessage({data:{kind,id,payload}})};
}

test('warmup starts archive fetch and runtime selection before any catalog or solve',async()=>{
 const f=setup();await f.send('warmup');
 assert.deepEqual(f.calls.slice(0,2),['zip','probe']);
 await f.send('catalog',1,{bundleSha256:f.sha});
 assert.deepEqual(JSON.parse(JSON.stringify(f.messages[0])),{id:1,result:{snapshotVerified:true}});
 assert.equal(f.unpacked(),0); // controls can render with verified snapshot during runtime startup
 const solve=f.send('solve',2,{driver:'fixture'});
 f.runtime.resolve();await solve;
 assert.equal(f.unpacked(),1);
 assert.equal(f.messages[1].result.response,'actual solver');
 assert.ok(!f.calls.includes('import:desktop_exchange'));
 await f.send('exchange',3,{test:1});await f.send('exchange',4,{test:2});
 assert.equal(f.calls.filter(c=>c==='import:desktop_exchange').length,1);
 assert.equal(f.calls.filter(c=>c==='zip').length,1);
});

test('stale snapshot and unavailable hashing both request the live Python catalog',async()=>{
 for(const [hashing,stale] of [[true,true],[false,false]]) {
  const f=setup({hashing});await f.send('warmup');
  const catalog=f.send('catalog',1,{bundleSha256:stale?'0'.repeat(64):f.sha});
  f.runtime.resolve();await catalog;
  assert.equal(f.messages[0].result.templates[0],'live');
  assert.equal(f.unpacked(),1);
 }
});

test('parallel startup propagates archive and runtime failures to actual requests',async()=>{
 const zip=setup({failZip:true});await zip.send('warmup');zip.runtime.resolve();
 await zip.send('catalog',1,{bundleSha256:zip.sha});
 assert.match(zip.messages[0].error,/Could not load the Python solver bundle/);
 const runtime=setup({failRuntime:true});await runtime.send('warmup');
 await runtime.send('solve',2,{});
 assert.match(runtime.messages[0].error,/runtime failure/);
});
