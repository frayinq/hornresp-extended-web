const {validateGraphRangeRule,graphRangeRule}=await import(new URL("./graph-range-rules.js"+new URL(import.meta.url).search,import.meta.url));
const {reorderHandle}=await import(new URL("./format-components.js"+new URL(import.meta.url).search,import.meta.url));
const el=(doc,tag,cls,text)=>{
  const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;
};
/** A dedicated picker, not another graph toolbar. Existing axis editors are
 * opened sequentially (not as nested modals), then return to this panel. */
export function createGraphSettings({
  trigger,definitions,getVisibility,isAvailable=()=>true,setVisible,restoreDefaults,getAxisConfig,getGraphUnit,editAxes,
  getRemember,setRemember,getSyncTrace,setSyncTrace,resetAxes,getOrder,moveGraph,resetOrder,resetRowHeights,getRangeRules=()=>[],setRangeRules,document:doc=globalThis.document
}){
  const id='graph-settings-dialog';
  const dialog=el(doc,'dialog','hr-graph-settings');dialog.id=id;
  dialog.setAttribute('aria-labelledby','graph-settings-title');
  const title=el(doc,'h2','hr-format-title','Graph settings');title.id='graph-settings-title';
  const intro=el(doc,'div','');intro.append(title);
  const header=el(doc,'header','hr-graph-settings-header'),close=el(doc,'button','','Close');
  close.type='button';close.setAttribute('aria-label','Close graph settings');close.addEventListener('click',()=>dialog.close());
  header.append(intro,close);dialog.append(header);
  const content=el(doc,'div','hr-graph-settings-content');dialog.append(content);

  // One ordered list mirrors the actual chart grid; controls that do not
  // change that list live in distinct sections alongside it.
  const layout=el(doc,'section','hr-graph-settings-layout');content.append(layout);
  const rowHead=el(doc,'div','hr-graph-settings-list-header');
  const listTitle=el(doc,'h3','hr-format-section-title','Visible graphs');listTitle.id='graph-settings-visible-title';
  const count=el(doc,'output','hr-graph-settings-count hr-format-secondary');count.setAttribute('aria-live','polite');
  rowHead.append(listTitle,count);layout.append(rowHead);
  const list=el(doc,'div','hr-graph-settings-list');list.setAttribute('role','group');list.setAttribute('aria-labelledby',listTitle.id);layout.append(list);
  const defaults=el(doc,'button','','Reset visibility');defaults.type='button';
  defaults.title='Keep current axis limits';
  defaults.addEventListener('click',()=>{restoreDefaults();refresh();});
  const orderDefaults=el(doc,'button','','Reset order');orderDefaults.type='button';
  orderDefaults.hidden=typeof resetOrder!=='function';orderDefaults.title='Reset the order only';
  orderDefaults.addEventListener('click',()=>{resetOrder?.();refresh();});
  const rowDefaults=el(doc,'button','','Reset row heights');rowDefaults.type='button';
  rowDefaults.hidden=typeof resetRowHeights!=='function';rowDefaults.title='Restore automatic graph row heights; keep graph order and visibility';
  rowDefaults.addEventListener('click',()=>{resetRowHeights?.();refresh();});
  const layoutActions=el(doc,'div','hr-graph-settings-layout-actions hr-format-action-row');
  layoutActions.append(defaults,orderDefaults,rowDefaults);layout.append(layoutActions);
  const rows=new Map();
  const fullOrder=()=>getOrder?.()??[...rows.keys()];
  const availableOrder=()=>fullOrder().filter(id=>rows.has(id)&&isAvailable(id));
  function moveAvailable(id,target){
    const order=fullOrder(),available=availableOrder(),from=available.indexOf(id);
    if(from<0||target<0||target>=available.length||target===from)return;
    moveGraph?.(id,order.indexOf(available[target])-order.indexOf(id));
  }

  const sidebar=el(doc,'div','hr-graph-settings-sidebar');content.append(sidebar);
  const axisSection=el(doc,'section','hr-graph-settings-section');
  const axisTitle=el(doc,'h3','hr-format-section-title','Axis limits');
  const axisDefaults=el(doc,'button','','Reset axis limits');axisDefaults.type='button';axisDefaults.hidden=typeof resetAxes!=='function';axisDefaults.title='Reset frequency and temporary axis limits. Keep custom ranges.';axisDefaults.addEventListener('click',()=>{resetAxes?.();refresh();});
  const allAxes=el(doc,'button','hr-graph-settings-axes','Edit range…');allAxes.type='button';allAxes.setAttribute('aria-label','Edit shared frequency range');
  const axesSummary=el(doc,'span','hr-graph-settings-axis-status');
  const sharedText=el(doc,'div','hr-graph-settings-shared');
  const rangeText=el(doc,'span','hr-format-label','Shared frequency range');
  sharedText.append(rangeText,axesSummary);
  const axisActions=el(doc,'div','hr-graph-settings-axis-actions hr-format-action-row');axisActions.append(allAxes,axisDefaults);
  axisSection.append(axisTitle,sharedText,axisActions);sidebar.append(axisSection);

  const rulesSection=el(doc,'section','hr-graph-settings-section');rulesSection.hidden=typeof setRangeRules!=='function';
  rulesSection.append(el(doc,'h3','hr-format-section-title','Range rules'));
  const ruleList=el(doc,'div','hr-graph-range-list'),form=el(doc,'div','hr-graph-range-form');
  const graph=el(doc,'select'),value=el(doc,'select'),minimum=el(doc,'input'),maximum=el(doc,'input'),save=el(doc,'button','','Save rule'),cancelRule=el(doc,'button','','Cancel');
  minimum.type=maximum.type='number';minimum.step=maximum.step='any';save.type=cancelRule.type='button';
  const named=(label,node)=>{const wrap=el(doc,'label','hr-graph-range-field');wrap.append(el(doc,'span','',label),node);return wrap;};
  for(const def of definitions){if(!def.axes?.length)continue;const option=el(doc,'option','',def.label);option.value=def.id;graph.append(option);}
  function fillValues(){value.replaceChildren();for(const axis of definitions.find(d=>d.id===graph.value)?.axes??[]){const o=el(doc,'option','',(axis.label||'Value')+' ('+(axis.unit==='deg'?'°':axis.unit)+')');o.value=axis.unit;value.append(o);}}
  const hint=el(doc,'small','hr-format-secondary','Custom ranges stay set when axes are reset.');
  const errorRule=el(doc,'small','hr-signal-error');errorRule.setAttribute('role','alert');
  const ruleActions=el(doc,'div','hr-format-action-row');ruleActions.append(cancelRule,save);
  form.append(named('Graph',graph),named('Value',value),named('Minimum',minimum),named('Maximum',maximum),errorRule,ruleActions);form.hidden=true;
  const addRule=el(doc,'button','','Add range rule');addRule.type='button';
  rulesSection.append(ruleList,addRule,hint,form);if(setRangeRules)sidebar.append(rulesSection);
  let editingRule=null;
  function showRule(rule=null){editingRule=rule;if(rule)graph.value=rule.graph;fillValues();if(rule)value.value=rule.unit;minimum.value=rule?.min??'';maximum.value=rule?.max??'';errorRule.textContent='';form.hidden=false;addRule.hidden=true;graph.focus();}
  function closeRule(){form.hidden=true;addRule.hidden=false;editingRule=null;errorRule.textContent='';}
  graph.addEventListener('change',()=>{fillValues();minimum.value=maximum.value='';});
  value.addEventListener('change',()=>{minimum.value=maximum.value='';});
  addRule.addEventListener('click',()=>showRule());cancelRule.addEventListener('click',closeRule);
  save.addEventListener('click',()=>{const min=minimum.value.trim(),max=maximum.value.trim();const rule=min&&max&&validateGraphRangeRule(graph.value,value.value,Number(min),Number(max));if(!rule){errorRule.textContent='Enter valid minimum and maximum limits.';return;}const current=getRangeRules();if(graphRangeRule(current,rule.graph,rule.unit)&&(!editingRule||editingRule.graph!==rule.graph||editingRule.unit!==rule.unit)){errorRule.textContent='Edit the existing rule for this value.';return;}const next=current.filter(r=>!editingRule||r.graph!==editingRule.graph||r.unit!==editingRule.unit);closeRule();setRangeRules([...next,rule]);refresh();});
  function refreshRules(){if(!setRangeRules)return;ruleList.replaceChildren();for(const r of getRangeRules()){const name=definitions.find(d=>d.id===r.graph)?.label??r.graph;const row=el(doc,'div','hr-graph-range-row');const title=el(doc,'span','',name+' · '+r.unit);const bounds=el(doc,'small','hr-format-secondary',r.min+' to '+r.max);const edit=el(doc,'button','','Edit'),remove=el(doc,'button','hr-destructive-action','Remove');edit.type=remove.type='button';edit.setAttribute('aria-label','Edit '+name+' '+r.unit+' rule');remove.setAttribute('aria-label','Remove '+name+' '+r.unit+' rule');edit.addEventListener('click',()=>showRule(r));remove.addEventListener('click',()=>{closeRule();setRangeRules(getRangeRules().filter(a=>a.graph!==r.graph||a.unit!==r.unit));refresh();});const body=el(doc,'div');body.append(title,bounds);row.append(body,edit,remove);ruleList.append(row);}}
  const behavior=el(doc,'section','hr-graph-settings-section');behavior.append(el(doc,'h3','hr-format-section-title','Behavior'));
  const rememberLabel=el(doc,'label','hr-graph-settings-remember');
  const remember=el(doc,'input','');remember.type='checkbox';
  const rememberText=el(doc,'span','hr-format-label','Remember visible graphs');
  rememberText.append(el(doc,'small','hr-format-secondary','Keep the same graphs after reopening or refreshing.'));
  rememberLabel.append(remember,rememberText);behavior.append(rememberLabel);
  remember.addEventListener('change',()=>{setRemember?.(remember.checked);refresh();});
  rememberLabel.hidden=typeof setRemember!=='function';
  const syncLabel=el(doc,'label','hr-graph-settings-remember'),syncCheck=el(doc,'input','');syncCheck.type='checkbox';
  const syncText=el(doc,'span','hr-format-label','Synchronized trace cursor');syncText.append(el(doc,'small','hr-format-secondary','Hover over one graph to trace the same frequency in the others.'));
  syncLabel.append(syncCheck,syncText);behavior.append(syncLabel);syncLabel.hidden=typeof setSyncTrace!=='function';
  syncCheck.addEventListener('change',()=>{setSyncTrace?.(syncCheck.checked);refresh();});
  behavior.hidden=rememberLabel.hidden&&syncLabel.hidden;sidebar.append(behavior);
  const issue=el(doc,'p','hr-graph-settings-error');issue.setAttribute('role','alert');issue.hidden=true;sidebar.append(issue);
  const fmt=n=>Number(n).toLocaleString('en-GB',{maximumFractionDigits:3});
  const hz=n=>n>=1000?fmt(n/1000)+' kHz':fmt(n)+' Hz';
  let returning=false;
  function open(focus){
    if(dialog.open)return;
    if(doc.querySelector('dialog[open]'))return;
    refresh();issue.hidden=true;dialog.showModal();
    (focus??rows.get(availableOrder()[0])?.check??close).focus({preventScroll:true});
  }
  function openAxes(panel,unit,button,axisOnly){
    if(typeof editAxes!=='function')return;
    returning=true;dialog.close();
    try {
      const child=editAxes(panel,unit,button,axisOnly);
      if(child?.addEventListener)child.addEventListener('close',()=>{returning=false;open(button);},{once:true});
      else{returning=false;open(button);}
    }catch(error){returning=false;open(button);issue.hidden=false;issue.textContent=error?.message||'Unable to open graph axes.';}
  }
  allAxes.addEventListener('click',()=>openAxes(undefined,undefined,allAxes,'x'));
  allAxes.disabled=typeof editAxes!=='function';
  for(const def of definitions){
    const row=el(doc,'div','hr-graph-settings-row');row.dataset.graphId=def.id;
    const label=el(doc,'label','hr-graph-settings-check');const check=el(doc,'input','');check.type='checkbox';check.dataset.graphId=def.id;
    label.append(check,el(doc,'span','',def.label));row.append(label);
    list.append(row);
    check.addEventListener('change',()=>{setVisible(def.id,check.checked);refresh();});
    const handle=reorderHandle(doc,{className:'hr-graph-settings-drag',label:'Reorder '+def.label});
    handle.type='button';handle.title='Drag or use Up and Down to reorder';
    handle.setAttribute('aria-label','Reorder '+def.label);
    handle.hidden=typeof moveGraph!=='function';row.append(handle);
    handle.addEventListener('keydown',event=>{
      const order=availableOrder(),i=order.indexOf(def.id);
      const delta=event.key==='ArrowUp'?-1:event.key==='ArrowDown'?1:event.key==='Home'?-i:event.key==='End'?order.length-1-i:null;
      if(delta===null)return;
      event.preventDefault();if(delta){moveAvailable(def.id,i+delta);refresh();}handle.focus({preventScroll:true});
    });
    let drag=null;
    const clearDrag=()=>{
      if(!drag)return;
      drag.ghost?.remove();row.classList.remove('hr-graph-dragging');
      for(const entry of rows.values())entry.row.classList.remove('hr-graph-drop-before','hr-graph-drop-after');
      drag=null;
    };
    const preview=event=>{
      if(!drag)return;
      const other=[...list.children].filter(n=>n!==row&&!n.hidden);
      const index=other.findIndex(n=>event.clientY<n.getBoundingClientRect().top+n.getBoundingClientRect().height/2);
      drag.to=index<0?other.length:index;
      for(const n of other)n.classList.remove('hr-graph-drop-before','hr-graph-drop-after');
      if(drag.to<other.length)other[drag.to].classList.add('hr-graph-drop-before');
      else other.at(-1)?.classList.add('hr-graph-drop-after');
      if(drag.ghost)drag.ghost.style.top=(event.clientY-drag.offset)+'px';
    };
    handle.addEventListener('pointerdown',event=>{
      if(event.button!==0||typeof moveGraph!=='function')return;
      event.preventDefault();handle.focus({preventScroll:true});
      const order=availableOrder(),from=order.indexOf(def.id),r=row.getBoundingClientRect();
      drag={from,to:from,offset:event.clientY-r.top,ghost:null,start:event.clientY};
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove',event=>{
      if(!drag)return;
      if(!drag.ghost&&Math.abs(event.clientY-drag.start)<3)return;
      if(!drag.ghost){
        const r=row.getBoundingClientRect(),ghost=el(doc,'div','hr-graph-order-ghost',def.label);
        Object.assign(ghost.style,{left:r.left+'px',width:r.width+'px',height:r.height+'px'});
        dialog.append(ghost);drag.ghost=ghost;row.classList.add('hr-graph-dragging');
      }
      preview(event);
    });
    handle.addEventListener('pointerup',event=>{
      if(!drag)return;
      if(drag.ghost)preview(event);
      const target=drag.to,delta=target-drag.from;clearDrag();
      if(delta){moveAvailable(def.id,target);refresh();}
      handle.focus({preventScroll:true});
    });
    handle.addEventListener('pointercancel',clearDrag);
    handle.addEventListener('lostpointercapture',clearDrag);
    rows.set(def.id,{def,check,row,handle});
  }
  function refresh(){
    refreshRules();
    const visible=new Set(getVisibility());
    for(const [id,{check,row}] of rows){check.checked=visible.has(id);row.hidden=!isAvailable(id);}
    const order=getOrder?.()??[...rows.keys()];
    // Avoid unnecessary node moves on visibility updates and preserve focus.
    for(const [index,id] of order.entries()){
      const entry=rows.get(id);if(!entry)continue;
      if(list.children[index]!==entry.row)list.insertBefore(entry.row,list.children[index]??null);
      
    }
    const frequency=getAxisConfig()?.frequency??{};
    axesSummary.textContent=Number.isFinite(frequency.min)&&Number.isFinite(frequency.max)?hz(frequency.min)+' – '+hz(frequency.max):'Automatic';
    const available=availableOrder();
    count.textContent=available.filter(id=>visible.has(id)).length+' of '+available.length;
    remember.checked=!!getRemember?.();syncCheck.checked=getSyncTrace?.()!==false;
  }
  dialog.addEventListener('close',()=>{
    if(!returning&&!doc.querySelector('dialog[open]'))trigger?.focus({preventScroll:true});
  });
  trigger?.setAttribute('aria-haspopup','dialog');trigger?.setAttribute('aria-controls',id);
  trigger?.addEventListener('click',()=>open());
  doc.body.append(dialog);
  refresh();
  return {open,refresh,dialog};
}
