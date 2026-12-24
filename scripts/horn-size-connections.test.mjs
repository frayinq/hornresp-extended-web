import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSchematic} from '../visuals.js';
class Element{
  constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.classList={add(){}};}
  setAttribute(k,v){this.attrs[k]=String(v);}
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
test("tapped horn has a single true scale and actual station-anchored front and rear driver connections",()=>{
  for(const taps of [[2,4],[2,3],[3,5]]){
    const {picture,nodes}=render(tappTemplate,{values:{Sd:731.1,Vtc:5000,Atc:150,Vrc:60,Lrc:30,Ap:100,Lpt:20,rear_kind:"vented"},sections:{main:sections},taps,hornrespDriver:{dimensionsCm:{diameter:38.1,depth:17}}});
    const scale=Number(picture.attrs["data-size-scale"]);
    assert.ok(Number.isFinite(scale)&&scale>0);
    const driver=nodes.find(n=>n.attrs["data-horn-driver"]==="1");
    assert.equal(driver.attrs["data-tap-front"],String(taps[0]));
    assert.equal(driver.attrs["data-tap-rear"],String(taps[1]));
    const routes=driver.children.filter(n=>n.attrs["data-connected-station"]);
    assert.deepEqual(routes.map(n=>+n.attrs["data-connected-station"]),taps);
    for(const route of routes){
      const station=nodes.find(n=>n.attrs["data-driver-station"]===route.attrs["data-connected-station"]);
      assert.ok(station);
      const plane=station.children.find(n=>n.attrs.class==="hr-horn-station-plane");
      const length=sections.slice(0,+route.attrs["data-connected-station"]-1).reduce((a,p)=>a+p.l,0);
      assert.ok(Math.abs(+plane.attrs.x1-(23+length*scale))<1e-7);
      assert.ok(route.attrs.d.endsWith("V"+plane.attrs.y1));
    }
    const rear=nodes.find(n=>n.attrs["data-component"]==="rearchamber");
    assert.ok(rear);
    assert.ok(Math.abs(+rear.attrs.width/scale-30)<1e-7);
    const rearport=nodes.find(n=>n.attrs["data-component"]==="rearport");
    assert.ok(rearport);
    assert.ok(Math.abs(+rearport.attrs.width/scale-20)<1e-7);
    const first=nodes.find(n=>n.attrs["data-horn-segment"]==="1");
    const coords=first.attrs.d.match(/-?\d+\.\d+/g).map(Number);
    assert.ok(Math.abs((coords[0]-23))<.011);
    assert.ok(Math.abs((coords[1]-coords.at(-1))/scale+2*Math.sqrt(350/Math.PI))<.03);
  }
});
test("multiple driver mounts each connect their own selected station pair",()=>{
  const {nodes}=render(tappTemplate,{values:{Sd:731.1},sections:{main:sections},taps:[2,4],drivers:{wiring:"parallel",rows:[{mount:"single",taps:[2,4]},{mount:"isobaric",taps:[3,5],coilWiring:"series"}]}});
  assert.deepEqual(nodes.filter(n=>n.attrs["data-horn-driver"]).map(n=>[n.attrs["data-tap-front"],n.attrs["data-tap-rear"]]),[["2","4"],["3","5"]]);
});
