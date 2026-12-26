const {reorderHandle}=await import(new URL("./format-components.js"+new URL(import.meta.url).search,import.meta.url));
const {updateLocalClearButton}=await import(new URL("./local-clear-undo.js"+new URL(import.meta.url).search,import.meta.url));
const {formatNumericField,exactNumericField,normalAdjustmentFloor,numericAdjustmentActive}=await import(new URL("./numeric-field-format.js"+new URL(import.meta.url).search,import.meta.url));
const {cleanHighpass,slopesFor,roundQ}=await import(new URL("./highpass.js"+new URL(import.meta.url).search,import.meta.url));
const blank=()=>({delayMs:0,filters:[]});
const bounds={hz:[1,40000],db:[-24,24],q:[.05,50],delayMs:[0,20000]};
const maxBands=256;
const filterTypes={peaking:"Peak",highpass:"High-pass",lowpass:"Low-pass",highshelf:"High shelf",lowshelf:"Low shelf",notch:"Notch"};
const isPass=type=>type==="highpass"||type==="lowpass";
const profiles={butterworth:"Butterworth",linkwitzRiley:"Linkwitz–Riley",custom:"Custom Q"};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=x=>!!x && typeof x==='object' && !Array.isArray(x);
// Creation defaults only. Import/validation never modifies stored filters.
// Changing type replaces the old type's defaults with its new counterparts;
// use compatible, explicitly different values when they already exist.
const filterDefaults={
  peaking:{hz:45,db:0,q:1},
  highpass:{hz:30,profile:'linkwitzRiley',slope:24},
  lowpass:{hz:80,profile:'linkwitzRiley',slope:24},
  lowshelf:{hz:30,db:0,q:.707},
  highshelf:{hz:70,db:0,q:.707},
  notch:{hz:50,q:5}
};
// Auto-generated frequencies have draft-lifetime provenance only. No
// solver/profile format field is needed, and a loaded row is always manual.
const autoSeededFrequency=new WeakMap();
export function markSignalFrequencyEdited(filter){autoSeededFrequency.delete(filter);}
const cleanFilterFrequencyLadder=[
  ...Array.from({length:11},(_,i)=>(i+6)*5), // 30,35,...80
  ...Array.from({length:42},(_,i)=>90+i*10), // 90,...500
  ...Array.from({length:20},(_,i)=>525+i*25),
  ...Array.from({length:80},(_,i)=>1050+i*50),
  ...Array.from({length:350},(_,i)=>5100+i*100)
];
export function nextSignalFilterFrequency(type,filters=[],previous=null){
  const start=filterDefaults[type]?.hz;if(start===undefined)throw new Error('Invalid filter type.');
  const used=new Set(filters.filter(b=>b!==previous&&(b.type??'peaking')===type&&Number.isFinite(b.hz)).map(b=>b.hz));
  const after=Math.max(start-1,...used);
  const available=hz=>hz>=start&&hz<=bounds.hz[1]&&!used.has(hz);
  // Continue upward from existing same-type frequencies; when the upper
  // endpoint is reached, fill a clean available gap instead of duplicating.
  const next=cleanFilterFrequencyLadder.find(hz=>hz>after&&available(hz))??cleanFilterFrequencyLadder.find(available);
  if(next!==undefined)return next;
  for(let hz=start;hz<=bounds.hz[1];hz++)if(available(hz))return hz;
  return start; // Unreachable within the supported 256-filter chain.
}
export function newSignalFilter(type='peaking',previous=null,filters=[]){
  if(!own(filterDefaults,type))throw new Error('Invalid filter type.');
  const next={type,...filterDefaults[type],hz:nextSignalFilterFrequency(type,filters,previous),enabled:previous?.enabled!==false};
  const oldType=previous?.type??'peaking';
  const wasAuto=previous&&autoSeededFrequency.get(previous)===previous.hz;
  if(!previous||!own(filterDefaults,oldType)){autoSeededFrequency.set(next,next.hz);return next;}
  if(type===oldType){
    const same={...structuredClone(previous),type,enabled:previous.enabled!==false};
    if(wasAuto)autoSeededFrequency.set(same,same.hz);
    return same;
  }
  const old=filterDefaults[oldType];
  // A manually entered or loaded frequency survives every type switch,
  // even when it happens to equal the original default.
  if(!wasAuto&&Number.isFinite(previous.hz)&&previous.hz>=bounds.hz[0]&&previous.hz<=bounds.hz[1])next.hz=previous.hz;
  else autoSeededFrequency.set(next,next.hz);
  for(const key of ['db','q']){
    if(!own(next,key)||!own(old,key)||!Number.isFinite(previous[key])||previous[key]===old[key])continue;
    const [lo,hi]=bounds[key];if(previous[key]>=lo&&previous[key]<=hi)next[key]=previous[key];
  }
  if(isPass(type)&&isPass(oldType)){
    if(previous.profile!==old.profile&&own(profiles,previous.profile))next.profile=previous.profile;
    if(previous.slope!==old.slope&&slopesFor(next.profile).includes(previous.slope))next.slope=previous.slope;
    if(next.profile==='custom')next.qs=Array.from({length:Math.floor(next.slope/12)},(_,i)=>{
      const q=previous.qs?.[i];return Number.isFinite(q)&&q>=.05&&q<=50?q:.707;
    });
  }
  return next;
}

// Reorder only the active channel's existing objects. Moving a filter must
// never regenerate defaults, enable it, or change any of its parameters.
export function moveSignalFilter(channel,from,to){
  const filters=channel?.filters,n=filters?.length??0;
  if(!Array.isArray(filters)||!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=n||to>=n||from===to)return false;
  filters.splice(to,0,filters.splice(from,1)[0]);
  return true;
}

// Presentation order only: pointer capture and actual filter array remain
// untouched until the drop is committed.
export function previewFilterOrder(count,from,to){
  const order=Array.from({length:count},(_,i)=>i);
  if(from!==to&&Number.isInteger(from)&&Number.isInteger(to)&&from>=0&&to>=0&&from<count&&to<count)
    order.splice(to,0,order.splice(from,1)[0]);
  return order;
}

function value(key,x){
  const [lo,hi]=bounds[key];
  if(!Number.isFinite(x)||x<lo||x>hi) throw new Error('Enter a '+key+' value between '+lo+' and '+hi+'.');
  return x;
}
function channel(c){
  if(!plain(c))throw new Error('Invalid Signal channel.');
  const delayMs=value('delayMs',c.delayMs??0), list=c.filters??[];
  if(!Array.isArray(list)||list.length>maxBands)throw new Error('Use up to '+maxBands+' filters per channel.');
  const highpass=cleanHighpass(c.highpass);
  return {delayMs,...(highpass?{highpass}:{}),filters:list.map(b=>{
    if(!plain(b)||(own(b,'enabled')&&typeof b.enabled!=='boolean'))throw new Error('Invalid EQ band.');
    const type=b.type??'peaking';
    if(!own(filterTypes,type))throw new Error('Invalid filter type.');
    if(isPass(type))return {type,...cleanHighpass(b),enabled:b.enabled!==false};
    return {...(own(b,'type')?{type}:{}),hz:value('hz',b.hz),...(type==='notch'?{}:{db:value('db',b.db)}),q:value('q',b.q),enabled:b.enabled!==false};
  })};
}
// Xmax drive estimation edits only the primary system HPF, not the rest of the chain.
export function primarySystemHighpass(channel){
  return channel?.highpass??channel?.filters?.find(b=>b.type==='highpass'&&b.enabled!==false);
}
export function setPrimarySystemHighpass(channel,config){
  const i=channel.filters?.findIndex(b=>b.type==='highpass'&&b.enabled!==false)??-1;
  if(channel.highpass){
    if(config)channel.highpass=cleanHighpass(config);else delete channel.highpass;
  }else if(i>=0){
    if(config)channel.filters[i]={type:'highpass',...cleanHighpass(config),enabled:true};
    else channel.filters.splice(i,1);
  }else if(config)(channel.filters??=[]).push({type:'highpass',...cleanHighpass(config),enabled:true});
  return channel;
}
export function activeHighpasses(channel){
  return [channel?.highpass,...(channel?.filters??[]).filter(b=>b.type==='highpass'&&b.enabled!==false)].filter(Boolean);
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
const signalClearUndo=new WeakMap();
const signalSignature=(signal,count)=>JSON.stringify([count,signal??null]);
function hasSignalInputs(signal){
  const contains=channel=>!!(channel&&(channel.filters?.length||channel.highpass||channel.delayMs));
  return contains(signal?.system)||Object.values(signal?.mounts??{}).some(contains);
}
function editableSignalDraft(raw,count){
  const draft=cleanSignal(raw,count)??{system:blank(),independent:false,mounts:{}};
  // Legacy dedicated HPF and single-mount chains are equivalent to a serial
  // system chain. The exact saved representation is retained in an Undo backup.
  const migrate=c=>{
    if(c.highpass){c.filters.push({type:'highpass',...c.highpass,enabled:true});delete c.highpass;}
    return c;
  };
  migrate(draft.system);
  Object.values(draft.mounts).forEach(migrate);
  if(count===1&&draft.mounts['1']){
    const local=draft.mounts['1'];draft.system.delayMs+=local.delayMs;
    draft.system.filters.push(...local.filters);delete draft.mounts['1'];
  }
  return draft;
}
export function showSignal(dialog,{record,apply,embedded=false,undoOwner=record,isCurrent=()=>true,getCurrentSignal=null}){
  const rows=record.drivers?.rows??[{mount:'single'}],count=rows.length;
  const draft=editableSignalDraft(record.signal,count);
  let clearUndo=signalClearUndo.get(undoOwner);
  if(clearUndo&&clearUndo.expected!==signalSignature(record.signal,count)){
    signalClearUndo.delete(undoOwner);clearUndo=null;
  }
  const invoker=document.activeElement;
  let target='system';
  dialog.replaceChildren();
  const form=el('form',null,'hr-signal-form');
  const title=el('h2','Signal · Filters and delay');
  title.id=embedded?'hr-signal-inline-title':'hr-signal-title';
  const hint=el('p','Settings are saved with this record.');
  const address=el('label',null,'hr-signal-target');address.append(el('span','Channel'));
  const select=el('select');
  address.append(select);
  const modeLabel=el('label',null,'hr-signal-mode');
  const independent=el('input');
  independent.type='checkbox';independent.checked=draft.independent;
  modeLabel.append(independent,document.createTextNode(' Separate amplifier channel for each mount'));
  const modelNote=el('p','Separate channels bypass shared mount wiring. An isobaric pair stays on one channel.');
  modelNote.className='hr-signal-routing-note';
  const content=el('div',null,'hr-signal-editor');
  
  const status=el('p',null,'hr-signal-error');status.setAttribute('role','alert');
  const reset=btn('Clear all filters');
  let lastApplied=JSON.stringify(record.signal);
  const committedSignal=()=>lastApplied===undefined?undefined:JSON.parse(lastApplied);
  function invalidateSignalUndo(){clearUndo=null;signalClearUndo.delete(undoOwner);}
  function updateReset(){
    updateLocalClearButton(reset,{baseClass:"hr-signal-clear",clearLabel:"Clear all filters",
      clearTitle:"Clear filters and delay on every channel",undoTitle:"Restore cleared filters and delay",
      canClear:hasSignalInputs(draft),canUndo:!!clearUndo});
  }
  function ensureCurrent(){
    if(!isCurrent()||(getCurrentSignal&&JSON.stringify(getCurrentSignal())!==lastApplied)){
      invalidateSignalUndo();updateReset();
      throw new Error("The active signal configuration changed. Reopen Signal to edit it.");
    }
  }
  function commit(mode='edit',restored=undefined){
    try{
      ensureCurrent();
      const next=mode==='undo'?restored:cleanSignal({...draft,mounts:count===1||draft.independent?draft.mounts:{}},count);
      const key=JSON.stringify(next);
      if(key!==lastApplied){
        if(mode==='edit')invalidateSignalUndo();
        apply(next);lastApplied=key;
      }
      status.textContent='';updateReset();return true;
    }catch(error){status.textContent=error.message;return false;}
  }
  if(!embedded)form.append(title,hint);
  const routing=el('div',null,'hr-signal-routing');
  if(count>1){routing.append(modeLabel,address,modelNote);form.append(routing);}
  const reorderStatus=el('span',null,'editor-tip');reorderStatus.setAttribute('role','status');reorderStatus.setAttribute('aria-live','polite');
  form.append(content,status,reorderStatus);
  if(!embedded)form.append(btn('Close',()=>dialog.close()));
  dialog.append(form);
  if(!embedded)dialog.setAttribute('aria-labelledby',title.id);
  function btn(label,fn){
    const b=el('button',label);b.type='button';if(fn)b.addEventListener('click',fn);return b;
  }
  function num(key,n,title,change,step='any'){
    const input=el('input');input.type='number';input.required=true;
    input.min=bounds[key][0];input.max=bounds[key][1];input.step='any';
    if(step!=='any')input.dataset.desktopWheelStep=step;
    if(key==='q')input.dataset.desktopWheelFineMinimum='.001';
    input.dataset.desktopWheelFloor=String(normalAdjustmentFloor({key:'signal:'+key,unit:key==='delayMs'?'ms':key==='hz'?'Hz':key==='db'?'dB':'',step:Number(step)}));
    if(key==='hz')input.dataset.desktopWheelPolicy='frequency';else if(key==='db')input.dataset.desktopWheelPolicy='db';
    const quantity={hz:'frequency',db:'gain',q:'q',delayMs:'delay'}[key];
    const format=v=>formatNumericField(v,{quantity,key:'signal:'+key,min:bounds[key][0],max:bounds[key][1]});
    let exact=n;
    input.value=format(exact);input.setAttribute('aria-label',title);input.title=title;
    const reveal=()=>{if(input.value===format(exact))input.value=exactNumericField(exact);};
    input.addEventListener('focus',()=>{if(!numericAdjustmentActive())reveal();});input.addEventListener('numeric-step-start',reveal);
    input.addEventListener('input',()=>{exact=key==='q'?roundQ(input.valueAsNumber):input.valueAsNumber;change(exact);if(input.checkValidity()&&form.checkValidity())commit();});
    const restoreDisplay=()=>{if(input.checkValidity()&&Number.isFinite(exact))input.value=format(exact);};
    input.addEventListener('numeric-step-end',restoreDisplay);input.addEventListener('blur',restoreDisplay);
    return input;
  }
  function valid(){if(form.reportValidity())return true;return false;}
  function setOpt(){
    select.replaceChildren(new Option('Entire system','system'));
    address.hidden=!draft.independent;modelNote.hidden=!draft.independent;
    if(draft.independent)rows.forEach((r,i)=>select.add(
      new Option((r.mount==='isobaric'?'Isobaric pair ':'Driver ')+(i+1),String(i+1))));
    select.value=target;
  }
  function render(){
    content.replaceChildren();
    const c=target==='system'?draft.system:(draft.mounts[target]??=blank());
    const delayLabel=el('label',null,'hr-signal-delay hr-format-aligned-values');
    const delayCaption=el('span','Delay');delayLabel.append(delayCaption);
    const delayHint='Delay is relative to the drive signal. An equal delay on every driver does not change SPL magnitude.';
    delayCaption.title=delayHint;
    const withUnit=(input,unit)=>{const wrap=el('span',null,'hr-unit-entry');wrap.append(input,el('span',unit,'hr-input-unit'));return wrap;};
    const delay=num('delayMs',c.delayMs,'Delay (ms)',v=>c.delayMs=v,'0.1');
    delay.title=delayHint;delayLabel.append(withUnit(delay,'ms'));
    const chain=el('section',null,'hr-signal-chain');
    const list=el('div',null,'hr-signal-filter-list');
    list.dataset.stageQ=String(c.filters.some(b=>isPass(b.type)&&b.profile==='custom'&&b.qs?.length));
    // One header and one shared column grid across every filter family.
    if(c.filters.length){
      const header=el('div',null,'hr-signal-filter-columns');header.setAttribute('aria-hidden','true');
      for(const name of ['#','On','Type','Frequency','Gain / profile','Q / slope','', ''])header.append(el('span',name));
      list.append(header);chain.append(list);
    }
    function reorder(from,to){
      if(!valid()||!moveSignalFilter(c,from,to))return;
      const scroll=chain.scrollLeft;
      render();commit();
      content.querySelector('.hr-signal-chain').scrollLeft=scroll;
      content.querySelector('[data-filter-order="'+to+'"]')?.focus({preventScroll:true});
      reorderStatus.textContent='Filter '+(from+1)+' moved to position '+(to+1)+'.';
    }
    function bindReorder(handle,item,index){
      handle.dataset.filterOrder=String(index);
      handle.setAttribute('aria-label','Reorder filter '+(index+1)+' of '+c.filters.length);
      handle.title='Drag to reorder. Up / Down arrows when focused.';
      handle.disabled=c.filters.length<2;
      handle.addEventListener('keydown',event=>{
        const to=event.key==='ArrowUp'?index-1:event.key==='ArrowDown'?index+1:event.key==='Home'?0:event.key==='End'?c.filters.length-1:null;
        if(to===null)return;event.preventDefault();reorder(index,to);
      });
      let drag=null,frame=0;
      const rowNodes=()=>[...list.querySelectorAll('.hr-signal-filter')];
      function clearPreview(){
        rowNodes().forEach((node,i)=>{
          node.style.removeProperty('order');
          node.querySelector('.hr-filter-order-number').textContent=String(i+1);
        });
      }
      function preview(){
        if(!drag?.moved)return;
        // Hold initial midpoints in list-relative coordinates. Moving the
        // ghost cannot move its own drop thresholds; scrolling still can.
        const y=drag.y-list.getBoundingClientRect().top;
        const at=drag.midpoints.findIndex(mid=>y<mid);
        const to=at<0?drag.midpoints.length:at;
        if(to===drag.to)return;
        drag.to=to;
        const nodes=rowNodes(),order=previewFilterOrder(nodes.length,index,to);
        for(const [position,i] of order.entries()){
          nodes[i].style.order=String(position+1);
          nodes[i].querySelector('.hr-filter-order-number').textContent=String(position+1);
        }
      }
      function scrollFrame(){
        frame=0;if(!drag?.moved)return;
        const scroller=drag.scroller;
        if(scroller){
          const r=scroller.getBoundingClientRect(),top=Math.max(0,r.top),bottom=Math.min(innerHeight,r.bottom),edge=28;
          const dy=drag.y<top+edge?-Math.min(12,Math.max(0,(top+edge-drag.y)/3)):drag.y>bottom-edge?Math.min(12,Math.max(0,(drag.y-bottom+edge)/3)):0;
          if(dy){scroller.scrollTop+=dy;preview();}
        }
        frame=requestAnimationFrame(scrollFrame);
      }
      handle.addEventListener('pointerdown',event=>{
        if(event.button!==0||event.isPrimary===false||drag||!valid())return;
        let scroller=item.parentElement;
        while(scroller&&!(scroller.scrollHeight>scroller.clientHeight&&/auto|scroll/.test(getComputedStyle(scroller).overflowY)))scroller=scroller.parentElement;
        const top=list.getBoundingClientRect().top;
        const midpoints=rowNodes().filter(node=>node!==item).map(node=>{const r=node.getBoundingClientRect();return r.top+r.height/2-top;});
        drag={id:event.pointerId,start:event.clientY,y:event.clientY,to:index,moved:false,scroller,midpoints};
        event.preventDefault();handle.focus({preventScroll:true});handle.setPointerCapture(event.pointerId);
      });
      handle.addEventListener('pointermove',event=>{
        if(drag?.id!==event.pointerId)return;
        drag.y=event.clientY;
        if(!drag.moved&&Math.abs(drag.y-drag.start)<4)return;
        if(!drag.moved){drag.moved=true;item.classList.add('hr-filter-dragging');frame=requestAnimationFrame(scrollFrame);}
        preview();
      });
      function finish(event){
        if(drag?.id!==event.pointerId)return;
        const ended=drag;drag=null;if(frame)cancelAnimationFrame(frame);frame=0;clearPreview();item.classList.remove('hr-filter-dragging');
        if(event.type==='pointerup'&&ended.moved)reorder(index,ended.to);
      }
      for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,finish);
    }
    const add=btn('Add filter',()=>{
      if(!valid())return;
      c.filters.push(newSignalFilter('peaking',null,c.filters));render();commit();
      content.querySelector('[aria-label="Filter '+c.filters.length+' type"]')?.focus({preventScroll:true});
    });
    add.disabled=c.filters.length>=maxBands;
    const pick=(label,options,initial,change)=>{
      const select=el('select');select.setAttribute('aria-label',label);
      for(const [key,name] of options)select.add(new Option(name,key));
      select.value=String(initial);select.addEventListener('change',()=>change(select.value));return select;
    };
    const field=(label,input,unit)=>{
      const row=el('label',null,'hr-signal-filter-field');input.title=label;
      row.append(unit?withUnit(input,unit):input);return row;
    };
    c.filters.forEach((b,i)=>{
      const index=i+1,type=b.type??'peaking';
      const item=el('div',null,'hr-signal-filter');item.dataset.enabled=String(b.enabled!==false);item.dataset.filterFamily=isPass(type)?'pass':'biquad';
      const handle=reorderHandle(document,{className:'hr-filter-order-handle',index,label:'Reorder filter '+index});
      bindReorder(handle,item,i);item.append(handle);
      const top=el('div',null,'hr-signal-filter-header');
      const on=el('input');on.type='checkbox';on.checked=b.enabled!==false;
      on.setAttribute('aria-label','Enable filter '+index);
      on.addEventListener('change',()=>{b.enabled=on.checked;render();commit();});
      const typePick=pick('Filter '+index+' type',Object.entries(filterTypes),type,next=>{
        c.filters[i]=newSignalFilter(next,b,c.filters);render();commit();
      });
      const remove=btn('×',()=>{c.filters.splice(i,1);render();commit();});
      remove.className='hr-signal-remove hr-destructive-action';remove.setAttribute('aria-label','Remove filter '+index);remove.title='Remove filter '+index;
      top.append(on,typePick);item.append(top);
      const fields=el('div',null,'hr-signal-filter-fields');
      fields.append(field('Frequency',num('hz',b.hz,'Filter '+index+' frequency (Hz)',v=>{markSignalFrequencyEdited(b);b.hz=v;},'1'),'Hz'));
      if(!isPass(type)){
        if(type!=='notch')fields.append(field('Gain',num('db',b.db,'Filter '+index+' gain (dB)',v=>b.db=v,'0.5'),'dB'));
        else fields.append(el('span','—','hr-filter-no-gain'));
        fields.append(field('Q',num('q',b.q,'Filter '+index+' Q',v=>b.q=v,'0.1'),'Q'));
      }else{
        const resizeQs=()=>{if(b.profile==='custom')b.qs=Array.from({length:Math.floor(b.slope/12)},(_,j)=>b.qs?.[j]??.707);else delete b.qs;};
        fields.append(field('Profile',pick('Filter '+index+' profile',Object.entries(profiles),b.profile,v=>{
          b.profile=v;if(!slopesFor(v).includes(b.slope))b.slope=24;resizeQs();render();commit();
        })));
        fields.append(field('Slope',pick('Filter '+index+' slope',slopesFor(b.profile).map(v=>[String(v),String(v)+' dB/oct']),b.slope,v=>{b.slope=Number(v);resizeQs();render();commit();})));
        if(b.profile==='custom'&&b.qs.length){
          const panel=el('div',null,'hr-filter-stage-popover');panel.popover='auto';
          panel.append(el('strong','Stage Q'));
          const qButton=btn('Q…',()=>{
            if(panel.matches(':popover-open')){panel.hidePopover();return;}
            const r=qButton.getBoundingClientRect();
            panel.style.left=Math.max(8,Math.min(r.right-200,innerWidth-208))+'px';
            panel.style.top=Math.min(r.bottom+4,innerHeight-36-b.qs.length*36)+'px';
            panel.showPopover();
          });
          qButton.className='hr-filter-stage-button';qButton.title='Edit custom Q stages';qButton.setAttribute('aria-label','Filter '+index+' custom Q stages');
          for(let j=0;j<b.qs.length;j++){
            const q=num('q',b.qs[j],'Filter '+index+' stage '+(j+1)+' Q',v=>{if(Number.isFinite(v)&&v>=.05&&v<=50)b.qs[j]=v;},'0.05');
            q.addEventListener('blur',()=>{q.value=formatNumericField(b.qs[j],{quantity:'q'});});
            const row=el('label','Stage '+(j+1));row.append(q);panel.append(row);
          }
          fields.append(qButton,panel);item.classList.add('hr-filter-has-q');
        }
      }
      item.append(fields,remove);list.append(item);
    });
    const footer=el('div',null,'hr-filter-add-row');footer.append(add,reset);updateReset();chain.append(footer);
    content.append(chain,delayLabel);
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
    setOpt();render();commit();
  });
  reset.addEventListener('click',()=>{
    try{ensureCurrent();}catch(error){status.textContent=error.message;return;}
    const previous=committedSignal(),previousTarget=target;
    const restoreDraft=(raw,selected)=>{
      const next=editableSignalDraft(raw,count);
      draft.system=next.system;draft.mounts=next.mounts;draft.independent=next.independent;
      independent.checked=draft.independent;target=draft.independent?selected:'system';setOpt();render();
    };
    if(clearUndo){
      const backup=clearUndo;
      if(backup.expected!==signalSignature(previous,count)){invalidateSignalUndo();updateReset();return;}
      invalidateSignalUndo();restoreDraft(backup.before,backup.target);
      if(!commit('undo',backup.before)){
        // If the record changed or restoration failed, leave the last
        // committed record intact and do not expose a stale Undo.
        restoreDraft(previous,previousTarget);
      }
      return;
    }
    // Empty UI drafts (including unfinished invalid input) cannot replace an
    // existing backup. Restore only actual, previously committed filters.
    if(!hasSignalInputs(previous)){updateReset();return;}
    draft.system=blank();draft.mounts={};target='system';
    const cleared=cleanSignal(draft,count);
    clearUndo={before:structuredClone(previous),target:previousTarget,expected:signalSignature(cleared,count)};
    signalClearUndo.set(undoOwner,clearUndo);
    setOpt();render();
    if(!commit('clear')){invalidateSignalUndo();restoreDraft(previous,previousTarget);}
  });
  form.addEventListener('submit',e=>{e.preventDefault();if(form.checkValidity())commit();});
  setOpt();render();
  if(!embedded){
    dialog.addEventListener('close',()=>invoker?.isConnected&&invoker.focus({preventScroll:true}),{once:true});
    dialog.showModal();form.querySelector('input,button,select')?.focus({preventScroll:true});
  }
}
