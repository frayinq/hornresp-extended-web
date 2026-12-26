/** App-owned shortcuts. Native browser/OS and focus-local controls are not rebound. */
export const SHORTCUT_STORAGE = "hornresp.preview.shortcuts.v1";
const ACTIONS = Object.freeze([
  {id:"undo",label:"Undo", detail:"Revert the last record edit.", key:"Ctrl+Z"},
  {id:"redo",label:"Redo", detail:"Reapply an undone record edit.", key:"Ctrl+Y"},
]);
export const DEFAULT_SHORTCUTS = Object.freeze(Object.fromEntries(ACTIONS.map(({id,key})=>[id,key])));
const safeBinding = s => typeof s==="string" && /^(?:(?:Shift\+)?[A-Z0-9]|Ctrl\+[ZY]|Ctrl\+Shift\+Z)$/.test(s);
export function readShortcutBindings(raw) {
  try {
    const saved=JSON.parse(raw);
    if(saved?.version!==1)return {...DEFAULT_SHORTCUTS};
    const bindings=Object.fromEntries(ACTIONS.map(({id,key})=>[id,saved.bindings && Object.hasOwn(saved.bindings,id) && safeBinding(saved.bindings[id])?saved.bindings[id]:key]));
    return new Set(Object.values(bindings)).size===ACTIONS.length?bindings:{...DEFAULT_SHORTCUTS};
  } catch {return {...DEFAULT_SHORTCUTS};}
}
export function shortcutBinding(event) {
  if(event.isComposing || event.repeat || event.altKey || event.metaKey || typeof event.key!=="string" || !/^[a-zA-Z0-9]$/.test(event.key))return null;
  const key=(event.ctrlKey?"Ctrl+":"")+(event.shiftKey?"Shift+":"")+event.key.toUpperCase();
  return safeBinding(key)?key:null;
}
const FIXED_GROUPS = [
  {title:"Navigation",subtitle:"Built into the interface",rows:[
    ["Move between controls",[["Tab"],["Shift","Tab"]]],
    ["Move through app menus",[["↑"],["↓"],["←"],["→"]]],
    ["Open a menu or choose a menu item",[["Enter"],["Space"]]],
    ["Close a menu or dialog",[["Esc"]]],
    ["Open a context menu",[["Shift","F10"],["Context menu"]]],
    ["Rename a focused record tab",[["F2"]]],
    ["Close a focused record tab",[["Delete"]]],
  ]},
  {title:"Editing & graphs",subtitle:"While the control is focused or hovered",rows:[
    ["Adjust a focused slider",[["←"],["→"]]],
    ["Step a hovered number, slider or dropdown",[["Mouse wheel"]]],
    ["Fine-step an eligible numeric field",[["Shift","Mouse wheel"]]],
    ["Fine-adjust an eligible slider",[["Shift","Drag"]]],
    ["Move the focused graph cursor",[["←"],["→"]]],
    ["Move the graph cursor by 10 samples",[["Shift","←"],["Shift","→"]]],
    ["Jump to a graph edge",[["Home"],["End"]]],
  ]},
];
/** Owner of shortcut preferences and binding UI. The menu is the only dispatcher. */
export function createShortcutSettings(doc) {
  let storage;
  try { storage=doc.defaultView.localStorage; } catch {}
  let raw=null;
  try {raw=storage?.getItem(SHORTCUT_STORAGE)??null;} catch {}
  let bindings=readShortcutBindings(raw), dialog, help, result, scroll, recording=null, prior;
  const observers=new Set(), buttons=new Map();
  const node=(tag,cls,text)=>{
    const x=doc.createElement(tag);
    if(cls)x.className=cls;
    if(text!==undefined)x.textContent=text;
    return x;
  };
  const keycaps=chord=>{
    const group=node("span","hr-keys-chord");
    chord.forEach((part,i)=>{
      if(i)group.append(node("span","hr-keys-plus","+"));
      group.append(node("kbd","hr-keys-cap",part));
    });
    return group;
  };
  function display(action) {
    const b=buttons.get(action.id);
    b.replaceChildren(keycaps(bindings[action.id].split("+")));
    b.setAttribute("aria-label","Change "+action.label+" shortcut, currently "+bindings[action.id]);
    b.setAttribute("aria-pressed",String(recording===action.id));
  }
  function announce(message,error=false) {
    result.textContent=message;
    result.dataset.error=String(error);
  }
  function sync() {
    let saved=false;
    try {
      if(storage){storage.setItem(SHORTCUT_STORAGE,JSON.stringify({version:1,bindings}));saved=true;}
    } catch {}
    ACTIONS.forEach(display);
    observers.forEach(fn=>fn());
    return saved?"":" Changes apply until this page is closed; the browser couldn’t save them.";
  }
  function cancelRecording(message="Recording canceled.") {
    if(!recording)return;
    const action=ACTIONS.find(x=>x.id===recording);
    recording=null;
    display(action);
    help.hidden=true;
    if(message)announce(message);
  }
  function begin(action) {
    const already=recording===action.id;
    cancelRecording("");
    if(already){announce("Recording canceled.");return;}
    recording=action.id;
    display(action);
    help.hidden=false;
    announce("Press a key for "+action.label+".");
  }
  function record(e) {
    if(!recording || !dialog.open || e.defaultPrevented || e.isComposing)return;
    if(e.key==="Tab"){cancelRecording();return;}
    if(["Alt","Control","Meta","Shift","AltGraph"].includes(e.key))return;
    if(e.key==="Escape"){
      e.preventDefault();e.stopPropagation();cancelRecording();return;
    }
    // Do not intercept a browser/OS combination even when the user tries it here.
    const key=shortcutBinding(e);
    if(!key){
      if(!e.altKey&&!e.metaKey&&!e.ctrlKey&&(e.key?.length===1||e.key==="Enter")){e.preventDefault();}
      if(!e.repeat)announce("That key isn’t available here. Try a letter or number, or press Esc to cancel.",true);
      return;
    }
    e.preventDefault();e.stopPropagation();
    const current=ACTIONS.find(x=>x.id===recording);
    const conflict=ACTIONS.find(x=>x.id!==current.id&&bindings[x.id]===key);
    if(conflict){announce(key+" is assigned to "+conflict.label+". Choose another key.",true);return;}
    bindings={...bindings,[current.id]:key};
    cancelRecording("");
    announce(current.label+" is now "+key+"."+sync());
  }
  function group(title, subtitle, editable=false) {
    const section=node("section","hr-keys-group");
    const heading=node("div","hr-keys-section");
    heading.append(node("h3","",title),node("span","hr-keys-tag",editable?"Editable":"Fixed"));
    const list=node("dl","hr-keys-list");
    section.append(heading,node("p","hr-keys-section-note",subtitle),list);
    return [section,list];
  }
  function row(list,name,value, detail) {
    const line=node("div","hr-keys-row"), term=node("dt","",name);
    if(detail)term.append(node("small","hr-keys-detail",detail));
    const item=node("dd","");item.append(value);
    line.append(term,item);list.append(line);
  }
  function build() {
    dialog=node("dialog","hr-keys-dialog");
    dialog.id="web-shortcuts";
    dialog.setAttribute("aria-labelledby","hr-keys-title");
    dialog.setAttribute("aria-describedby","hr-keys-intro");
    const heading=node("header","hr-keys-header"), title=node("h2","","Keyboard shortcuts");
    title.id="hr-keys-title";
    const intro=node("p","","Select a keybind to change it. Fixed shortcuts are listed below.");
    intro.id="hr-keys-intro";
    heading.append(title,intro);
    scroll=node("div","hr-keys-scroll");
    scroll.tabIndex=0;
    scroll.setAttribute("role","region");scroll.setAttribute("aria-label","Shortcut reference");
    const [actions,list]=group("Record editing","These are inactive while you’re typing or a dialog is open.",true);
    for(const action of ACTIONS){
      const b=node("button","hr-keys-bind");b.type="button";
      b.addEventListener("click",()=>begin(action));
      buttons.set(action.id,b);display(action);row(list,action.label,b,action.detail);
    }
    const fixed=node("div","hr-keys-fixed");
    for(const {title,subtitle,rows} of FIXED_GROUPS){
      const [section,details]=group(title,subtitle);
      for(const [name,chords] of rows){
        const display=node("span","hr-keys-options");
        for(const chord of chords)display.append(keycaps(chord));
        row(details,name,display);
      }
      fixed.append(section);
    }
    scroll.append(actions,fixed);
    const footer=node("footer","hr-keys-footer"), controls=node("div","hr-keys-footer-controls");
    const reset=node("button","","Reset defaults"), close=node("button","hr-keys-close","Close");
    reset.type=close.type="button";close.autofocus=true;
    reset.addEventListener("click",()=>{cancelRecording("");bindings={...DEFAULT_SHORTCUTS};announce("Default bindings restored."+sync());});
    close.addEventListener("click",()=>dialog.close());
    const feedback=node("div","hr-keys-feedback");
    help=node("p","","Use a letter or number (optionally with Shift), Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z. Esc cancels.");help.hidden=true;
    result=node("p","hr-keys-result");result.setAttribute("role","status");result.setAttribute("aria-atomic","true");
    feedback.append(help,result);controls.append(reset,close);footer.append(feedback,controls);
    dialog.append(heading,scroll,footer);
    dialog.addEventListener("keydown",record,true);
    dialog.addEventListener("cancel",e=>{if(recording){e.preventDefault();cancelRecording();}});
    dialog.addEventListener("close",()=>{
      cancelRecording("");
      if(prior?.isConnected && !prior.closest("[hidden]"))prior.focus();
    });
    doc.body.append(dialog);
  }
  return {
    open(){
      if(dialog?.open)return;
      prior=doc.activeElement;
      if(!dialog)build();
      announce("");
      dialog.showModal();
      scroll.scrollTop=0;
    },
    value(id){return bindings[id]||"";},
    match(event){
      const key=shortcutBinding(event);
      if(!key)return null;
      return ACTIONS.find(({id})=>bindings[id]===key)?.id||null;
    },
    subscribe(callback){observers.add(callback);return ()=>observers.delete(callback);},
  };
}
