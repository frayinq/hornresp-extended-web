import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSchematic} from '../visuals.js';
class Element{
  constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.classList={add(){}};}
  setAttribute(k,v){this.attrs[k]=String(v);}
  removeAttribute(k){delete this.attrs[k];}
  append(...n){this.children.push(...n);}
  replaceChildren(...n){this.children=n;}
}
const flatten=n=>[n,...n.children.flatMap(flatten)];
function render(template,state){
  const container=new Element("div");
  const before=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)};
  try{renderSchematic(container,state,template,"metric");}
  finally{globalThis.document=before;}
  const picture=flatten(container).find(x=>x.tag==="svg");
  assert.ok(picture);
  assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(picture)));
  return {picture,nodes:flatten(picture)};
}
const sections=[
  {profile:'Con',a:350,b:500,l:25},
  {profile:'Con',a:500,b:650,l:140},
  {profile:'Exp',a:650,b:900,l:140},
  {profile:'Con',a:900,b:1200,l:25}
];
const tappTemplate={id:"th",label:"Tapped horn",family:"horn",mode:"tapped",params:[{key:"Vtc",unit:"cm3",value:0},{key:"Atc",unit:"cm2",value:0}],sections:[{group:"main",label:"Main",items:sections}],taps:[2,4]};
test("optional tapped chambers form visible actual station connections, with exact dimensional metadata and no fake cabinet scale",()=>{
  for(const taps of [[2,4],[2,3]]){
    const {picture,nodes}=render(tappTemplate,{values:{Sd:731.1,Vtc:5000,Atc:150,Vrc:60,Lrc:30,Ap:100,Lpt:20,rear_kind:"vented"},sections:{main:sections},taps,hornrespDriver:{dimensionsCm:{diameter:38.1,depth:17}}});
    assert.equal(picture.attrs["data-size-scale"],undefined);
    const driver=nodes.find(n=>n.attrs["data-horn-driver"]==="1");
    assert.equal(driver.attrs["data-tap-front"],String(taps[0]));
    assert.equal(driver.attrs["data-tap-rear"],String(taps[1]));
    assert.equal(driver.attrs['data-unassembled'],'true');
    assert.equal(driver.attrs['data-illustrative-mount'],'true');
    for(const tap of taps){
      const sectionPlane=nodes.find(n=>n.attrs["data-illustrative-station"]===String(tap));
      const length=sections.slice(0,tap-1).reduce((a,p)=>a+p.l,0);
      assert.ok(Math.abs(+sectionPlane.attrs["data-actual-distance-cm"]-length)<1e-7);
    }
    const rear=nodes.find(n=>n.attrs["data-acoustic-component"]==="rearchamber");
    assert.ok(rear);assert.equal(+rear.attrs["data-model-depth-cm"],30);
    assert.equal(+rear.attrs["data-model-volume-l"],60);
    const rearport=nodes.find(n=>n.attrs["data-acoustic-component"]==="rearport");
    assert.ok(rearport);assert.equal(+rearport.attrs["data-model-depth-cm"],20);
    assert.equal(+rearport.attrs["data-model-area-cm2"],100);
    const altered=render(tappTemplate,{values:{Sd:731.1,Vtc:5000,Atc:150,Vrc:75,Lrc:35,Ap:120,Lpt:25,rear_kind:"vented"},sections:{main:sections},taps,hornrespDriver:{dimensionsCm:{diameter:38.1,depth:17}}});
    assert.notEqual(altered.nodes.find(n=>n.attrs["data-acoustic-component"]==="rearchamber").attrs.points,rear.attrs.points);
    assert.notEqual(altered.nodes.find(n=>n.attrs["data-acoustic-component"]==="rearport").attrs.points,rearport.attrs.points);
  }
});
test("multiple driver mounts each connect their own selected station pair",()=>{
  const {nodes}=render(tappTemplate,{values:{Sd:731.1},sections:{main:sections},taps:[2,4],drivers:{wiring:"parallel",rows:[{mount:"single",taps:[2,4]},{mount:"isobaric",taps:[3,5],coilWiring:"series"}]}});
  assert.deepEqual(nodes.filter(n=>n.attrs["data-horn-driver"]).map(n=>[n.attrs["data-tap-front"],n.attrs["data-tap-rear"]]),[["2","4"],["3","5"]]);
  assert.equal(nodes.filter(n=>n.attrs["data-connected-station"]).length,4);
  assert.equal(nodes.filter(n=>n.attrs["data-driver-art"]).length,2);
});

test("a verified shared-baffle tapped horn mounts one real cone on opposite acoustic faces, without route lines or isolated dots",()=>{
  const {nodes}=render(tappTemplate,{values:{Sd:731.1,xmax:30,rear_kind:"none"},sections:{main:sections},taps:[2,4],hornrespDriver:{dimensionsCm:{diameter:36.6,depth:16}}});
  const driver=nodes.find(n=>n.attrs["data-shared-baffle-mount"]==="true");
  assert.ok(driver);
  assert.equal(driver.attrs["data-front-station"],"2");
  assert.equal(driver.attrs["data-rear-station"],"4");
  const baffle=nodes.filter(n=>n.attrs["data-shared-wall"]==="true");
  assert.equal(baffle.length,2);
  assert.equal(baffle[0].attrs.y1,baffle[1].attrs.y1);
  assert.ok(+baffle[0].attrs.x2<+baffle[1].attrs.x1);
  assert.equal(nodes.filter(n=>n.attrs["data-connected-station"]).length,0);
  assert.equal(nodes.filter(n=>n.attrs.class==="hr-fold-aperture").length,0);
  // Every label is attached to the exact station plane; centered or shifted
  // labels need no line. A displaced label may use one restrained leader.
  for(const j of [1,2,3,4,5]){
    const plane=nodes.find(n=>n.attrs["data-station"]===String(j));
    const label=nodes.find(n=>n.attrs["data-station-label"]===String(j));
    assert.ok(plane&&label);
    assert.ok(Math.abs(+label.attrs["data-plane-mid-x"]-(+plane.attrs.x1+ +plane.attrs.x2)/2)<.001);
    assert.ok(Math.abs(+label.attrs["data-plane-mid-y"]-(+plane.attrs.y1+ +plane.attrs.y2)/2)<.001);
    if(label.attrs["data-label-placement"]==="center"){
      assert.equal(label.attrs.x,label.attrs["data-plane-mid-x"]);
      assert.equal(label.attrs.y,label.attrs["data-plane-mid-y"]);
    }else if(label.attrs["data-label-placement"]==="on-plane"){
      const vx=+plane.attrs.x1-+plane.attrs.x2,vy=+plane.attrs.y1-+plane.attrs.y2;
      const wx=+label.attrs.x-+plane.attrs.x1,wy=+label.attrs.y-+plane.attrs.y1;
      assert.ok(Math.abs(vx*wy-vy*wx)<.02);
    }
  }
  assert.equal(nodes.filter(n=>n.attrs.class==="hr-station-tick").length,0);
});
test("an impossible mounting depth is a labelled illustrative connection, never an apparent verified cabinet",()=>{
  const {nodes}=render(tappTemplate,{values:{Sd:731.1,rear_kind:"none"},sections:{main:sections},taps:[2,4],hornrespDriver:{dimensionsCm:{diameter:36.6,depth:100}}});
  assert.equal(nodes.filter(n=>n.attrs["data-shared-baffle-mount"]).length,0);
  assert.equal(nodes.filter(n=>n.attrs["data-unassembled"]).length,1);
  assert.equal(nodes.filter(n=>n.attrs["data-tapped-cutaway"]).length,1);
  assert.equal(nodes.filter(n=>n.attrs["data-size-scale"]).length,0);
  assert.equal(nodes.filter(n=>n.attrs["data-connected-station"]).length,0);
});


test("short adjacent taps remain visibly connected; the same record with a longer tap interval may genuinely fit",()=>{
 const p=[{profile:'Con',a:350,b:500,l:25},{profile:'Con',a:500,b:650,l:15},{profile:'Con',a:650,b:900,l:140},{profile:'Con',a:900,b:1200,l:25}];
 const state={values:{Sd:731.1,xmax:30,rear_kind:"none"},hornrespDriver:{dimensionsCm:{diameter:36.6,depth:16}}};
 for(const [id,count,taps] of [["th1",3,[2,3]],["th",4,[2,3]],["th",4,[2,4]]]){
  const {picture,nodes}=render({...tappTemplate,id},{...state,taps,sections:{main:p.slice(0,count)}});
  if(taps[1]===3){
   assert.ok(nodes.find(n=>n.attrs["data-tapped-cutaway"]==="true"));
   assert.ok(nodes.some(n=>n.attrs["data-illustrative-mount"]==="true"&&n.attrs["data-tap-front"]==="2"&&n.attrs["data-tap-rear"]==="3"));
   assert.equal(nodes.filter(n=>n.attrs["data-illustrative-shared-wall"]).length,2);
   assert.equal(nodes.filter(n=>n.attrs["data-shared-baffle-mount"]).length,0);
   assert.equal(picture.attrs["data-size-scale"],undefined);
   assert.ok(picture.attrs["aria-label"].includes("not to scale"));
   assert.equal(nodes.filter(n=>n.attrs["data-station-annotation"]).length,count+1);
   assert.equal(nodes.filter(n=>n.attrs["data-station-label"]).length,count+1);
   assert.deepEqual(nodes.filter(n=>n.attrs["data-tap-face"]).map(n=>n.attrs["data-tap-face"]),["front","rear"]);
   assert.deepEqual(nodes.filter(n=>n.attrs["data-illustrative-station"]).map(n=>Number(n.attrs["data-actual-distance-cm"])),count===3?[0,25,40,180]:[0,25,40,180,205]);
  }else{
   assert.ok(nodes.some(n=>n.attrs["data-shared-baffle-mount"]==="true"&&n.attrs["data-rear-station"]==="4"));
   assert.ok(Number(picture.attrs["data-size-scale"])>0);
   assert.ok(!nodes.some(n=>n.attrs["data-tapped-cutaway"]));
  }
 }
});

test('all valid interior tap pairs in three-, four- and seven-segment horns reconstruct the shared source and actual passage geometry',()=>{
 for(const count of [3,4,7]){
  const p=Array.from({length:count},(_,i)=>({profile:i%2?'Exp':'Con',a:300+i*110,b:410+i*110,l:18+i*12}));
  const template={...tappTemplate,id:count===3?'th1':'th',sections:[{group:'main',label:'Main',items:p}]};
  const snapshots=[];
  for(let a=2;a<count;a++)for(let b=a+1;b<=count;b++){
   const state={values:{Sd:731.1,xmax:30,rear_kind:'none'},sections:{main:p},taps:[a,b],hornrespDriver:{dimensionsCm:{diameter:36.6,depth:16}}};
   const old=JSON.stringify(state),{picture,nodes}=render(template,state);assert.equal(JSON.stringify(state),old);
   const source=nodes.find(n=>n.attrs['data-horn-driver']==='1');assert.ok(source);assert.equal(+source.attrs['data-tap-front'],a);assert.equal(+source.attrs['data-tap-rear'],b);
   assert.ok(nodes.some(n=>n.attrs['data-driver-art']));assert.ok(nodes.some(n=>n.attrs['data-tapped-cutaway']||n.attrs['data-shared-baffle-mount']));
   const structure=JSON.stringify(nodes.filter(n=>['path','polyline','polygon','line'].includes(n.tag)&&!/(station|label|center)/.test(n.attrs.class||'')).map(n=>[n.tag,n.attrs.d,n.attrs.points,n.attrs.x1,n.attrs.y1,n.attrs.x2,n.attrs.y2,n.attrs.transform]));
   snapshots.push(structure);
  }
  assert.equal(new Set(snapshots).size,snapshots.length,count+' distinct actual cutaway geometries');
 }
});
