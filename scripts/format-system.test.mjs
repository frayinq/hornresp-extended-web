import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {joinedValueField,experimentalWarning,primaryCommand,reorderHandle} from '../format-components.js';
class E{
 constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.dataset={};}
 append(...children){this.children.push(...children);}
 setAttribute(k,v){this.attrs[k]=v;}
}
const doc={createElement:tag=>new E(tag)};
test('reference catalog and runtime share the actual unit and experimental warning components',async()=>{
 const number=doc.createElement('input'),unit=doc.createElement('select');
 const field=joinedValueField(doc,number,unit,{className:'hr-parameter-entry'});
 assert.match(field.className,/hr-format-unit/);assert.deepEqual(field.children,[number,unit]);
 const warning=experimentalWarning(doc,{label:'About this experimental tuning control',text:'Nominal tuning only.'});
 assert.equal(warning.children[0].attrs['aria-label'],'About this experimental tuning control');
 assert.equal(warning.children[0].children[0].textContent,'!');
 assert.equal(warning.children[1].attrs.role,'note');assert.equal(warning.children[1].textContent,'Nominal tuning only.');
 assert.equal(primaryCommand(doc.createElement('button')).dataset.formatAction,'primary');
 const [catalog,editor,index,css]=await Promise.all(['format-catalog.js','editor.js','index.html','format-system.css'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(catalog,/joinedValueField\(document/);assert.match(editor,/joinedValueField\(document,n,unitSlot/);
 assert.match(catalog,/experimentalWarning\(document/);assert.match(editor,/experimentalWarning\(document/);
 assert.match(index,/hr-model-reference-warning hr-format-experimental-warning/);
 assert.match(index,/format-system\.css\?v=/);
 assert.match(css,/--hr-control-height:1\.75rem/);assert.match(css,/--hr-format-size-body:\.875rem/);
});
test('Save As chooses new by default and a selected record alone activates replacement',async()=>{
 const [file,picker]=await Promise.all(['desktop-file-actions.js','driver-picker-list.js'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(file,/allowNone:saving/);
 assert.match(file,/const replaceMode=\(\)=>!!selected\(\)/);
 assert.match(file,/Back to new record/);
 assert.match(file,/picker\.clearSelection\(\)/);
 assert.match(file,/removal\.open\(saveButton/);
 assert.match(picker,/allowNone\?-1:0/);
});
test('inspector composition is shared, including the first Enclosure section and consistent legend size',async()=>{
 const [html,editor,legacy,css]=await Promise.all(['index.html','editor.js','style.css','format-system.css'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(html,/hr-app-chrome/);
 assert.match(editor,/editor-enclosure-configuration/);
 assert.match(editor,/configuration\.append\(topologyPair\)/);
 assert.doesNotMatch(legacy,/#editor\[data-near-fit=true\]\{padding:/);
 assert.match(legacy,/font-size:var\(--hr-format-size-section\);font-weight:var\(--hr-format-weight-title\)/);
 assert.match(css,/--hr-inspector-label-lane:/);
});
test('library multi-selection is placed beside visible records and deletion stays contextual',async()=>{
 const [helper,files,room,presentation]=await Promise.all(['library-entry-actions.js','desktop-file-actions.js','room-library.js','record-library-detail.js'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(helper,/bulkHost\|\|bar/);
 assert.match(helper,/make\("button","Select multiple"/);
 assert.match(files,/host:management,panelHost:selectedPane,bulkHost:display/);
 assert.match(files,/host:management,panelHost:selectedPane,bulkHost:browseTools/);
 assert.match(room,/host:management,panelHost:selectedPane,bulkHost:display/);
 assert.match(presentation,/topologyFamily/);
});

test('secondary app bar opens workspace and Settings; preferences live in Settings',async()=>{
 const [html,css,app]=await Promise.all(['index.html','format-system.css','app.js'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(html,/class="hr-app-secondary"[^>]*[\s\S]*?id="open-workspace-switcher"[\s\S]*?id="open-app-settings"/);
 assert.match(html,/id="settings-panel-appearance"[\s\S]*?id="autosave-interval"/);
 assert.match(html,/id="settings-panel-units"[\s\S]*?id="settings-unit-preset"/);
 assert.doesNotMatch(html,/id="units"/);
 assert.match(app,/\$\("open-workspace-switcher"\)\.addEventListener\("click",openWorkspaceSwitcher\)/);
 assert.match(css,/#settings-tab-experimental\[aria-selected=true\]/);
});
test('single-choice controls reserve the shared inset-arrow lane, and units use intrinsic label width',async()=>{
 const [css,signal,editor]=await Promise.all(['format-system.css','signal.css','editor.js'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(css,/--hr-format-select-end:1\.5rem;--hr-format-select-unit-end:1\.25rem/);
 assert.match(css,/select:not\(\[multiple\]\):is\(:not\(\[size\]\),\[size="1"\]\)[\s\S]*?padding-inline-end:var\(--hr-format-select-end\)!important/);
 assert.match(css,/select.hr-unit-select[\s\S]*?inline-size:max-content!important/);
 assert.match(css,/--hr-format-value-lane:calc\(var\(--hr-format-number-width\) \+ var\(--hr-format-unit-width\)\)/);
 assert.match(signal,/--filter-columns:2\.05rem 1\.35rem 6\.8rem 5\.6rem 8\.1rem 6\.8rem/);
 const flareNames=editor.match(/const profileNames = \{([\s\S]*?)\};/)?.[1]??'';
 for(const [id,name] of Object.entries({Con:'Conical',Cyl:'Cylindrical',Exp:'Exponential',Par:'Parabolic',Bes:'Bessel',Hyp:'Hyperbolic',Lec:'Le Cléac’h',Obl:'Oblate spheroidal',Rad:'Radial',Sph:'Spherical',Tra:'Tractrix'})){
   assert.ok(new RegExp(id+':\\s*"'+name+'"').test(flareNames), id);
 }
 assert.doesNotMatch(flareNames,/\([A-Z][a-z]{2}\)/);
});

test('typography roles and destructive command appearance are shared, not panel-local',async()=>{
 const [css,signal,driver,catalog,style]=await Promise.all(['format-system.css','signal.css','driver-table.js','format-catalog.html','style.css'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(css,/--hr-format-font-family:system-ui/);
 assert.match(css,/--hr-format-disabled-opacity:\.56/);
 assert.match(css,/html button:is\(\.hr-destructive-action,\[data-format-action=destructive\]\):not[\s\S]*?border:1px solid var\(--hr-format-divider\);background:var\(--hr-format-command\);color:var\(--hr-format-risk\)/);
 assert.match(css,/html button\.hr-local-clear-action[\s\S]*?font-size:var\(--hr-format-size-body\)/);
 assert.doesNotMatch(driver,/\.hr-driver-clear\s*\{/);
 assert.doesNotMatch(signal,/font-size:\s*0?\.\d+rem/);
 assert.match(style,/font-family:var\(--hr-format-font-family,/);
 assert.match(catalog,/class="hr-format-title">Dialog title/);
});

test('reorder handles and scrollable catalog share the actual component and structured history',async()=>{
 const handle=reorderHandle(doc,{label:'Reorder filter',index:2});
 assert.equal(handle.type,'button');assert.equal(handle.attrs['aria-label'],'Reorder filter');
 assert.equal(handle.children[0].attrs['aria-hidden'],'true');assert.equal(handle.children[1].textContent,'2');
 const [signal,graph,catalog,html]=await Promise.all(['signal.js','graph-settings.js','format-catalog.js','format-catalog.html'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(signal,/reorderHandle\(document/);assert.match(graph,/reorderHandle\(doc/);assert.match(catalog,/reorderHandle\(document/);
 assert.match(html,/body.format-catalog-page\{display:block;height:auto;min-height:100dvh;overflow:visible\}/);
 const {FORMAT_HISTORY}=await import('../format-history.js');assert.deepEqual(FORMAT_HISTORY.map(e=>e.version),[148,147,146,145,144,143,142,141]);
});

test('inspector audit detects actual mismatched role properties',async()=>{
 const {compareFormatSamples}=await import('../format-audit.js');
 const base={role:'Driver',style:{borderTopColor:'rgb(66,66,66)',paddingLeft:'12px'}};
 const same={role:'Signal',style:{...base.style}};
 const drift={role:'Enclosure',style:{borderTopColor:'rgb(104,104,104)',paddingLeft:'10px'}};
 assert.deepEqual(compareFormatSamples([base,same],['borderTopColor','paddingLeft']),[]);
 assert.equal(compareFormatSamples([base,drift],['borderTopColor','paddingLeft']).length,2);
 const style=await readFile(new URL('../style.css',import.meta.url),'utf8');
 assert.doesNotMatch(style,/inspector-enclosure"\]>\s*:is\(fieldset,\.editor-geometry\)\s*\{/);
});

test('semi-inductance and import help use shared lane and anchored modal surface',async()=>{
 const [css,spacing,driver,room]=await Promise.all(['format-system.css','ui-spacing.css','driver-table.js','room-library.js'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(driver,/makeParameterTable\("Semi-inductance parameters","",\{host:semi,showHeader:false,className:"hr-driver-semi-grid"\}\)/);
 assert.match(driver,/el\("tr","hr-driver-semi-row"\),heading=el\("th"\)/);
 assert.match(driver,/entry=el\("span","hr-unit-entry hr-driver-entry"\),fieldLine=el\("span","hr-driver-field-line"\)/);
 assert.doesNotMatch(css,/\.hr-driver-semi-row\s*\{[^}]*grid-template-columns/);
 assert.match(css,/\.hr-driver-grid\.hr-driver-semi-grid\[hidden\]\{display:none!important\}/);
 assert.match(room,/createMenuSurface\(dialog.ownerDocument,\{element:explanation,role:'dialog'/);
 assert.match(room,/anchor:help,boundary:dialog,placement:'below-end'/);
 assert.match(room,/Select the measured and reference responses directly from REW using its API\./);
 assert.match(room,/help\.focus\(\{preventScroll:true\}\)/);
 assert.match(room,/event.key==='Escape'\)\{event.preventDefault\(\);event.stopPropagation\(\);closeHelp\(true\)/);
 assert.doesNotMatch(room,/make\('details','hr-format-import-help'\)/);
});

test('comparable joined value groups align the numeric divider without equalizing unrelated total widths',async()=>{
 const [css,spacing,driver,editor,signal,signalCss,presentation]=await Promise.all(['format-system.css','ui-spacing.css','driver-table.js','editor.js','signal.js','signal.css','presentation-controls.css'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(css,/\.hr-format-aligned-values\{--hr-aligned-number-width:var\(--hr-format-number-width\)\}/);
 assert.match(css,/\.hr-format-aligned-values :is\([^\n]+\):has\(>input\[type=number\]\)\{\s*display:inline-flex;align-items:center;gap:0;inline-size:max-content/);
 assert.match(css,/flex:0 1 var\(--hr-aligned-number-width\);inline-size:var\(--hr-aligned-number-width\)/);
 assert.match(css,/max-width:20rem\)\{\s*\.hr-format-aligned-values\{--hr-aligned-number-width:4\.6rem/);
 assert.match(css,/max-width:16rem\)\{\s*\.hr-format-aligned-values\{--hr-aligned-number-width:4\.1rem/);
 assert.match(driver,/hr-driver-table-columns hr-format-aligned-values/);
 assert.match(driver,/hr-driver-semi hr-format-aligned-values/);
 assert.match(editor,/wrapper\.classList\.add\("hr-format-aligned-values"\)/);
 assert.match(editor,/editor-drive hr-format-aligned-values/);
 assert.match(editor,/editor-maximum-output hr-format-aligned-values/);
 assert.match(signal,/hr-signal-delay hr-format-aligned-values/);
 assert.match(editor,/editor-signal-rating hr-format-independent-values/);
 assert.match(signalCss,/hr-format-independent-values>\.hr-unit-entry:first-child>input\{--hr-aligned-number-width:5\.8rem/);
 assert.match(spacing,/flex:0 1 auto;width:max-content;min-width:0;max-width:100%/);
 assert.match(presentation,/width:var\(--hr-aligned-number-width,5\.25rem\)!important/);
 assert.doesNotMatch(css,/hr-driver-grid :is\(\.hr-driver-entry,\.hr-format-unit\)\{width:var\(--hr-inspector-value-lane/);
});
