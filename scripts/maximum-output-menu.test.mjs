import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createTraceMenuRow} from '../graph-controls.js';

// A compact DOM/event stand-in isolates the contract that matters here:
// pointer label activation keeps menu focus, explicitly focuses/clicks the
// actual checkbox once, and does not double toggle on the bubbled click.
class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.listeners=new Map();this.checked=false;this.disabled=false;this.focused=false;}
  append(...children){this.children.push(...children);for(const child of children)child.parent=this;}
  addEventListener(name,handler){this.listeners.set(name,handler);}
  dispatch(name,target=this){
    const event={target,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};
    this.listeners.get(name)?.(event);
    return event;
  }
  focus(){this.focused=true;}
  click(){
    if(this.disabled)return;
    this.checked=!this.checked;
    this.parent?.dispatch('click',this);
    this.dispatch('change');
  }
}
const doc={createElement:tag=>new Element(tag)};
test('graph menu label text keeps focus and activates checkbox exactly once, direct input and disabled rows remain correct',()=>{
  const updates=[];
  const {row,check}=createTraceMenuRow(doc,'Apply maximum output to all graphs',false,on=>updates.push(on));
  const label=row.children[1];
  assert.equal(row.dispatch('pointerdown',label).defaultPrevented,true);
  assert.equal(row.dispatch('click',label).defaultPrevented,true);
  assert.equal(check.focused,true);
  assert.equal(check.checked,true);
  assert.deepEqual(updates,[true]);
  assert.equal(row.dispatch('pointerdown',check).defaultPrevented,false);
  check.click();
  assert.equal(check.checked,false);
  assert.deepEqual(updates,[true,false]);
  check.disabled=true;
  row.dispatch('click',label);
  assert.equal(check.checked,false);
  assert.deepEqual(updates,[true,false]);
});
test('all three Maximum SPL menu controls use the shared focus-safe path and matching app state callbacks',async()=>{
  const source=await readFile(new URL('../visuals.js',import.meta.url),'utf8');
  const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
  const menu=source.slice(source.indexOf("if(id==='maximum-spl'){",source.indexOf('const limitControls={}')),source.indexOf("if(id==='group-delay'){",source.indexOf('const limitControls={}')));
  assert.match(menu,/createTraceMenuRow\(document,'Apply maximum output to all graphs',maximumOutputEnabled,on=>updateMaxMode\(on\)\)/);
  assert.match(menu,/maxModeCheck=applyCheck/);
  assert.match(menu,/\["xmaxEnabled","Apply Xmax \(excursion\) limit"\],\["pmaxEnabled","Apply Pmax \(power\) limit"\]/);
  assert.match(menu,/createTraceMenuRow\(document,label,maxLimits\[key\]\?\?true,on=>\{/);
  assert.match(menu,/maxLimits\[key\]=on;updateMaxMode\(maximumOutputEnabled\)/);
  assert.match(source,/if\(maxModeCheck\)maxModeCheck.checked=maximumOutputEnabled/);
  assert.match(app,/function changeMaximumOutput\(options\)\{\s*maximumOutputOptions=\{\.\.\.options\};\s*plots\?\.setMaximumOutputOptions\(maximumOutputOptions\);\s*editor\?\.setMaximumOutputOptions\(\);/);
});

test('all focus-dismissed graph menus use shared safe checkbox rows; model and Studio use compatible controls',async()=>{
  const read=name=>readFile(new URL('../'+name,import.meta.url),'utf8');
  const [plots,studio,html,settings,menu,context,room,surface]=await Promise.all([
    'visuals.js','rew-room-gain.js','index.html','graph-settings.js','web-menu.js','web-context-menu.js','room-library.js','menu-surface.js'
  ].map(read));
  assert.doesNotMatch(plots,/html\('label','hr-plot-menu-curve'\)/,
    'A raw label inside a focus-dismissed plot details can lose its change event');
  assert.match(plots,/createTraceMenuRow\(document,'Include 1 m flight time'/);
  assert.match(plots,/createTraceMenuRow\(document,trace.label,enabledOutlets\.has\(key\)/);
  assert.match(studio,/createTraceMenuRow\(document,'Show phase'/);
  assert.match(studio,/createTraceMenuRow\(document,'Show match markers'/);
  // Native select in Studio is safe: its click-away handler examines the
  // clicked target and does not close on blur / focusout.
  assert.match(studio,/phaseFormat=node\('label',undefined,'hr-rew-phase-menu-format'\),formatSelect=node\('select'\)/);
  const model=html.slice(html.indexOf('id="model-options"'),html.indexOf('</details>',html.indexOf('id="model-options"')));
  assert.match(model,/id="model-topology"/);
  assert.doesNotMatch(model,/<input[^>]*type=["'](?:checkbox|radio)["']/);
  // Graph settings is a modal, not a focus-away popover.
  assert.match(settings,/dialog.showModal\(\)/);
  assert.doesNotMatch(settings,/addEventListener\(['"]focusout/);
  // The other focus-dismissed action menus are real buttons; an ARIA
  // menuitemcheckbox is a button, not a label + indirectly activated input.
  assert.match(menu,/createMenuSurface/);
  assert.match(surface,/checked===null\?"menuitem":"menuitemcheckbox"/);
  assert.match(context,/surface.appendItem/);
  assert.match(room,/const action=button\(menu,label,|surface.appendItem/);
});
