import {readFileSync,writeFileSync} from 'node:fs';
import {catalog} from '../solver-catalog.js';
import {renderSchematic} from '../visuals.js';
import {previewLockedChambers,chamberModeKeys} from '../chamber-depth-mode.js';
import {readProjectFile} from '../project-file.js';
import assert from 'node:assert/strict';
class E{
 constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.classList={add(){}}}
 setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}removeAttribute(k){delete this.attrs[k]}
 append(...n){this.children.push(...n)}replaceChildren(...n){this.children=n}appendChild(n){this.append(n);return n}
 querySelectorAll(selector){return flatten(this).filter(n=>selector.split(",").some(s=>{const [tag,cl]=s.split(".");return (!tag||n.tag===tag)&&(!cl||(n.attrs.class||n.className||"").split(/\s+/).includes(cl))}))}
 querySelector(s){return this.querySelectorAll(s)[0]??null}
}
const flatten=n=>typeof n==="string"?[]:[n,...n.children.flatMap(flatten)];
const doc={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t),createTextNode:t=>t};
globalThis.document=doc;
const dir=process.argv[2],read=name=>readFileSync(dir+'/'+name,'utf8');
const results=[],native=JSON.parse(read('native.json'));
for(const {id,name,expected} of JSON.parse(read('cases.json'))){
 const {record}=readProjectFile(read(name+'.hrgui.json')),before=JSON.stringify(record);
 const t=catalog.templates.find(t=>t.id===id),locks=previewLockedChambers(record,t),auto=locks.length<Math.max(1,chamberModeKeys(t).length);
 const row={name,id,native:native[name],expected};
 try{
  let prior;
  for(const free of [false,true,false]){
   const root=new E('div');
   renderSchematic(root,record,t,'metric',{nativeCabinet:true,layoutKey:name,acousticView:free&&t.family==='horn',freeLayout:free&&t.family==='direct',
    compactFallback:!free,compactRouting:true,autoLayout:auto,previewDepthLocks:locks,preferInternalPorts:auto,preferDriverDistance:true,optimizeSeriesRail:auto,showEndSections:false});
   const nodes=flatten(root),svg=nodes.find(n=>n.tag==='svg'),a=svg.attrs;
   assert.equal(JSON.stringify(record),before);
   assert.doesNotMatch(JSON.stringify(svg),/NaN|Infinity|undefined/);
   const scale=+a['data-size-scale'],fallback=a['data-schematic-fallback'];
   const placement=fallback||a['data-placement']||(free?'unfolded':'illustrative');
   const port=nodes.find(n=>n.attrs['data-component']==='rearport')?.attrs;
   row[free?'free':'compact']=placement+(port?(port['data-external-port']?' external':' bends '+(port['data-bends']??0)):'');
   if(t.family==='direct'){
    assert.ok(scale>0||a['data-schematic-not-to-scale']==='true');
    if(fallback)assert.ok(nodes.some(n=>n.tag==='summary'));
    if(prior)assert.equal(a['data-size-scale'],prior['data-size-scale']);
    if(!free&&prior)assert.deepEqual(a,prior);
    if(!free)prior=a;
    if(name.startsWith('terminal-gap-'))assert.ok(nodes.some(n=>n.attrs['data-acoustic-component']==='port2'&&n.attrs['data-reference-aperture-plane']==='true'));
    if(name==='motor-5')assert.ok(fallback);
    if(name==='ttl')assert.equal(a['data-folded-series-reference'],'true');
    for(const n of nodes){
     const x=n.attrs,k=x['data-acoustic-component']||x['data-component'];
     if(!k)continue;
     if(x['data-centerline-cm']){
      const pts=JSON.parse(x['data-centerline-cm']);
      const length=pts.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-pts[i][0],b[1]-pts[i][1]),0);
      const key=k==='rearport'?'Lpt':k.replace('port','Lp').replace('chamber','Lc');
      assert.ok(Math.abs(length-record.values[key])<1e-6,key);
     }
     if(x['data-volume-litres'])assert.equal(+x['data-volume-litres'],record.values[k==='rearchamber'?'Vrc':k.replace('chamber','Vc')]);
    }
   }else if(free)assert.ok(scale>0);
   else assert.ok(!scale||a['aria-label'].includes('scale'));
  }
  row.check='pass';
 }catch(e){row.check='FAIL';console.error(name,e.message.slice(0,160));}
 results.push(row);
 console.log(name,row.compact,row.free,row.check);
}
const header=['name','id','native','compact','free','check','expected'];
writeFileSync(dir+'/matrix.csv',[header,...results.map(r=>header.map(k=>r[k]))].map(a=>a.map(x=>JSON.stringify(x??'')).join(',')).join('\n')+'\n');
if(results.some(r=>r.check!=='pass'||r.native!=='pass'))process.exitCode=1;
