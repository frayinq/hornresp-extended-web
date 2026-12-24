const {cleanHighpass,renderHighpassControls}=await import(new URL("./highpass.js"+new URL(import.meta.url).search,import.meta.url));
const blank=()=>({delayMs:0,filters:[]});
const bounds={hz:[1,40000],db:[-24,24],q:[.05,50],delayMs:[0,10000]};
const maxBands=64;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=x=>!!x && typeof x==='object' && !Array.isArray(x);
function value(key,x){
  const [lo,hi]=bounds[key];
  if(!Number.isFinite(x)||x<lo||x>hi) throw new Error('Enter a '+key+' value between '+lo+' and '+hi+'.');
  return x;
}
function channel(c){
  if(!plain(c))throw new Error('Invalid Signal channel.');
  const delayMs=value('delayMs',c.delayMs??0), list=c.filters??[];
  if(!Array.isArray(list)||list.length>maxBands)throw new Error('Use up to 64 EQ bands per channel.');
  const highpass=cleanHighpass(c.highpass);
  return {delayMs,...(highpass?{highpass}:{}),filters:list.map(b=>{
    if(!plain(b)||(own(b,'enabled')&&typeof b.enabled!=='boolean'))throw new Error('Invalid EQ band.');
    return {hz:value('hz',b.hz),db:value('db',b.db),q:value('q',b.q),enabled:b.enabled!==false};
  })};
}
const empty=c=>c.delayMs===0&&!c.filters.length&&!c.highpass;
export function cleanSignal(raw,count){
  if(raw==null)return undefined;
  if(!plain(raw)||(own(raw,'independent')&&typeof raw.independent!=='boolean'))throw new Error('Invalid Signal settings.');
  const system=channel(raw.system??{});
  const independent=count>1&&raw.independent===true;
  const keys=raw.mounts??{};
  if(!plain(keys))throw new Error('Invalid driver Signal settings.');
  const mounts={};
  for(const [key,v] of Object.entries(keys)){
    const i=Number(key);
    if(!Number.isSafeInteger(i)||i<1||i>count||String(i)!==key)throw new Error('Signal settings refer to a mount that does not exist.');
    if(count>1&&!independent)throw new Error('Separate amplifier channels are required for per-driver Signal settings.');
    const c=channel(v);
    if(!empty(c))mounts[key]=c;
  }
  if(empty(system)&&!independent&&!Object.keys(mounts).length)return undefined;
  return {system,independent,mounts};
}
const el=(tag,caption,cls)=>{
  const n=document.createElement(tag);
  if(caption!=null)n.textContent=caption;
  if(cls)n.className=cls;
  return n;
};
export function showSignal(dialog,{record,apply,embedded=false}){
  const rows=record.drivers?.rows??[{mount:'single'}],count=rows.length;
  const draft=cleanSignal(record.signal,count)??{system:blank(),independent:false,mounts:{}};
  const invoker=document.activeElement;
  let target='system';
  dialog.replaceChildren();
  const form=el('form',null,'hr-signal-form');
  const title=el('h2','Signal · Filters and delay');
  title.id=embedded?'hr-signal-inline-title':'hr-signal-title';
  const hint=el('p','Parametric peaking EQ changes both gain and phase. Settings are saved with this record.');
  const address=el('label','Apply to ');
  const select=el('select');
  address.append(select);
  const modeLabel=el('label',null,'hr-signal-mode');
  const independent=el('input');
  independent.type='checkbox';independent.checked=draft.independent;
  modeLabel.append(independent,document.createTextNode(' Separate amplifier channel for each mount'));
  const modelNote=el('p','Enable separate channels to EQ or delay individual mounts. This takes the place of shared series/parallel wiring while active. An isobaric pair stays on one channel.');
  const content=el('div',null,'hr-signal-editor');
  const footnote=el('p','Delay is relative to the drive signal. A delay on every driver equally won’t change SPL magnitude.');
  const status=el('p',null,'hr-signal-error');status.setAttribute('role','alert');
  const actions=el('div',null,'editor-actions');
  const reset=btn('Clear all');
  const cancel=btn(embedded?'Reset draft':'Cancel',()=>{
    if(embedded)showSignal(dialog,{record,apply,embedded});else dialog.close();
  });
  const save=el('button','Apply');save.type='submit';
  actions.append(reset,cancel,save);
  if(!embedded)form.append(title);
  form.append(hint);
  if(count>1)form.append(modeLabel,modelNote);
  form.append(address,content,footnote,status,actions);
  dialog.append(form);
  if(!embedded)dialog.setAttribute('aria-labelledby',title.id);
  function btn(label,fn){
    const b=el('button',label);b.type='button';if(fn)b.addEventListener('click',fn);return b;
  }
  function num(key,n,title,change,step='any'){
    const input=el('input');input.type='number';input.required=true;
    input.min=bounds[key][0];input.max=bounds[key][1];input.step='any';
    if(step!=='any')input.dataset.desktopWheelStep=step;
    input.value=String(n);input.setAttribute('aria-label',title);input.title=title;
    input.addEventListener('input',()=>change(input.valueAsNumber));
    return input;
  }
  function valid(){if(form.reportValidity())return true;return false;}
  function setOpt(){
    select.replaceChildren(new Option('Entire system','system'));
    if(count===1||draft.independent)rows.forEach((r,i)=>select.add(
      new Option((r.mount==='isobaric'?'Isobaric pair ':'Driver ')+(i+1),String(i+1))));
    select.value=target;
  }
  function render(){
    content.replaceChildren();
    const c=target==='system'?draft.system:(draft.mounts[target]??=blank());
    const delayLabel=el('label','Delay','hr-signal-delay');
    const withUnit=(input,unit)=>{const wrap=el('span',null,'hr-unit-entry');wrap.append(input,el('span',unit,'hr-input-unit'));return wrap;};
    const delay=num('delayMs',c.delayMs,'Delay (ms)',v=>c.delayMs=v,'0.1');
    delayLabel.append(withUnit(delay,'ms'));content.append(delayLabel);
    renderHighpassControls(content,{initial:c.highpass,onChange:hp=>{if(hp)c.highpass=hp;else delete c.highpass;}});
    if(c.filters.length){
      const table=el('table',null,'hr-signal-table');
      const headings=table.createTHead().insertRow();
      for(const name of ['On','Frequency','Gain','Q','']){const th=el('th',name);th.scope='col';headings.append(th);}
      const body=table.createTBody();
      c.filters.forEach((b,i)=>{
        const row=body.insertRow(), index=i+1;
        const on=el('input');on.type='checkbox';on.checked=b.enabled;on.setAttribute('aria-label','Enable EQ band '+index);
        on.addEventListener('change',()=>{b.enabled=on.checked;});
        row.insertCell().append(on);
        row.insertCell().append(withUnit(num('hz',b.hz,'Band '+index+' frequency (Hz)',v=>b.hz=v,'1'),'Hz'));
        row.insertCell().append(withUnit(num('db',b.db,'Band '+index+' gain (dB)',v=>b.db=v,'0.5'),'dB'));
        row.insertCell().append(num('q',b.q,'Band '+index+' Q',v=>b.q=v,'0.1'));
        const remove=btn('Remove',()=>{c.filters.splice(i,1);render();});
        remove.setAttribute('aria-label','Remove EQ band '+index);
        row.insertCell().append(remove);
      });
      content.append(table);
    }
    const add=btn('Add EQ band',()=>{
      if(!valid())return;
      c.filters.push({hz:80,db:0,q:1,enabled:true});render();
      content.querySelector('[aria-label="Band '+c.filters.length+' frequency (Hz)"]')?.focus({preventScroll:true});
    });
    add.disabled=c.filters.length>=maxBands;
    content.append(add);
  }
  select.addEventListener('change',()=>{
    if(!valid()){select.value=target;return;}
    target=select.value;render();
  });
  independent.addEventListener('change',()=>{
    if(!valid()){independent.checked=draft.independent;return;}
    draft.independent=independent.checked;
    // Retain these drafts if the user toggles back before committing.
    if(!draft.independent)target='system';
    setOpt();render();
  });
  reset.addEventListener('click',()=>{
    draft.system=blank();draft.mounts={};draft.independent=false;
    independent.checked=false;target='system';setOpt();render();status.textContent='';
  });
  form.addEventListener('submit',e=>{
    e.preventDefault();
    try{
      apply(cleanSignal({...draft,mounts:count===1||draft.independent?draft.mounts:{}},count));
      if(!embedded)dialog.close();
    }catch(error){status.textContent=error.message;}
  });
  setOpt();render();
  if(!embedded){
    dialog.addEventListener('close',()=>invoker?.isConnected&&invoker.focus({preventScroll:true}),{once:true});
    dialog.showModal();select.focus({preventScroll:true});
  }
}
