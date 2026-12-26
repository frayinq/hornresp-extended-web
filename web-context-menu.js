/** Workspace-wide context menus. All application commands go through existing entry points. */
const EDITABLE='textarea,input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=tel],input[type=password],input[type=number],[contenteditable]';
const CONTROL='button,input,select,textarea,a[href],summary,[tabindex],[contenteditable]';
const isNumber=el=>el.matches('input[type=number]');
const isTextControl=el=>el.matches('input,textarea');
const isTextEditing=el=>el.isContentEditable || isTextControl(el);
const plain=(value)=>String(value??'').replace(/\s+/g,' ').trim();
function csvValue(value) {
  const label=String(value);
  // Comparison labels may be user-entered; keep them as text in spreadsheets.
  return '"'+(/^\s*[=+@-]/.test(label)?"'":"")+label.replaceAll('"','""')+'"';
}

export function graphCsv(graph) {
  const {frequencies,traces,visibleRange:[start,end],unit}=graph;
  const rows=[['Frequency (Hz)', ...traces.map(t=>csvValue(t.label+((t.unit??unit)?' ('+(t.unit??unit)+')':'')))].join(',')];
  for(let i=start;i<=end;i++) {
    if(!Number.isFinite(frequencies[i])||!traces.some(t=>Number.isFinite(t.values[i]))) continue;
    rows.push([frequencies[i],...traces.map(t=>Number.isFinite(t.values[i])?t.values[i]:'')].join(','));
  }
  return rows.length>1?rows.join('\r\n'):'';
}

/**
 * `run` delegates to the app's existing action handler.
 * Graph hooks receive the actual .hr-plot panel and its live data from describeGraph(panel).
 * `describeGraph` returns {id,label,unit,traces,frequencies,visibleRange:[start,end],
 * canEditAxes,hasManualAxis,charts}; charts is raw solver data; traces are visible, selected-unit traces with aligned values.
 */
export function createWebContextMenu({
  doc=document, run=()=>{}, setStatus=()=>{}, workspaceState=()=>({}),
  describeGraph=()=>null, editGraphAxes=()=>{}, resetGraphAxis=()=>{}, resetSharedFrequency=null, hideGraph=()=>{},
  canSendToRew=()=>false, sendToRew=()=>{}, canExportCurve=()=>false, exportCurve=()=>{}, downloadGraphCsv=()=>{}
}={}) {
  const win=doc.defaultView;
  const menu=doc.createElement('div');
  menu.tabIndex=-1;
  menu.className='hr-context';
  menu.setAttribute('role','menu');
  menu.setAttribute('popover','manual');
  menu.hidden=true;
  let origin,host,notice,timer,keys=[];
  const options=()=>[...menu.querySelectorAll('button:not(:disabled)')];
  const make=(label,action,disabled=false)=>({label,action,disabled});
  const line=null;
  const goodLink=/^(https?:|mailto:|tel:)$/;
  const focus=el=>{if(el?.isConnected&&el!==doc.body) el.focus({preventScroll:true});};

  function result(message,error=false) {
    setStatus(message,error);
    // The footer status region is inert while a modal dialog is open.
    if(host?.localName==='dialog'&&host.open) {
      notice?.remove();win.clearTimeout(timer);
      notice=doc.createElement('div');notice.className='hr-context-notice';
      notice.setAttribute('role',error?'alert':'status');
      host.append(notice);notice.textContent=message;
      timer=win.setTimeout(()=>notice?.remove(),4000);
    }
  }

  async function copy(value,success) {
    try {await win.navigator.clipboard.writeText(value);}
    catch {throw new Error('Clipboard access was blocked. Try the keyboard copy shortcut instead.');}
    result(success);
  }

  function app(label,action) {return make(label,()=>run(action));}
  function click(label,el,onClick=el=>el.click()) {return make(label,()=>{if(el?.isConnected)onClick(el);});}
  function currentDialog(el) {
    const parent=el.closest('dialog[open]');
    return parent||[...doc.querySelectorAll('dialog[open]')].filter(n=>n.matches(':modal')).at(-1)||null;
  }
  function activeSelection(el) {
    const selection=win.getSelection();
    if(!selection?.rangeCount||selection.isCollapsed) return '';
    const area=el.closest('section,article,dialog,header,footer')||doc.body;
    return area.contains(selection.anchorNode)&&area.contains(selection.focusNode)?selection.toString():'';
  }

  function editableActions(el) {
    const control=isTextControl(el), number=isNumber(el), secret=el.type==='password';
    const writable=!el.disabled&&!el.readOnly&&el.getAttribute('aria-readonly')!=='true';
    const value=control?el.value:null;
    const range=control&&typeof el.selectionStart==='number'?[el.selectionStart,el.selectionEnd,el.selectionDirection]:null;
    const selection=win.getSelection();
    const domRange=!control&&selection?.rangeCount&&el.contains(selection.anchorNode)&&el.contains(selection.focusNode)
      ?selection.getRangeAt(0).cloneRange():null;
    const content=control?null:el.innerHTML;
    const selected=secret?'':number?value:range?value.slice(range[0],range[1]):domRange?.toString()||'';

    function restore() {
      if(!el.isConnected||(control?el.value!==value:el.innerHTML!==content)) return false;
      focus(el);
      if(range)el.setSelectionRange(...range);
      if(domRange){const s=win.getSelection();s.removeAllRanges();s.addRange(domRange);}
      else if(!control){const s=win.getSelection();s.selectAllChildren(el);s.collapseToEnd();}
      return true;
    }

    function replace(text) {
      if(number) {
        const next=text.trim();
        if(next&&!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(next))
          throw new Error('The clipboard does not contain a number.');
        // Select this value explicitly; number inputs do not expose selectionStart.
        el.select();
        if(doc.execCommand?.(next?'insertText':'delete',false,next)) return;
        el.value=next;
        if(next&&!el.value){el.value=value;throw new Error('The clipboard does not contain a number accepted by this field.');}
      } else {
        if(doc.execCommand?.(text?'insertText':'delete',false,text)) return;
        if(range){
          if(text&&el.maxLength>=0)text=text.slice(0,Math.max(0,el.maxLength-(value.length-(range[1]-range[0]))));
          el.setRangeText(text,range[0],range[1],'end');
        } else if(!control) {
          const s=win.getSelection(), r=s.getRangeAt(0);
          r.deleteContents();
          if(text){const t=doc.createTextNode(text);r.insertNode(t);r.setStartAfter(t);r.collapse(true);}
          s.removeAllRanges();s.addRange(r);
        } else throw new Error('This field did not accept a clipboard edit.');
      }
      el.dispatchEvent(new win.InputEvent('input',{bubbles:true,composed:true,inputType:text?'insertText':'deleteContentBackward',data:text||null}));
    }

    const list=[];
    if(writable&&doc.activeElement===el&&doc.queryCommandEnabled?.('undo'))
      list.push(make('Undo typing',()=>{if(restore())doc.execCommand('undo');}),line);
    if(writable&&!secret) list.push(make(number?'Cut field value':'Cut',async()=>{
      try {await win.navigator.clipboard.writeText(selected);}
      catch {throw new Error('Clipboard access was blocked. Nothing was cut.');}
      if(doc.activeElement!==el||!restore())throw new Error('The field changed before Cut finished. Nothing was removed.');
      replace('');result('Cut to clipboard.');
    },!selected));
    if(!secret)list.push(make(number?'Copy field value':'Copy',()=>copy(selected,'Copied to clipboard.'),!selected));
    if(writable)list.push(make(number?'Paste field value':'Paste',async()=>{
      let text;
      try {text=await win.navigator.clipboard.readText();}
      catch {throw new Error('Clipboard access was blocked. Use the keyboard paste shortcut instead.');}
      if(!text)return;
      if(doc.activeElement!==el||!restore())throw new Error('The field changed before Paste finished. Nothing was inserted.');
      replace(text);
    }));
    list.push(make('Select all',()=>{
      if(control){el.select();return;}
      win.getSelection().selectAllChildren(el);
    },!control&&!el.textContent));
    return list;
  }

  function graphActions(panel,axis) {
    const graph=describeGraph(panel);
    const name=graph?.label||panel.getAttribute('aria-label')||'Graph';
    const rows=[];
    if(graph?.canEditAxes)rows.push(make('Edit graph axes…',()=>editGraphAxes(panel,describeGraph(panel),origin,axis)));
    else rows.push(app('Graph axes…','graph-axes'));
    if(graph?.canEditAxes)rows.push(make('Reset Y axis',()=>resetGraphAxis(panel,describeGraph(panel))));
    if(graph?.canEditAxes&&axis==='x'&&resetSharedFrequency)rows.push(make('Reset shared frequency range',resetSharedFrequency));
    if(graph?.traces?.length&&graph.visibleRange[0]>=0)rows.push(make('Copy visible curves (CSV)',()=>{
      const live=describeGraph(panel), csv=live&&graphCsv(live);
      if(!csv)throw new Error('No visible graph data is available to copy.');
      return copy(csv,'Visible graph data copied as CSV.');
    }));
    if(graph&&canSendToRew(panel,graph))rows.push(make('Open in REW',()=>{
      const live=describeGraph(panel);
      if(!live||!canSendToRew(panel,live))throw new Error('Run a simulation to open this graph in REW.');
      return sendToRew(panel,live);
    }));
    if(graph&&canExportCurve(graph))rows.push(make(graph.id==='impedance'?'Export impedance (.zma)':'Export frequency response (.frd)',()=>{
      const live=describeGraph(panel);
      if(!live||!canExportCurve(live))throw new Error('Calculate compatible curves before exporting.');
      return exportCurve(live);
    }));
    if(graph?.traces?.length&&graph.visibleRange[0]>=0)rows.push(make('Export '+name.toLowerCase()+' (.csv)',()=>{
      const live=describeGraph(panel), csv=live&&graphCsv(live);
      if(!csv)throw new Error('No visible graph data is available to export.');
      return downloadGraphCsv(live,csv);
    }));
    rows.push(line,make('Hide this graph',()=>hideGraph(panel)));
    return [name,rows];
  }

  function commands(el,dialog) {
    const editable=el.closest(EDITABLE);
    if(editable&&isTextEditing(editable)&&!editable.disabled) {
      const label=plain(editable.labels?.[0]?.textContent||editable.getAttribute('aria-label'));
      return [label||'Edit field',editableActions(editable)];
    }
    const rows=[];
    const selection=activeSelection(el);
    if(selection)rows.push(make('Copy selected text',()=>copy(selection,'Selected text copied.')),line);
    const a=el.closest('a[href]');
    if(a&&goodLink.test(a.protocol)){
      const url=a.href;
      return ['Link',[...rows,make('Open link in new tab',()=>win.open(url,'_blank','noopener,noreferrer')),
        make('Copy link address',()=>copy(url,'Link copied.'))]];
    }
    if(dialog) {
      if(el.closest('.editor-preview-section')){
        const toggles=[...dialog.querySelectorAll('.editor-preview-views button')];
        for(const item of toggles.filter(b=>!b.disabled&&b.getAttribute('aria-pressed')!=='true'))
          rows.push(click('Show '+plain(item.textContent).toLowerCase(),item));
      }
      const cancel=dialog.querySelector('button[type=button][data-close],button[value=cancel]');
      const dismiss=()=>{
        if(cancel?.isConnected)cancel.click();
        else if(dialog.requestClose) dialog.requestClose();
        else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
      };
      return ['Dialog',[...rows,make('Close dialog',dismiss)]];
    }
    const tab=el.closest('.hr-record-tab-item');
    if(tab){
      const button=tab.querySelector('.hr-record-tab');
      const caption=plain(tab.querySelector('.hr-record-tab-caption')?.textContent)||'Record';
      if(button.getAttribute('aria-selected')!=='true')rows.push(click('Switch to this tab',button));
      else if(!doc.getElementById('record-info')?.hidden)rows.push(make('Rename record',()=>{
        const input=doc.querySelector('.hr-record-info-name');focus(input);input?.select();
      }));
      rows.push(make('Copy tab name',()=>copy(caption,'Tab name copied.')),line,click('Close tab',tab.querySelector('.hr-record-tab-close')));
      return [caption,rows];
    }
    const panel=el.closest('.hr-plot[data-panel]');
    if(panel){const [name,items]=graphActions(panel,el.closest("[data-axis-zoom]")?.dataset.axisZoom);return [name,[...rows,...items]];}
    if(el.closest('#system-model-pane')){
      const alternate=doc.querySelector('#model-views button[aria-pressed=false]');
      if(alternate)rows.push(click('Show '+plain(alternate.textContent).toLowerCase(),alternate));
      rows.push(app('Open record editor…','record-editor'));
      return ['System model',rows];
    }
    const state=workspaceState();
    const units=el.closest('#units');
    if(units){
      for(const [value,label] of [['metric','Metric'],['imperial','Imperial']])if(units.value!==value)
        rows.push(make('Use '+label.toLowerCase()+' units',()=>{
          units.value=value; units.dispatchEvent(new win.Event('change',{bubbles:true}));
        }));
      return ['Measurement units',rows];
    }
    const toggle=el.closest('.hr-plot-toggle');
    if(toggle) {
      rows.push(click((toggle.getAttribute('aria-pressed')==='true'?'Hide ':'Show ')+plain(toggle.textContent).toLowerCase(),toggle));
      rows.push(app('Graph axes…','graph-axes'));
      return ['Graphs',rows];
    }
    if(el.closest('#editor,#record-info')&&state.hasRecord) {
      if(state.canUndo)rows.push(app('Undo record edit','undo'));
      if(state.canRedo)rows.push(app('Redo record edit','redo'));
      if(state.hasDriver)rows.push(app('Copy driver parameters','copy-driver'));
      if(state.canUndo||state.canRedo||state.hasDriver)rows.push(line);
      rows.push(app('Open record editor…','record-editor'),app('Save record as…','collect-project'));
      return ['Record',rows];
    }
    if(el.closest('#record-compare')){
      rows.push(app('Compare open records','compare-records'));
      return ['Compare',rows];
    }
    if(state.ready) rows.push(app('New record…','new-record'),app('Open record…','open-project'),
      ...(state.hasRecord?[app('Save record as…','collect-project')]:[]),line,app('Keyboard shortcuts','shortcuts'));
    rows.push(make('Copy page link',()=>copy(win.location.href,'Page link copied.')));
    return ['Hornresp',rows];
  }

  function close(restoreFocus=false) {
    if(menu.hidden) return;
    try {if(menu.matches(':popover-open'))menu.hidePopover();}catch {}
    menu.hidden=true;menu.remove();
    if(restoreFocus)focus(origin);
  }
  function dedupeSeparators(rows) {
    return rows.filter((item,i)=>item||(i>0&&i<rows.length-1&&rows[i-1]));
  }
  function position(x,y) {
    const viewport=win.visualViewport;
    const left=viewport?.offsetLeft||0, top=viewport?.offsetTop||0;
    const w=viewport?.width||win.innerWidth, h=viewport?.height||win.innerHeight;
    const pad=8;
    menu.style.maxWidth=Math.max(0,w-2*pad)+'px';
    menu.style.maxHeight=Math.max(0,h-2*pad)+'px';
    const box=menu.getBoundingClientRect();
    const clamp=(n,low,high)=>Math.max(low,Math.min(n,high));
    menu.style.left=clamp(x,left+pad,left+w-box.width-pad)+'px';
    menu.style.top=clamp(y,top+pad,top+h-box.height-pad)+'px';
  }
  function open(el,x,y,keyboard=false) {
    close();
    if(!el?.isConnected||menu.contains(el))return;
    host=currentDialog(el)||doc.body;
    if(host!==doc.body&&!host.contains(el))el=host;
    origin=el.closest(CONTROL)||el.closest('.hr-plot')?.querySelector('.hr-chart-svg')||
      (host.contains(doc.activeElement)?doc.activeElement:null)||
      host.querySelector('button,summary,input');
    const [name,items]=commands(el,host!==doc.body?host:null);
    menu.replaceChildren();
    const heading=doc.createElement('div');
    heading.className='hr-context-title';heading.textContent=name;heading.setAttribute('aria-hidden','true');
    menu.append(heading);menu.setAttribute('aria-label',name+' context menu');
    for(const item of dedupeSeparators(items)){
      if(!item){const sep=doc.createElement('div');sep.setAttribute('role','separator');menu.append(sep);continue;}
      const button=doc.createElement('button');
      button.type='button';button.tabIndex=-1;button.setAttribute('role','menuitem');
      button.textContent=item.label;button.disabled=item.disabled;
      button.addEventListener('click',()=>{
        close(true);
        try {Promise.resolve(item.action()).catch(error=>result(error.message||'Could not run that command.',true));}
        catch(error){result(error.message||'Could not run that command.',true);}
      });
      menu.append(button);
    }
    host.append(menu);menu.hidden=false;
    try {menu.showPopover?.();}catch{}
    position(x,y);focus(keyboard?(options()[0]||menu):menu);
  }
  function keydown(event) {
    if(!menu.hidden) {
      const items=options(), i=items.indexOf(doc.activeElement);
      let next;
      switch(event.key){
        case 'Escape':event.preventDefault();event.stopImmediatePropagation();close(true);return;
        case 'Tab':close(true);return;
        case 'ArrowDown':next=i<0?0:(i+1)%items.length;break;
        case 'ArrowUp':next=i<0?items.length-1:(i+items.length-1)%items.length;break;
        case 'Home':next=0;break;
        case 'End':next=items.length-1;break;
      }
      if(next!==undefined){event.preventDefault();event.stopPropagation();focus(items[next]);return;}
    }
    if(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10'&&!event.altKey&&!event.ctrlKey&&!event.metaKey)) {
      event.preventDefault();event.stopPropagation();
      const target=(!menu.hidden&&origin?.isConnected?origin:doc.activeElement)||doc.body;
      const box=target.getBoundingClientRect();
      open(target,Math.max(0,box.left),Math.max(0,Math.min(box.bottom,win.innerHeight)),true);
    }
  }
  function contextmenu(event) {
    if(event.defaultPrevented)return;
    const target=event.target?.closest?.('*')||doc.body;
    event.preventDefault();
    if(menu.contains(target))return;
    const box=target.getBoundingClientRect();
    open(target,event.clientX||event.clientY?event.clientX:box.left,event.clientX||event.clientY?event.clientY:box.bottom);
  }
  function outside(event){if(!menu.hidden&&!menu.contains(event.target))close();}
  function bind(target,type,fn,capture=true){target.addEventListener(type,fn,capture);keys.push(()=>target.removeEventListener(type,fn,capture));}
  bind(doc,'contextmenu',contextmenu);
  bind(doc,'keydown',keydown);
  bind(doc,'pointerdown',outside);
  bind(doc,'focusin',outside);
  bind(doc,'close',event=>{if(event.target===host)close();});
  bind(win,'resize',()=>close());
  bind(win,'blur',()=>close(),false);
  return {close,destroy(){close();for(const unbind of keys)unbind();keys=[];notice?.remove();win.clearTimeout(timer);}};
}
