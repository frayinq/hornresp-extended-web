/** View-only open record strip and live plain-text metadata editor. */
const NAME_LIMIT=120, COMMENTS_LIMIT=8000;
let nextView=0;
const el=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!==undefined) node.textContent=text;
  return node;
};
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

export function createRecordTabs({tabsHost,infoHost,compareHost,onSelect,onNew,onClose,onMeta,onCompareMode,onCompareRecord}) {
  const uid="hr-record-view-"+(++nextView);
  let nextTab=0, activeId=null, activeMetaId=null, order=[];
  const records=new Map();
  const strip=el("div","hr-record-tabstrip");
  const list=el("div","hr-record-tablist");
  list.setAttribute("role","tablist");
  list.setAttribute("aria-label","Open records");
  list.setAttribute("aria-orientation","horizontal");
  const plus=el("button","hr-record-tab-new","＋");
  plus.type="button";
  plus.title="New record";
  plus.setAttribute("aria-label","New record");
  plus.addEventListener("click",()=>onNew());
  const compare=el("button","hr-record-compare-mode","Compare");
  compare.type="button";
  compare.setAttribute("aria-pressed","false");
  compare.setAttribute("aria-controls","plots");
  compare.title="Choose which open records appear in the graphs";
  compare.addEventListener("click",()=>onCompareMode?.(compare.getAttribute("aria-pressed")!=="true"));
  strip.append(compare,list,plus);
  tabsHost.replaceChildren(strip);

  const info=el("section","hr-record-info");
  const details=el("details","hr-record-info-details");
  const disclosure=el("summary","hr-record-info-summary","Record notes");
  disclosure.id=uid+"-heading";
  disclosure.tabIndex=-1;
  info.setAttribute("aria-labelledby",disclosure.id);
  const nameLabel=el("label","hr-record-info-label","Record name");
  const name=el("input","hr-record-info-name");
  name.type="text";
  name.id=uid+"-name";
  name.maxLength=NAME_LIMIT;
  name.autocomplete="off";
  name.title="Name of this record; displayed in the tab.";
  nameLabel.htmlFor=name.id;
  const commentsLabel=el("label","hr-record-info-label","Comments");
  const comments=el("textarea","hr-record-info-comments");
  comments.id=uid+"-comments";
  comments.rows=7;
  comments.maxLength=COMMENTS_LIMIT;
  comments.placeholder="Add enclosure dimensions, design notes, or test results…";
  comments.title="Plain-text notes saved with this record.";
  commentsLabel.htmlFor=comments.id;
  info.append(nameLabel,name,commentsLabel,comments);
  details.append(disclosure,info);
  const activeNotes=()=>records.get(activeMetaId)?.notes;
  function positionNotes(){
    const button=activeNotes();
    if(!button||!infoHost.style||!infoHost.parentElement)return;
    const anchor=button.getBoundingClientRect(),row=infoHost.parentElement.getBoundingClientRect();
    const width=Math.min(432,window.innerWidth-20);
    infoHost.style.left=Math.max(8,Math.min(anchor.left-row.left,window.innerWidth-width-10-row.left))+"px";
  }
  function syncNotes(){
    activeNotes()?.setAttribute("aria-expanded",String(!!details.open));
    if(details.open)positionNotes();
  }
  details.addEventListener("toggle",syncNotes);
  list.addEventListener("scroll",()=>{if(details.open)positionNotes();});
  globalThis.addEventListener?.("resize",()=>{if(details.open)positionNotes();});
  globalThis.document?.addEventListener?.("pointerdown",event=>{
    if(details.open&&!details.contains(event.target)&&!activeNotes()?.contains(event.target))details.open=false;
  });
  details.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&details.open){event.preventDefault();details.open=false;activeNotes()?.focus({preventScroll:true});}
  });
  infoHost.id ||= uid+"-panel";
  infoHost.setAttribute("role","tabpanel");
  infoHost.replaceChildren(details);
  infoHost.hidden=true;
  if(compareHost) {
    compareHost.id ||= uid+"-compare-panel";
    compareHost.setAttribute("role","tabpanel");
  }

  const emit=()=>{
    if(activeMetaId==null) return;
    onMeta(activeMetaId,{name:name.value.slice(0,NAME_LIMIT),comments:comments.value.slice(0,COMMENTS_LIMIT)});
  };
  name.addEventListener("input",emit);
  comments.addEventListener("input",emit);
  // A single-line name is not meant to submit any containing form.
  name.addEventListener("keydown",event=>{if(event.key==="Enter") event.preventDefault();});

  function makeTab(id) {
    const item=el("div","hr-record-tab-item");
    item.setAttribute("role","presentation");
    const button=el("button","hr-record-tab");
    button.id=uid+"-tab-"+(++nextTab);
    button.type="button";
    button.setAttribute("role","tab");
    button.setAttribute("aria-controls",infoHost.id);
    const caption=el("span","hr-record-tab-caption");
    const marker=el("span","hr-record-tab-dirty","●");
    marker.setAttribute("aria-hidden","true");
    const checkbox=el("span","hr-record-tab-include");
    checkbox.hidden=true;
    checkbox.setAttribute("aria-hidden","true");
    button.append(checkbox,caption,marker);
    const notes=el("button","hr-record-tab-notes","Notes");
    notes.type="button";
    notes.hidden=true;
    notes.setAttribute("aria-controls",infoHost.id);
    notes.setAttribute("aria-expanded","false");
    notes.addEventListener("click",()=>{
      if(activeMetaId!==id)return;
      details.open=!details.open;
      syncNotes();
      if(details.open)comments.focus?.({preventScroll:true});
    });
    const close=el("button","hr-record-tab-close","×");
    close.type="button";
    button.addEventListener("click",()=>{
      if(!checkbox.hidden)onCompareRecord?.(id,checkbox.dataset.checked!=="true");
      else onSelect(id);
    });
    close.addEventListener("click",()=>onClose(id));
    button.addEventListener("keydown",event=>{
      const i=order.indexOf(id);
      if(i<0 || event.altKey || event.ctrlKey || event.metaKey) return;
      let j;
      switch(event.key) {
        case "ArrowLeft": j=(i-1+order.length)%order.length;break;
        case "ArrowRight": j=(i+1)%order.length;break;
        case "Home": j=0;break;
        case "End": j=order.length-1;break;
        case "Delete":
          event.preventDefault();
          onClose(id);
          return;
        default: return;
      }
      event.preventDefault();
      const next=order[j];
      records.get(next)?.button.focus();
      if(next!==activeId && compare.getAttribute("aria-pressed")!=="true") onSelect(next);
    });
    item.append(button,notes,close);
    return {item,button,caption,marker,close,checkbox,notes};
  }
  function reveal(record) {
    if(!record) return;
    // Scroll the strip, not the page or the editor below it.
    const a=list.getBoundingClientRect(), b=record.item.getBoundingClientRect();
    if(b.left<a.left) list.scrollLeft+=b.left-a.left;
    else if(b.right>a.right) list.scrollLeft+=b.right-a.right;
  }
  function syncField(field,next,changedRecord) {
    if(field.value===next) return;
    const focused=!changedRecord && document.activeElement===field;
    const selection=focused ? [field.selectionStart,field.selectionEnd,field.selectionDirection] : null;
    field.value=next;
    if(selection && typeof field.setSelectionRange==="function") {
      field.setSelectionRange(Math.min(selection[0],next.length),Math.min(selection[1],next.length),selection[2]||"none");
    }
  }
  function render({tabs=[],activeId:selected=null,compareEnabled=false,compareIds=[]}={}) {
    const oldId=activeId;
    const focus=document.activeElement;
    const hadTabFocus=list.contains(focus);
    const ids=new Set(tabs.map(tab=>tab.id));
    const checked=new Set(compareIds);
    compare.disabled=!tabs.some(tab=>tab.kind!=="comparison");
    compare.setAttribute("aria-pressed",String(compareEnabled&&!compare.disabled));
    list.setAttribute("role",compareEnabled?"group":"tablist");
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
      node.checkbox.hidden=!compareEnabled||isComparison;
      node.checkbox.dataset.checked=String(checked.has(tab.id));
      if(isComparison && !compareHost) node.button.removeAttribute("aria-controls");
      else node.button.setAttribute("aria-controls",isComparison ? compareHost.id : infoHost.id);
      node.caption.textContent=label;
      node.marker.hidden=!tab.dirty;
      node.item.dataset.selected=String(selected);
      node.item.dataset.recordId=tab.id;
      node.item.dataset.recordKind=isComparison?"comparison":"record";
      const toggles=!node.checkbox.hidden;
      const included=checked.has(tab.id);
      node.button.tabIndex=toggles || selected || (activeId==null && tab.id===order[0]) ? 0 : -1;
      node.button.setAttribute("role",toggles?"button":"tab");
      if(toggles){
        node.button.removeAttribute("aria-selected");
        node.button.setAttribute("aria-pressed",String(included));
      }else{
        node.button.removeAttribute("aria-pressed");
        node.button.setAttribute("aria-selected",String(selected));
      }
      node.button.setAttribute("aria-label",(toggles?(included?"Exclude ":"Include "):"")+label+(tab.dirty ? ", unsaved changes" : ""));
      node.button.title=(toggles?(included?"Exclude ":"Include "):"")+label+(tab.dirty ? " (unsaved changes)" : "");
      node.notes.hidden=!selected||isComparison;
      node.notes.tabIndex=selected&&!isComparison?0:-1;
      node.notes.setAttribute("aria-label","Notes for "+label);
      node.notes.title="Edit record notes and name";
      node.notes.setAttribute("aria-expanded",String(selected&&details.open&&activeMetaId===tab.id));
      node.close.tabIndex=selected ? 0 : -1;
      node.close.setAttribute("aria-label","Close "+label);
      node.close.title="Close "+label;
    }

    strip.dataset.empty=String(tabs.length===0);
    const current=tabs.find(tab=>tab.id===activeId);
    const isComparison=current?.kind==="comparison";
    const metaId=current && !isComparison ? activeId : null;
    const changedRecord=activeMetaId!==metaId;
    if(changedRecord)details.open=false;
    activeMetaId=metaId;
    infoHost.hidden=metaId==null;
    if(compareHost) {
      if(isComparison) compareHost.setAttribute("aria-labelledby",records.get(activeId).button.id);
      else compareHost.removeAttribute("aria-labelledby");
    }
    if(metaId!=null) {
      infoHost.setAttribute("aria-labelledby",records.get(activeId).button.id);
      name.placeholder=current.defaultName || "Untitled record";
      syncField(name,(current.name||"").slice(0,NAME_LIMIT),changedRecord);
      syncField(comments,(current.comments||"").slice(0,COMMENTS_LIMIT),changedRecord);
    } else {
      infoHost.removeAttribute("aria-labelledby");
      syncField(name,"",true);
      syncField(comments,"",true);
    }
    const record=records.get(activeId);
    if(hadTabFocus && !list.contains(focus)) (record?.button||plus).focus({preventScroll:true});
    if(oldId!==activeId) reveal(record);
    syncNotes();
  }
  return {render};
}
