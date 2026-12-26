const el=(doc,tag,cls,text)=>{
  const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;
};
/** A dedicated picker, not another graph toolbar. Existing axis editors are
 * opened sequentially (not as nested modals), then return to this panel. */
export function createGraphSettings({
  trigger,definitions,getVisibility,setVisible,restoreDefaults,getAxisConfig,getGraphUnit,editAxes,
  getRemember,setRemember,getSyncTrace,setSyncTrace,resetAxes,document:doc=globalThis.document
}){
  const id='graph-settings-dialog';
  const dialog=el(doc,'dialog','hr-graph-settings');dialog.id=id;
  dialog.setAttribute('aria-labelledby','graph-settings-title');
  const title=el(doc,'h2','','Graph settings');title.id='graph-settings-title';
  const subtitle=el(doc,'p','','Choose which graphs appear. Changes apply immediately.');
  const intro=el(doc,'div','');intro.append(title,subtitle);
  const header=el(doc,'header','hr-graph-settings-header'),close=el(doc,'button','','Close');
  close.type='button';close.setAttribute('aria-label','Close graph settings');close.addEventListener('click',()=>dialog.close());
  header.append(intro,close);dialog.append(header);
  const content=el(doc,'div','hr-graph-settings-content');dialog.append(content);
  const rowHead=el(doc,'div','hr-graph-settings-list-header');
  const listTitle=el(doc,'h3','','Visible graphs');listTitle.id='graph-settings-visible-title';
  const count=el(doc,'output','hr-graph-settings-count');count.setAttribute('aria-live','polite');
  const defaults=el(doc,'button','hr-graph-settings-small','Reset visibility');defaults.type='button';
  defaults.title='Leaves axis ranges unchanged';
  defaults.addEventListener('click',()=>{restoreDefaults();refresh();});
  const axisDefaults=el(doc,'button','hr-graph-settings-small','Reset axis limits');axisDefaults.type='button';axisDefaults.hidden=typeof resetAxes!=='function';axisDefaults.title='Restore default shared frequency range and all automatic vertical axes';axisDefaults.addEventListener('click',()=>{resetAxes?.();refresh();});
  rowHead.append(listTitle,count,defaults,axisDefaults);content.append(rowHead);
  const list=el(doc,'div','hr-graph-settings-list');list.setAttribute('role','group');list.setAttribute('aria-labelledby',listTitle.id);content.append(list);
  const rows=new Map();
  const allAxes=el(doc,'button','hr-graph-settings-axes','Edit range…');allAxes.type='button';allAxes.setAttribute('aria-label','Edit shared frequency range');
  const axesSummary=el(doc,'span','hr-graph-settings-axis-status');
  const axisSection=el(doc,'section','hr-graph-settings-shared');
  const sharedText=el(doc,'div','');sharedText.append(el(doc,'strong','','Shared frequency range'),axesSummary);
  axisSection.append(sharedText,allAxes);content.append(axisSection);
  const rememberLabel=el(doc,'label','hr-graph-settings-remember');
  const remember=el(doc,'input','');remember.type='checkbox';
  const rememberText=el(doc,'span','','Remember visible graphs');
  rememberText.append(el(doc,'small','','Keep this selection after refreshing or reopening.'));
  rememberLabel.append(remember,rememberText);content.append(rememberLabel);
  remember.addEventListener('change',()=>{setRemember?.(remember.checked);refresh();});
  rememberLabel.hidden=typeof setRemember!=='function';
  const syncLabel=el(doc,'label','hr-graph-settings-remember'),syncCheck=el(doc,'input','');syncCheck.type='checkbox';const syncText=el(doc,'span','','Synchronized trace cursor');syncText.append(el(doc,'small','','Trace the same frequency in all graphs.'));syncLabel.append(syncCheck,syncText);content.append(syncLabel);syncLabel.hidden=typeof setSyncTrace!=='function';syncCheck.addEventListener('change',()=>{setSyncTrace?.(syncCheck.checked);refresh();});
  const issue=el(doc,'p','hr-graph-settings-error');issue.setAttribute('role','alert');issue.hidden=true;content.append(issue);
  const fmt=n=>Number(n).toLocaleString('en-GB',{maximumFractionDigits:3});
  const hz=n=>n>=1000?fmt(n/1000)+' kHz':fmt(n)+' Hz';
  let returning=false;
  function open(focus){
    if(dialog.open)return;
    if(doc.querySelector('dialog[open]'))return;
    refresh();issue.hidden=true;dialog.showModal();
    (focus??rows.values().next().value?.check??close).focus({preventScroll:true});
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
    rows.set(def.id,{def,check});
  }
  function refresh(){
    const visible=new Set(getVisibility());
    for(const [id,{check}] of rows)check.checked=visible.has(id);
    const frequency=getAxisConfig()?.frequency??{};
    axesSummary.textContent=Number.isFinite(frequency.min)&&Number.isFinite(frequency.max)?hz(frequency.min)+' – '+hz(frequency.max):'Automatic';
    count.textContent=visible.size+' / '+rows.size;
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
