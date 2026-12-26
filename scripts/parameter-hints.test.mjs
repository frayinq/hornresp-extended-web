import test from 'node:test';
import assert from 'node:assert/strict';
import {conciseParameterHint,serialAreaHint,bindParameterHint} from '../parameter-hints.js';
import {readFileSync} from 'node:fs';
test('no hover for empty or redundant labels and ordinary commands',()=>{
 for(const [label,tip] of [['Length',''],['Length','Length.'],['Length','Length along the acoustic path between the two stations.'],['Depth','Adjust Depth.'],['Name','Enter Name.'],['Type','Select the rear chamber termination. Its associated input dimensions appear underneath.'],['S1','Start area of this path.']])
  assert.equal(conciseParameterHint(label,tip),'');
});
test('short hover keeps information absent from symbols and precise native settings',()=>{
 assert.equal(conciseParameterHint('Vc1','Chamber 1. Volume of chamber 1.'),'Chamber volume.');
 assert.match(conciseParameterHint('Lo1','Driver acoustic offset along chamber 1. Must not exceed its depth.'),/cannot exceed chamber depth/);
 assert.match(conciseParameterHint('Kp1','Total end correction as a multiple of the equivalent circular diameter (K × diameter). Default 0.732; 0 means no end correction, -1 restores native Hornresp correction.'),/K × equivalent duct diameter.*0 = none.*−1 = native Hornresp.*0.732/);
 assert.match(conciseParameterHint('Qp1','Port quality factor. Lower values mean greater linear port damping. Default 80; 0 means lossless/native Hornresp. Separate from chamber Ql; does not predict nonlinear compression.'),/Lower = more loss.*0 = native lossless.*Not nonlinear compression/);
 assert.equal(conciseParameterHint('Fl','Specific technical warning.'),'Specific technical warning.');
});
test('numeric help no longer repeats slider tutorial; menu accessible names remain and visible titles are not restored',()=>{
 const editor=readFileSync(new URL('../editor.js',import.meta.url),'utf8'),menu=readFileSync(new URL('../web-context-menu.js',import.meta.url),'utf8');
 assert.doesNotMatch(editor,/Relative slider: left divides by three|The thumb rests nearer a nearby physical limit/);
 assert.doesNotMatch(menu,/button\.title=item\.label/);
 assert.match(menu,/ariaLabel:visibleLabel!==item\.label\?item\.label:null/);
 const surface=readFileSync(new URL('../menu-surface.js',import.meta.url),'utf8');
 assert.match(surface,/if\(ariaLabel\)button\.setAttribute\("aria-label",ariaLabel\)/);
});

test('same-name shared station has no redundant hover; distinct junctions indicate linked area',()=>{
 assert.equal(serialAreaHint('H1:S2','H1:S2',false),'');
 assert.equal(serialAreaHint('H1:S3','H23:S1',false),'Also sets H23:S1.');
 assert.equal(serialAreaHint('S2','S2',true),'Step sets the downstream area.');
 assert.equal(serialAreaHint('H1:S3','H23:S1',true),'Step sets H23:S1.');
});

test("hover help binds to each real control, dismisses on mouse exit and works with keyboard focus",()=>{
 const listeners=new Map(), calls=[];
 const target={addEventListener(type,callback){listeners.set(type,callback)},matches(){return this.keyboard},keyboard:false};
 const row={addEventListener(){throw Error("unexpected row binding")}};
 bindParameterHint(target,"Source series resistance",{show:(node,tip)=>calls.push(["show",node,tip]),dismiss:node=>calls.push(["dismiss",node])});
 assert.deepEqual([...listeners.keys()],["pointerenter","pointerleave","focus","blur"]);
 listeners.get("pointerenter")({pointerType:"touch"});
 listeners.get("focus")();
 assert.deepEqual(calls,[]);
 listeners.get("pointerenter")({pointerType:"mouse"});
 listeners.get("pointerleave")();
 target.keyboard=true;listeners.get("focus")();listeners.get("blur")();
 assert.deepEqual(calls,[["show",target,"Source series resistance"],["dismiss",target],["show",target,"Source series resistance"],["dismiss",target]]);
 const fallback={};bindParameterHint(fallback,"Source series resistance");assert.equal(fallback.title,"Source series resistance");assert.equal(row.title,undefined);
});
test("editor parameter tooltip has no row-wide hover or title and binds visible label and unit",()=>{
 const editor=readFileSync(new URL('../editor.js',import.meta.url),'utf8');
 const code=editor.slice(editor.indexOf("function tipControl("),editor.indexOf("function selectField("));
 assert.doesNotMatch(code,/row\.addEventListener|row\.title/);
 assert.match(code,/bind\(titleText\)/);assert.match(code,/bind\(control,controlTip\)/);
 assert.match(editor,/box\.bind\(unitSlot\)/);
});
