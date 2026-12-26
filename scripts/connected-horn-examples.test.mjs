import test from "node:test";import assert from "node:assert/strict";
import {renderSchematic} from "../visuals.js";
class E{constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.classList={add(){}};}setAttribute(k,v){this.attrs[k]=String(v);}removeAttribute(k){delete this.attrs[k];}append(...n){this.children.push(...n);}appendChild(n){this.append(n);return n;}replaceChildren(...n){this.children=n;}}
const flatten=n=>[n,...n.children.flatMap(flatten)];
function render(t,state){const old=globalThis.document;globalThis.document={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t)};try{const e=new E("div"),before=JSON.stringify(state);renderSchematic(e,state,t,"metric");assert.equal(JSON.stringify(state),before);assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(e)));return flatten(e);}finally{globalThis.document=old;}}
const segment={a:300,b:500,l:20,profile:"Con"};
test("all four Paraflex variants depict the actual driver and return junction with six input groups, not detached strips",()=>{
  const names=["mainClosed","mainBetween","mainMouth","loopClosed","loopMiddle","loopExit"];
  for(let n=1;n<=4;n++){
    const sections=Object.fromEntries(names.map(k=>[k,k==="mainBetween"?[segment,{...segment,l:30},segment,{...segment,l:30}]:[segment,{...segment,l:30}]]));
    const template={id:"ph"+n,label:"Paraflex",family:"horn",mode:"paraflex",params:[],sections:names.map(group=>({group,label:group,items:sections[group]}))};
    const nodes=render(template,{values:{Sd:350},sections});
    const art=nodes.find(e=>e.attrs["data-paraflex-cutaway"]==="ph"+n);assert.ok(art);
    const nodes2=flatten(art),driver=nodes2.find(e=>e.attrs["data-component"]==="driver");
    assert.equal(driver.attrs["data-driver-neck"],n===3?"main":n===4?"loop":"none");
    assert.equal(driver.attrs["data-driver-junction"],n%2?"mainClosed:mainBetween":"mainBetween:mainMouth");
    const ret=nodes2.find(e=>e.attrs["data-return-opening"]);
    assert.equal(ret.attrs["data-return-opening"],n%2?"mainBetween:mainMouth":"mainClosed:mainBetween");
    assert.equal(ret.attrs["data-return-from"],n<3?"loopExit":"loopMiddle");
    for(const name of names){
      const g=nodes2.find(e=>e.attrs["data-path-group"]===name);assert.ok(g);
      const count=name==="mainBetween"?4:2;
      assert.equal(g.attrs["data-path-length-cm"],String(count*25));assert.equal(g.attrs["data-section-count"],String(count));
      for(let i=1;i<=count+1;i++)assert.ok(nodes2.some(e=>e.attrs["data-station-label"]===name+":"+i),name+" S"+i);

    }
    assert.ok(nodes.some(e=>e.attrs["aria-label"]?.includes("not to scale")));
    assert.equal(nodes2.filter(e=>e.attrs["data-station-label"]).length,20);
    assert.equal(nodes2.filter(e=>e.attrs.class==="hr-station-tick").length,0);
    assert.ok(!nodes.some(e=>e.className==="hr-schematic-fit-warning"&&/illustrative/i.test(e.textContent)));
    assert.ok(!nodes.find(e=>e.attrs["data-size-scale"]));
  }
});
test("loaded, offset, stubbed and compound horn fallbacks show a driver and are explicitly illustrative",()=>{
 for(const [id,mode,groups] of [["front-loaded","serial",["main"]],["rear-loaded","serial-rear",["main"]],["od","offset",["main"]],["od1","offset",["main"]],["od2","offset",["main"]],...["sh1","sh2","sh3","sh4"].map(x=>[x,"stubbed",["main","stub"]]),...["ch","ch1","ch2","ch3"].map(x=>[x,"compound",["front","rear"]])]){
  const sections=Object.fromEntries(groups.map(g=>[g,[segment,segment,segment]]));
  const t={id,label:id,family:"horn",mode,params:[],sections:groups.map(group=>({group,label:group,items:sections[group]}))};
  const nodes=render(t,{values:{Sd:350,entry_station:2,stub_station:2,front_entry_station:2,rear_entry_station:1,rear_kind:"none"},sections});
  assert.ok(nodes.some(n=>n.attrs["data-connected-horn-example"]===id));
  assert.ok(nodes.some(n=>n.attrs["data-driver-art"]));
  assert.ok(nodes.some(n=>n.attrs["aria-label"]?.includes("not to scale")));
  assert.equal(nodes.filter(n=>n.attrs["data-station-label"]).length,groups.length*4,id);
  assert.ok(!nodes.some(n=>n.attrs["data-size-scale"]));
 }
});

// Compare painted shape coordinates rather than metadata / station labels.
const structure=nodes=>JSON.stringify(nodes.filter(n=>['path','polyline','polygon','rect','line'].includes(n.tag)&&!/(?:station|label|center)/.test(n.attrs.class||'')).map(n=>[n.tag,...['d','points','x','y','x1','x2','y1','y2','width','height'].map(k=>n.attrs[k]||'')]));
test('all six Paraflex groups actually change visible paths when their length, area or flare changes',()=>{
 const names=['mainClosed','mainBetween','mainMouth','loopClosed','loopMiddle','loopExit'];
 const sections=Object.fromEntries(names.map((g,i)=>[g,[{a:200+i*70,b:350+i*100,l:15,profile:'Con'},{a:350+i*100,b:700+i*130,l:30,profile:'Con'}]]));
 for(let i=1;i<=4;i++){
  const t={id:'ph'+i,label:'Paraflex',family:'horn',mode:'paraflex',params:[],sections:names.map(group=>({group,label:group,items:sections[group]}))};
  const s={values:{Sd:350},sections},base=structure(render(t,s));
  for(const g of names)for(const edit of ['length','area','flare','firstL']){
   const next=structuredClone(s),p=next.sections[g];
   if(edit==='length')p.forEach(x=>x.l*=1.35);
   if(edit==='area')p.forEach(x=>{x.a*=1.35;x.b*=1.35;});
   if(edit==='flare')p[0].profile='Exp';
   if(edit==='firstL')p[0].l*=1.35;
   assert.notEqual(structure(render(t,next)),base,`${t.id} ${g} ${edit}`);
  }
 }
});
test('connected loaded, offset, stub and compound models use actual path profile and area samples, not fixed chooser pictures',()=>{
 const variants=[['front-loaded','serial',['main']],['rear-loaded','serial-rear',['main']],...['od','od1','od2'].map(id=>[id,'offset',['main']]),...['sh1','sh2','sh3','sh4'].map(id=>[id,'stubbed',['main','stub']]),...['ch','ch1','ch2','ch3'].map(id=>[id,'compound',['front','rear']])];
 for(const [id,mode,names] of variants){
  const sections=Object.fromEntries(names.map(g=>[g,[{a:200,b:500,l:23,profile:'Con'},{a:500,b:900,l:50,profile:'Con'},{a:900,b:1300,l:30,profile:'Con'}]]));
  const t={id,label:id,family:'horn',mode,params:[],sections:names.map(group=>({group,label:group,items:sections[group]}))};
  const s={values:{Sd:350,rear_kind:'none',entry_station:2,stub_station:2,front_entry_station:2,rear_entry_station:1},sections};
  const base=structure(render(t,s));
  for(const g of names)for(const edit of ['length','area','flare','firstL']){const n=structuredClone(s),p=n.sections[g];if(edit==='length')p.forEach(x=>x.l*=1.2);if(edit==='area')p.forEach(x=>{x.a*=1.25;x.b*=1.25;});if(edit==='flare')p[0].profile='Exp';if(edit==='firstL')p[0].l*=1.35;assert.notEqual(structure(render(t,n)),base,id+' '+g+' '+edit);}
  assert.notEqual(structure(render(t,{...s,values:{...s.values,Sd:500}})),base,id+' driver');
 }
});
