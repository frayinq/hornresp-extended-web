import assert from 'node:assert/strict';
import {test} from 'node:test';
import {accentPresetValues, THEME_FIELDS} from '../web-theme.js';

const defaults = Object.fromEntries(THEME_FIELDS.map(({key,dark})=>[key,dark]));
const presets = ['blue','teal','green','amber','violet','rose'];

test('dark accent presets tint surfaces, preserving semantic and black layers',()=>{
  const fills=new Set();
  for(const id of presets){
    const colors=accentPresetValues('dark',id);
    for(const key of ['page','pane','top-bar','menu-bg','plot-surface','input']) {
      assert.match(colors[key],/^#[0-9a-f]{6}$/);
      assert.notEqual(colors[key],defaults[key]);
    }
    fills.add(colors.pane);
    for(const key of ['menu-shadow','overlay','shadow','warning-bg','trace-1','model-driver']) {
      assert.equal(Object.hasOwn(colors,key),false,key+' must remain independent');
    }
  }
  assert.equal(fills.size,presets.length);
  assert.equal(accentPresetValues('dark','violet').pane,'#241f2e');
});

test('default restores original dark surfaces; light presets leave surfaces alone',()=>{
  for(const [key,color] of Object.entries(accentPresetValues('dark','default'))) {
    assert.equal(color,defaults[key]);
  }
  for(const id of ['default',...presets]) {
    assert.equal(Object.hasOwn(accentPresetValues('light',id),'pane'),false);
  }
});

test('dark Default keeps gray surfaces and controls instead of a warm cast',()=>{
  const colors=accentPresetValues('dark','default');
  for(const key of ['page','pane','top-bar','accent','focus','link','plot-button-on','plot-button-ink','menu-hover','ink','muted','input-text','model-horn','model-outline','topo-line','topo-muted','menu-ink']){
    const [r,g,b]=colors[key].slice(1).match(/../g);
    assert.equal(r,g,key);
    assert.equal(g,b,key);
  }
});

test('dark default does not neutralize semantic warning, driver, port and trace colors',()=>{
 const colors=accentPresetValues('dark','default');
 for(const key of ['warning-bg','warning-ink','model-driver','model-port','topo-port-line','trace-1']) assert.equal(Object.hasOwn(colors,key),false);
});

// The theme studio and context menu must both consume the same palette.
test('theme studio and right-click menus use shared theme tokens',async()=>{
  const {readFile}=await import('node:fs/promises');
  const studio=await readFile(new URL('../web-theme.css',import.meta.url),'utf8');
  const context=await readFile(new URL('../web-context-menu.css',import.meta.url),'utf8');
  assert.match(studio,/--studio-ink:var\(--hr-theme-ink\)/);
  assert.match(studio,/--studio-muted:var\(--hr-theme-muted\)/);
  for(const token of ['menu-bg','menu-ink','menu-muted','menu-hover','menu-line','menu-shadow'])
    assert.ok(context.includes('var(--hr-theme-'+token),token);
});

test('every persisted palette key has a real CSS consumer, and old custom values round trip unchanged',async()=>{
 const {readdir,readFile}=await import('node:fs/promises');
 const {readThemeProfiles,normalizeThemeHex}=await import('../web-theme.js');
 const files=(await readdir(new URL('../',import.meta.url))).filter(f=>f.endsWith('.css'));
 const css=(await Promise.all(files.map(f=>readFile(new URL('../'+f,import.meta.url),'utf8')))).join('\n');
 const custom={light:{},dark:{}};
 for(const [i,field] of THEME_FIELDS.entries()){
   assert.match(css,new RegExp('var\\(--hr-theme-'+field.key+'(?:[,)]|\\s)'),field.key);
   custom.light[field.key]='#'+(i+1).toString(16).padStart(6,'0');
   custom.dark[field.key]=custom.light[field.key]+'AA';
 }
 const normalized=readThemeProfiles(JSON.stringify(custom));
 assert.deepEqual(readThemeProfiles(JSON.stringify(normalized)),normalized);
 for(const field of THEME_FIELDS)assert.equal(normalized.dark[field.key],normalizeThemeHex(custom.dark[field.key]));
 assert.equal(normalizeThemeHex('#1234'),'#11223344');
 assert.equal(normalizeThemeHex('url(https://example.org)'),null);
});

test('shared graph styling includes REW and retains independent trace identities',async()=>{
 const {readFile}=await import('node:fs/promises');
 const css=await readFile(new URL('../web-theme.css',import.meta.url),'utf8');
 for(const [selector,key] of [
   ['hr-rew-plot-bg','plot-surface'],['hr-rew-grid','grid-major'],['hr-rew-grid-minor','grid-minor'],['hr-rew-axis-label','plot-ink'],['hr-rew-plot-border','axes']]){
   assert.match(css,new RegExp('\\.'+selector+'\\{[^}]*var\\(--hr-theme-'+key+'\\)'));
 }
 const script=await readFile(new URL('../web-theme.js',import.meta.url),'utf8');
 assert.match(script,/REW measurement roles keep their own colors/);
 assert.match(script,/role","tablist"/);assert.match(script,/role","tabpanel"/);
 assert.match(script,/hr-theme-color-field/);
});

test('theme editor controls apply every palette token and preserve cancel, invalid-value, reset and commit behavior',async()=>{
 const {createThemeSettings,THEME_STORAGE_KEY}=await import('../web-theme.js');
 class Node {
   children=[];dataset={};attrs={};listeners={};values=new Map();style={setProperty:(k,v)=>this.values.set(k,v)};
   constructor(tag){this.tagName=tag;this.open=false;}
   append(...nodes){this.children.push(...nodes)}
   prepend(...nodes){this.children.unshift(...nodes)}
   replaceChildren(...nodes){this.children=nodes}
   setAttribute(k,v){this.attrs[k]=v}
   removeAttribute(k){delete this.attrs[k]}
   addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
   emit(k){for(const fn of this.listeners[k]??[])fn({preventDefault(){}})}
   focus(){}
   showModal(){this.open=true}
   close(){this.open=false;this.emit('close')}
   matches(){return false}
   find(test){if(test(this))return this;for(const n of this.children){const hit=n?.find?.(test);if(hit)return hit}}
   querySelector(selector){const attr=selector.match(/^\[data-role="(.+)"\]$/),opt=selector.match(/^option\[value="(.+)"\]$/);
     return this.find(n=>attr?n.dataset.role===attr[1]:opt?n.tagName==='option'&&n.value===opt[1]:false)}
 }
 const root=new Node('html');root.dataset.theme='dark';const body=new Node('body');
 const storage=()=>{const map=new Map();return{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
 const prev={document:globalThis.document,localStorage:globalThis.localStorage,sessionStorage:globalThis.sessionStorage};
 Object.assign(globalThis,{document:{documentElement:root,body,createElement:tag=>new Node(tag)},localStorage:storage(),sessionStorage:storage()});
 try{
  let mode='dark';const editor=createThemeSettings({getTheme:()=>mode,setAppearance:v=>{mode=v;root.dataset.theme=v}});
  editor.open();const dialog=body.children[0],groups=[...new Set(THEME_FIELDS.map(x=>x.group))];
  const btn=(label)=>dialog.find(n=>n.tagName==='button'&&n.textContent===label);
  const input=(key)=>dialog.find(n=>n.className==='hr-theme-hex'&&n.id?.endsWith('-'+key));
  const initial=root.values.get('--hr-theme-page');
  for(const group of groups){
    btn(group).emit('click');
    for(const field of THEME_FIELDS.filter(f=>f.group===group)){
      const hex=input(field.key);assert.ok(hex,field.key);hex.value='#12345678';hex.emit('input');
      assert.equal(root.values.get('--hr-theme-'+field.key),'#12345678',field.key);
    }
  }
  btn('Workspace').emit('click');const page=input('page');page.value='bad hex';page.emit('input');assert.equal(btn('Apply colors').disabled,true);
  const reset=dialog.find(n=>n.attrs['aria-label']==='Reset Page background');reset.emit('click');
  assert.equal(root.values.get('--hr-theme-page'),initial);assert.equal(btn('Apply colors').disabled,false);
  btn('Cancel').emit('click');assert.equal(root.values.get('--hr-theme-pane'),THEME_FIELDS.find(f=>f.key==='pane').dark);
  assert.equal(localStorage.getItem(THEME_STORAGE_KEY),null);
  editor.open();btn('Workspace').emit('click');const pane=input('pane');pane.value='#234567';pane.emit('input');
  btn('Apply colors').emit('click');assert.equal(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)).dark.pane,'#234567');
  editor.open();btn('Reset colors').emit('click');btn('Apply colors').emit('click');assert.deepEqual(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)).dark,{});
 }finally{Object.assign(globalThis,prev)}
});

test('new neutral default has restrained charcoal hierarchy and readable controls; existing custom mode keeps old effective colors',async()=>{
 const {migrateLegacyThemeProfiles}=await import('../web-theme.js');
 assert.deepEqual(migrateLegacyThemeProfiles({light:{},dark:{}}),{light:{},dark:{}});
 const legacyDefault={light:{accent:'#aabbcc'},dark:{accent:'#c3c3c3',page:'#181818'}};
 assert.deepEqual(migrateLegacyThemeProfiles(legacyDefault),{light:{accent:'#aabbcc'},dark:{}});
 const preserved=migrateLegacyThemeProfiles({light:{accent:'#343abc'},dark:{accent:'#778899',pane:'#303132','trace-1':'#123456'}});
 assert.equal(preserved.light.accent,'#343abc');
 assert.equal(preserved.dark.accent,'#778899');assert.equal(preserved.dark.pane,'#303132');
 assert.equal(preserved.dark.page,'#181818');assert.equal(preserved.dark.input,'#1c1c1c');
 assert.equal(preserved.dark['trace-1'],'#123456');
 const rgb=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 const lum=hex=>rgb(hex).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
 assert(lum(defaults.page)<lum(defaults.pane)&&lum(defaults.pane)<lum(defaults.raised));
 for(const [fg,bg,threshold] of [['ink','pane',7],['muted','pane',4.5],['input-text','input',7],['button-text','button',7],['menu-ink','menu-bg',7],['accent','pane',3],['border-strong','input',3],['focus','pane',3],['plot-button-line','plot-button-on',3]])assert(ratio(defaults[fg],defaults[bg])>=threshold,fg+' / '+bg);
});
