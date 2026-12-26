const {createMenuSurface,bindMenuDismissal}=await import(new URL("./menu-surface.js"+new URL(import.meta.url).search,import.meta.url));
/** View-only open record strip and live plain-text metadata editor. */
const NAME_LIMIT=120;
let nextView=0;
const el=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!==undefined) node.textContent=text;
  return node;
};
const glyph=icon=>{const node=el("span","hr-command-icon");node.setAttribute("data-icon",icon);node.setAttribute("aria-hidden","true");return node;};
const titleFor=tab=>tab.name?.trim() || tab.defaultName?.trim() || (tab.kind==="comparison" ? "Compare" : "Untitled record");

/** Copy record data only, never a library binding, history or cached response. */
export function duplicateRecordSnapshot(tab, existingNames=[]) {
  if (!tab?.record || tab.kind==="comparison") throw new Error("Choose a record to duplicate.");
  const names=new Set(existingNames);
  const original=titleFor(tab);
  let name;
  for(let n=1;;n++){
    const suffix=" - Copy"+(n===1?"":" ("+n+")");
    name=original.slice(0,NAME_LIMIT-suffix.length)+suffix;
    if(!names.has(name)) break;
  }
  return {
    record:structuredClone(tab.record),
    options:{name,defaultName:name,comments:tab.comments||"",roomGain:structuredClone(tab.roomGain??null),dirty:true,libraryLink:null}
  };
}

export function createRecordTabs({tabsHost,infoHost,recordHost=infoHost,compareHost,onSelect,onNew,onOpenSaved,onClose,onMeta,onCompareMode,onCompareRecord}) {
  const uid="hr-record-view-"+(++nextView);
  let nextTab=0, activeId=null, order=[];
  const records=new Map();
  const strip=el("div","hr-record-tabstrip");
  const list=el("div","hr-record-tablist");
  list.setAttribute("role","tablist");
  list.setAttribute("aria-label","Open records");
  list.setAttribute("aria-orientation","horizontal");
  const plus=el("button","hr-record-tab-new");
  plus.type="button";plus.append(glyph("add"));
  plus.setAttribute("aria-label",onOpenSaved?"Add record tab":"New record");
  let addMenu=null;
  if(onOpenSaved){
    const surface=createMenuSurface(document,{className:"hr-record-add-menu",label:"Add record tab"});
    addMenu=surface.element;
    const menuOpen=()=>!addMenu.hidden;
    const closeAddMenu=(restore=false)=>{surface.close();plus.setAttribute("aria-expanded","false");if(restore)plus.focus?.({preventScroll:true});};
    const addItems=[["New record","add",onNew],["Open saved record","open",onOpenSaved]].map(([label,icon,run])=>{
      const {button}=surface.appendItem({label,icon,ariaLabel:label,className:"hr-record-add-command",onSelect:()=>{closeAddMenu(true);run();}});
      button.dataset.action=label==="New record"?"new":"open";return button;
    });
    plus.setAttribute("aria-haspopup","menu");plus.setAttribute("aria-expanded","false");
    function openAddMenu(last=false){surface.openAt({anchor:plus},{focusItem:last?"last":"first"});plus.setAttribute("aria-expanded","true");}
    plus.addEventListener("click",()=>menuOpen()?closeAddMenu(true):openAddMenu());
    plus.addEventListener("keydown",event=>{if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();if(!menuOpen())openAddMenu(event.key==="ArrowUp");}});
    addMenu.addEventListener("keydown",event=>{
      if(event.key==="Escape"){event.preventDefault();event.stopPropagation();closeAddMenu(true);return;}
      if(event.key==="Tab"){closeAddMenu();return;}
      surface.navigation(event);
    });
    bindMenuDismissal(document,{isOpen:menuOpen,contains:target=>plus.contains(target)||addMenu.contains(target),close:()=>closeAddMenu()});
  }else plus.addEventListener("click",()=>onNew());
  const compare=el("button","hr-record-compare-mode");
  compare.append(glyph("compare"),el("span","","Compare"));
  compare.type="button";
  compare.setAttribute("aria-pressed","false");
  compare.setAttribute("aria-controls","plots");
  compare.addEventListener("click",()=>onCompareMode?.(compare.getAttribute("aria-pressed")!=="true"));
  strip.append(compare,list,plus);
  if(onOpenSaved)strip.append(addMenu);
  tabsHost.replaceChildren(strip);

  if(recordHost)recordHost.id ||= uid+"-panel";
  if(compareHost) {
    compareHost.id ||= uid+"-compare-panel";
    compareHost.setAttribute("role","tabpanel");
  }
  function beginRename(id){
    const node=records.get(id);
    if(!node||node.isComparison||node.rename)return false;
    const input=el("input","hr-record-tab-rename");
    input.type="text";input.maxLength=NAME_LIMIT;input.autocomplete="off";
    input.setAttribute("aria-label","Rename "+node.caption.textContent);
    input.value=node.caption.textContent;
    const before=node.caption.textContent;
    node.rename=input;
    node.item.insertBefore(input,node.close);
    node.button.hidden=true;node.item.dataset.renaming="true";
    function finish(commit,returnFocus=false){
      if(node.rename!==input)return;
      const next=input.value.trim().slice(0,NAME_LIMIT);
      node.rename=null;node.item.dataset.renaming="false";
      node.button.hidden=false;input.remove();
      if(commit&&next&&next!==before&&records.has(id)){
        onMeta(id,{name:next,comments:node.comments});
      }
      if(returnFocus)node.button.focus?.({preventScroll:true});
    }
    input.addEventListener("keydown",event=>{
      if(event.key!=="Enter"&&event.key!=="Escape")return;
      event.preventDefault();event.stopPropagation();finish(event.key==="Enter",true);
    });
    input.addEventListener("blur",()=>finish(true));
    input.focus?.({preventScroll:true});input.select?.();return true;
  }
  function makeTab(id) {
    const item=el("div","hr-record-tab-item");
    item.setAttribute("role","presentation");
    item.dataset.recordId=id;
    const button=el("button","hr-record-tab");
    button.id=uid+"-tab-"+(++nextTab);
    button.type="button";
    button.setAttribute("role","tab");
    if(recordHost)button.setAttribute("aria-controls",recordHost.id);
    const caption=el("span","hr-record-tab-caption");
    const marker=el("span","hr-record-tab-dirty","●");
    marker.setAttribute("aria-hidden","true");
    const checkbox=el("input","hr-record-tab-include");
    checkbox.type="checkbox";
    checkbox.hidden=true;
    checkbox.addEventListener("change",()=>onCompareRecord?.(id,checkbox.checked));
    button.append(caption,marker);
    const close=el("button","hr-record-tab-close");
    close.type="button";close.append(glyph("close"));
    button.addEventListener("click",()=>onSelect(id));
    caption.addEventListener("dblclick",event=>{event.preventDefault();event.stopPropagation();beginRename(id);});
    close.addEventListener("click",()=>onClose(id,close));
    button.addEventListener("keydown",event=>{
      const i=order.indexOf(id);
      if(i<0 || event.altKey || event.ctrlKey || event.metaKey) return;
      let j;
      switch(event.key) {
        case "ArrowLeft": j=(i-1+order.length)%order.length;break;
        case "ArrowRight": j=(i+1)%order.length;break;
        case "Home": j=0;break;
        case "End": j=order.length-1;break;
        case "F2":event.preventDefault();beginRename(id);return;
        case "Delete":
          event.preventDefault();
          onClose(id,close);
          return;
        default: return;
      }
      event.preventDefault();
      const next=order[j];
      records.get(next)?.button.focus();
      if(next!==activeId) onSelect(next);
    });
    item.append(checkbox,button,close);
    return {item,button,caption,marker,close,checkbox};
  }
  function reveal(record) {
    if(!record) return;
    // Scroll the strip, not the page or the editor below it.
    const a=list.getBoundingClientRect(), b=record.item.getBoundingClientRect();
    if(b.left<a.left) list.scrollLeft+=b.left-a.left;
    else if(b.right>a.right) list.scrollLeft+=b.right-a.right;
  }
  function render({tabs=[],activeId:selected=null,compareEnabled=false,compareIds=[]}={}) {
    const oldId=activeId;
    const focus=document.activeElement;
    const hadTabFocus=list.contains(focus);
    const ids=new Set(tabs.map(tab=>tab.id));
    const checked=new Set(compareIds);
    compare.disabled=!tabs.some(tab=>tab.kind!=="comparison");
    compare.setAttribute("aria-pressed",String(compareEnabled&&!compare.disabled));
    activeId=ids.has(selected)?selected:null;
    order=tabs.map(tab=>tab.id);
    for(const [id,node] of records) if(!ids.has(id)) {
      node.item.remove();
      records.delete(id);
    }
    let position=list.firstElementChild;
    for(const tab of tabs) {
      let node=records.get(tab.id);
      if(!node) {
        node=makeTab(tab.id);
        records.set(tab.id,node);
      }
      if(node.item!==position) list.insertBefore(node.item,position);
      position=node.item.nextElementSibling;
      const selected=tab.id===activeId;
      const label=titleFor(tab);
      const isComparison=tab.kind==="comparison";
      node.isComparison=isComparison;node.comments=tab.comments||"";
      node.item.dataset.kind=isComparison?"comparison":"record";
      node.checkbox.hidden=!compareEnabled||isComparison;
      node.checkbox.checked=checked.has(tab.id);
      node.checkbox.tabIndex=node.checkbox.hidden?-1:0;
      node.checkbox.setAttribute("aria-label","Include "+label+" in comparison");
      node.checkbox.title="Include in comparison";
      const panel=isComparison?compareHost:recordHost;
      if(panel)node.button.setAttribute("aria-controls",panel.id);else node.button.removeAttribute("aria-controls");
      node.caption.textContent=label;
      node.marker.hidden=!tab.dirty;
      node.item.dataset.selected=String(selected);
      node.item.dataset.recordId=tab.id;
      node.item.dataset.recordKind=isComparison?"comparison":"record";
      node.button.tabIndex=selected || (activeId==null && tab.id===order[0]) ? 0 : -1;
      node.button.setAttribute("aria-selected",String(selected));
      node.button.setAttribute("aria-label",label+(tab.dirty ? ", unsaved changes" : ""));
      node.button.title=label+(tab.dirty ? " (unsaved changes)" : "");
      node.close.tabIndex=selected ? 0 : -1;
      node.close.setAttribute("aria-label","Close "+label);
    }

    strip.dataset.empty=String(tabs.length===0);
    const current=tabs.find(tab=>tab.id===activeId);
    const isComparison=current?.kind==="comparison";
    if(compareHost) {
      if(isComparison) compareHost.setAttribute("aria-labelledby",records.get(activeId).button.id);
      else compareHost.removeAttribute("aria-labelledby");
    }
    const record=records.get(activeId);
    if(hadTabFocus && (!list.contains(focus)||focus.hidden)) (record?.button||plus).focus({preventScroll:true});
    if(oldId!==activeId) reveal(record);
  }
  return {render,renameTab:beginRename,selectTab:onSelect,closeAnchor:id=>records.get(id)?.close};
}
