const {joinedValueField,experimentalWarning,primaryCommand,reorderHandle}=await import(new URL("./format-components.js"+new URL(import.meta.url).search,import.meta.url));
const {createLibraryToolbar}=await import(new URL("./library-toolbar.js"+new URL(import.meta.url).search,import.meta.url));
const {createDriverPickerList}=await import(new URL("./driver-picker-list.js"+new URL(import.meta.url).search,import.meta.url));
const {createConfirmationPopover}=await import(new URL("./confirmation-popover.js"+new URL(import.meta.url).search,import.meta.url));
const {createMenuSurface,bindMenuDismissal}=await import(new URL('./menu-surface.js'+new URL(import.meta.url).search,import.meta.url));
const {THEME_FIELDS}=await import(new URL("./web-theme.js"+new URL(import.meta.url).search,import.meta.url));
const $=id=>document.getElementById(id),make=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text||'';if(cls)n.className=cls;return n;};
function setTheme(mode){
 document.documentElement.dataset.theme=mode;document.documentElement.dataset.hrTheme=mode;
 for(const f of THEME_FIELDS)document.documentElement.style.setProperty('--hr-theme-'+f.key,f[mode]);
 $('theme').textContent=mode==='dark'?'Light theme':'Dark theme';
 renderPalette(mode);
}

function renderPalette(mode){
 const host=$('palette-sections'),open=new Set([...host.querySelectorAll('details[open]')].map(d=>d.dataset.group));
 const groups=[...new Set(THEME_FIELDS.map(f=>f.group))];host.replaceChildren();
 for(const name of groups){const group=make('details');group.dataset.group=name;group.open=open.has(name)||name==='Text & controls'&&!open.size;
 const list=make('div','','catalog-palette-grid');for(const f of THEME_FIELDS.filter(x=>x.group===name)){const item=make('div','','catalog-swatch'),sample=make('span'),label=make('div',f.label);sample.style.background=f[mode];label.append(make('small',f[mode],'hr-format-secondary'));item.append(sample,label);list.append(item);}
 group.append(make('summary',name),list);host.append(group);}
}
setTheme('dark');$('theme').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
for(const name of ['--hr-space-xs','--hr-space-sm','--hr-space-md','--hr-space-lg','--hr-control-height','--hr-control-radius','--hr-format-size-body','--hr-format-size-caption','--hr-format-size-label','--hr-format-size-section','--hr-format-size-title','--hr-format-weight-normal','--hr-format-weight-label','--hr-format-weight-title','--hr-format-disabled-opacity']){
 const box=make('div',name+'\n'+getComputedStyle(document.documentElement).getPropertyValue(name).trim());$('tokens').append(box);
}
for(const [label,value,unit,derived] of [['Sd','731.1','cm²'],['Length','45','cm'],['Calculated Qts','','',true]]){
 const row=make('div','','catalog-row'),caption=make('label',label),input=make('input'),suffix=make('span',unit,'hr-input-unit');
 input.type='number';input.step='any';input.setAttribute('aria-label',label);input.value=value;if(derived){input.dataset.driverProvenance='calculated';input.placeholder='0.37';}
 row.append(caption,joinedValueField(document,input,unit?suffix:null,{className:'hr-parameter-entry'}));$('fields').append(row);
}
$('warnings-example').append(experimentalWarning(document,{label:'About this experimental tuning control',text:'Nominal tuning only. This estimate does not account for coupling between ports.'}));
$('model-warning').append(experimentalWarning(document,{text:'Visual reference, not a construction plan. The 1D acoustic model does not account for every physical cabinet detail, including bend shape and nearby-wall effects.'}));
const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','Confirmation example');
const example=make('button','Test confirmation'),anchor=make('button','Delete a sample','hr-destructive-action'),close=make('button','Close');
const status=make('p','','hr-format-secondary');dialog.append(anchor,close,status);document.body.append(dialog);
const confirm=createConfirmationPopover(dialog,{report:msg=>status.textContent=msg});anchor.onclick=()=>confirm.open(anchor,{text:'Delete this imaginary sample?',confirm:()=>status.textContent='Confirmed; nothing was actually deleted.'});close.onclick=()=>dialog.close();example.onclick=()=>dialog.showModal();$('confirm-example').append(example);
const sample=$('library-sample'),search=make('input');search.type='search';search.setAttribute('aria-label','Search example records');
const rows=[{name:'Example enclosure',secondary:'Sample driver A',badge:'BP6S'},{name:'Vented alignment',secondary:'Sample driver B',badge:'BR'},{name:'Reference transfer',secondary:'Magnitude & phase',badge:'ROOM'}];
let picker,toolbar;
const render=()=>{if(!picker)return;let list=rows.filter(r=>r.name.toLowerCase().includes(search.value.toLowerCase()));if(toolbar.state().reverse.name)list=[...list].reverse();picker.setRows(list);};
toolbar=createLibraryToolbar(sample,{search,modes:[['name','Alphabetical']],mode:'name',directions:{name:['A to Z','Z to A']},onChange:render});
picker=createDriverPickerList(sample,'Example records',{hideCaption:true,describeRow:e=>e});search.addEventListener('input',render);render();
primaryCommand(example);
const modal=document.createElement('dialog');modal.setAttribute('aria-label','Modal shadow');const modalClose=make('button','Close');modalClose.onclick=()=>modal.close();modal.append(make('h2','Modal shadow','hr-format-title'),modalClose);document.body.append(modal);$('modal-example').onclick=()=>modal.showModal();

const menuTrigger=$('catalog-menu-trigger'),menuResult=$('catalog-menu-result');
const menu=createMenuSurface(document,{label:'Sample actions'});
document.body.append(menu.element);
const closeMenu=()=>{menu.close();menuTrigger.setAttribute('aria-expanded','false');};
for(const label of ['Edit details','Download copy','Delete'])menu.appendItem({label,className:label==='Delete'?'hr-destructive-action':'',onSelect:()=>{menuResult.textContent=label+' · sample only';closeMenu();menuTrigger.focus();}});
bindMenuDismissal(document,{isOpen:()=>menuTrigger.getAttribute('aria-expanded')==='true',contains:n=>menu.element.contains(n)||menuTrigger.contains(n),close:closeMenu});
menuTrigger.onclick=()=>{if(menuTrigger.getAttribute('aria-expanded')==='true'){closeMenu();return;}menuTrigger.setAttribute('aria-expanded','true');menu.openAt({anchor:menuTrigger},{focusItem:'first'});};
menu.element.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeMenu();menuTrigger.focus();}else menu.navigation(e);});

const {relativeSliderValue}=await import(new URL('./relative-slider.js'+new URL(import.meta.url).search,import.meta.url));
const relative=$('relative-example'),relativeResult=$('relative-result');
let relativeBase=100;
relative.oninput=()=>{relative.style.setProperty('--hr-slider-position',((+relative.value+100)/2)+'%');relativeResult.textContent=Number(relativeSliderValue(relativeBase,+relative.value/100).toPrecision(4)).toString();};
relative.onchange=()=>{relativeBase=+relativeResult.textContent;relative.value=0;relative.style.setProperty('--hr-slider-position','50%');};

const reorderList=$('reorder-example');
let order=['Frequency response','Excursion','Group delay'];
function moveSample(from,to){if(from===to||to<0||to>=order.length)return;const [item]=order.splice(from,1);order.splice(to,0,item);renderReorder(item);}
function renderReorder(focus){
 reorderList.replaceChildren();
 for(const [i,label] of order.entries()){
  const row=make('div','','catalog-reorder-row'),handle=reorderHandle(document,{label:'Reorder '+label,index:i+1});row.append(handle,make('span',label));reorderList.append(row);
  handle.onkeydown=e=>{const target={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:order.length-1}[e.key];if(target!=null){e.preventDefault();moveSample(i,target);}};
  let drag=null;
  const clearDrag=()=>{if(!drag)return;for(const n of drag.nodes)n.style.transform='';row.classList.remove('catalog-dragging');drag=null;};
  handle.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();handle.focus({preventScroll:true});handle.setPointerCapture(e.pointerId);const nodes=[...reorderList.children];drag={pointer:e.pointerId,start:e.clientY,nodes,boxes:nodes.map(n=>n.getBoundingClientRect()),target:i};row.classList.add('catalog-dragging');};
  handle.onpointermove=e=>{if(!drag||e.pointerId!==drag.pointer)return;const {boxes,nodes}=drag,delta=e.clientY-drag.start;const center=boxes[i].top+boxes[i].height/2+delta;drag.target=boxes.reduce((best,r,j)=>Math.abs(center-r.top-r.height/2)<Math.abs(center-boxes[best].top-boxes[best].height/2)?j:best,i);const spacing=boxes.length>1?boxes[1].top-boxes[0].top:boxes[i].height;
   nodes.forEach((n,j)=>{const offset=j===i?delta:drag.target>i&&j>i&&j<=drag.target?-spacing:drag.target<i&&j>=drag.target&&j<i?spacing:0;n.style.transform='translateY('+offset+'px)';});};
  handle.onpointercancel=clearDrag;handle.onlostpointercapture=clearDrag;
  handle.onpointerup=e=>{if(!drag||e.pointerId!==drag.pointer)return;const target=drag.target;clearDrag();moveSample(i,target);};
  if(focus===label)handle.focus({preventScroll:true});
 }
}
renderReorder();
const {FORMAT_HISTORY}=await import(new URL('./format-history.js'+new URL(import.meta.url).search,import.meta.url));
for(const entry of FORMAT_HISTORY){const row=make('div','','catalog-history-row'),list=make('ul');for(const change of entry.changes)list.append(make('li',change));row.append(make('strong','V'+entry.version),list);$('component-change-history').append(row);}

const {createGraphSettings}=await import(new URL('./graph-settings.js'+new URL(import.meta.url).search,import.meta.url));
const sampleDefs=[{id:'response',label:'Frequency response'},{id:'excursion',label:'Excursion'},{id:'delay',label:'Group delay'}];
let sampleOrder=sampleDefs.map(d=>d.id);const sampleVisibility=new Set(sampleOrder);
createGraphSettings({trigger:$('open-graph-settings'),definitions:sampleDefs,getVisibility:()=>[...sampleVisibility],setVisible:(id,on)=>on?sampleVisibility.add(id):sampleVisibility.delete(id),restoreDefaults:()=>sampleDefs.forEach(d=>sampleVisibility.add(d.id)),getAxisConfig:()=>({}),getGraphUnit:()=>'',editAxes:()=>{},getRemember:()=>false,setRemember:()=>{},getSyncTrace:()=>false,setSyncTrace:()=>{},resetAxes:()=>{},getOrder:()=>sampleOrder,moveGraph:(id,delta)=>{const from=sampleOrder.indexOf(id),to=Math.max(0,Math.min(sampleOrder.length-1,from+delta));sampleOrder.splice(from,1);sampleOrder.splice(to,0,id);},resetOrder:()=>sampleOrder=sampleDefs.map(d=>d.id)});

const {DEFAULT_INPUT_DECIMALS,NUMERIC_FIELD_UNITS,formatNumericField,exactNumericField}=await import(new URL('./numeric-field-format.js'+new URL(import.meta.url).search,import.meta.url));
const {GRAPH_STANDARD}=await import(new URL('./graph-standard.js'+new URL(import.meta.url).search,import.meta.url));
const {formatStandardGraphValue,compactAxisNumber}=await import(new URL('./graph-controls.js'+new URL(import.meta.url).search,import.meta.url));
const {unitPreview}=await import(new URL('./unit-preferences.js'+new URL(import.meta.url).search,import.meta.url));
$('numeric-default').textContent='Default precision: '+DEFAULT_INPUT_DECIMALS+' decimals';
function formatRow(id,values){const row=make('tr');for(const value of values)row.append(make('td',String(value)));$(id).querySelector('tbody').append(row);}
for(const [name,raw,meta] of [['Volume (L)',45.12345,{unit:'L'}],['Area (cm²)',123.4567,{unit:'cm²'}],['Length (cm)',22.123456,{unit:'cm'}],['Qts',.37654,{key:'driver:Qts'}],['Qts zero',0,{key:'driver:Qts'}],['Compliance (m/N)',.0000001287,{unit:'m/N'}],['Power (W)',624.79,{unit:'W'}],['Count',4,{integer:true}],['Frequency (Hz)',23.456,{unit:'Hz'}]]){
 formatRow('numeric-examples',[name,exactNumericField(raw),formatNumericField(raw,{...meta,precision:DEFAULT_INPUT_DECIMALS}),formatNumericField(raw,{...meta,precision:'auto'})]);
}
for(const [unit,rule] of Object.entries(NUMERIC_FIELD_UNITS))formatRow('numeric-units',[unit,rule.decimals,rule.significant,formatNumericField(1.234567,{unit,precision:'auto'})]);
for(const preset of ['metric','imperial'])$('unit-presets').append(make('span',preset[0].toUpperCase()+preset.slice(1)+' · '+unitPreview(preset)));
for(const [quantity,rule] of Object.entries(GRAPH_STANDARD.quantities)){
 const panel=quantity==='relative-dB'?'rew-transfer':'',unit=quantity==='relative-dB'?'dB':quantity,sample=unit==='W'?.0257:unit==='ms'?.372:unit==='deg'?-123.456:12.34567;
 formatRow('graph-examples',[quantity,rule.decimals,formatStandardGraphValue(sample,unit,{panel}),formatStandardGraphValue(sample,unit,{panel,mode:'decimal'})]);
}
formatRow('graph-examples',['Missing','—',formatStandardGraphValue(NaN,'dB'),formatStandardGraphValue(NaN,'dB',{mode:'decimal'})]);
for(const value of [.0000234,.127,12.345,1234,1250000])$('axis-examples').append(make('span',value+' → '+compactAxisNumber(value)));
