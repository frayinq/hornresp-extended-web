/** Browser counterpart of the Windows File / Settings / Help menu. */
const { DEFAULT_SHORTCUTS, shortcutBinding } = await import(new URL("./web-shortcuts.js"+new URL(import.meta.url).search,import.meta.url));
// Keep the action IDs and shortcuts stable; only regroup the existing commands.
export const MENU = [
  ["File",[
    {label:"New record",action:"new-record"},
    {label:"Duplicate record",action:"duplicate-record",when:"hasRecord"},
    {label:"Open Hornresp Extended record",action:"open-project"},
    {label:"Recover Drafts",action:"recover-drafts"},
    {label:"Save",action:"save-project",when:"hasRecord"},
    {label:"Save As",action:"collect-project",when:"hasRecord"},
    "separator",
    {label:"Import",children:[
      {label:"Hornresp record",action:"import-hr-record"},
      {label:"Room gain profile locally",action:"import-room-gain",when:"hasRecord"},
      {label:"Room gain from REW",action:"import-rew-room-gain",when:"hasRecord"}
    ]},
    {label:"Export",children:[
      {label:"Hornresp record",action:"export-hr-record",when:"hasRecord"},
      {label:"AkAbak script",action:"export-akabak",when:"hasRecord"},
      "separator",
      {label:"All response data (.csv)",action:"export-response-csv",when:"hasRecord"},
      {label:"All response files (.zip)",action:"export-response-zip",when:"hasRecord"}
    ]}
  ]],
  ["Edit",[
    {label:"Undo",action:"undo",when:"canUndo"},
    {label:"Redo",action:"redo",when:"canRedo"},
    "separator",
    {label:"Record editor",action:"record-editor"},
    {label:"Find record",action:"find-record"},
    {label:"Sort records",action:"sort-records"}
  ]],
  ["Driver",[
    {label:"Copy Driver",action:"copy-driver",when:"hasDriver"},
    {label:"Paste Driver",action:"paste-driver",when:"hasEditableRecord"},
    "separator",
    {label:"Copy Driver to Database",action:"copy-driver-to-db",when:"hasDriver"},
    {label:"Paste Driver from Database",action:"paste-driver-from-db",when:"hasEditableRecord"},
    "separator",
    {label:"Import local driver",action:"import-hr-driver"},
    {label:"Export Hornresp driver",action:"export-hr-driver"}
  ]],
  ["Signal",[
    {label:"Filters, EQ and delay",action:"signal",when:"hasEditableRecord"},
    {label:"Set drive level to Xmax",action:"xmax-drive",when:"hasEditableRecord"}
  ]],
  ["Help",[
    {label:"Keyboard shortcuts",action:"shortcuts"},
    {label:"Credits",action:"about"}
  ]]
];
let instance = 0;
function makeNode(doc, tag, cls, content) {
  const n=doc.createElement(tag);
  if(cls) n.className=cls;
  if(content!=null) n.textContent=content;
  return n;
}
/**
 * Use the web menu's local key events to keep a fresh browser user gesture
 * through run() for file selection or clipboard. The promise may finish later.
 */
export function createWebMenu(container,{run,setStatus=()=>{},shortcuts}={}) {
  if(!container || typeof run!=="function") throw new TypeError("A menu container and action handler are required.");
  const doc=container.ownerDocument || globalThis.document;
  const root=makeNode(doc,"div","hr-web-menubar");
  root.setAttribute("role","menubar");root.setAttribute("aria-label","Hornresp menus");
  container.append(root);
  const prefix="hr-web-menu-"+(++instance);
  let serial=0,openTop=null,openNested=null;
  const state={hasRecord:false,hasDriver:false,canUndo:false,canRedo:false,dark:false};
  let driverStateExplicit=false;
  const allItems=[];
  const itemsByButton=new Map();
  const roots=[];
  const isInside=target=>target && root.contains(target);
  function popup(label,parent){
    const panel=makeNode(doc,"div","hr-web-menu-popup"+(parent?" hr-web-menu-submenu":""));
    panel.setAttribute("role","menu");panel.setAttribute("aria-label",label);
    panel.hidden=true;panel.id=prefix+"-"+(++serial);
    return {panel,parent,items:[]};
  }
  function topButton(button){
    for(const top of roots)top.button.tabIndex=top.button===button?0:-1;
  }
  function itemFocus(popup,position){
    const active=popup.items.filter(item=>!item.button.disabled);
    if(!active.length)return;
    let selected;
    if(position==="first"||position==="last")selected=position==="first"?active[0]:active.at(-1);
    else {
      const ix=active.findIndex(x=>x.button===doc.activeElement);
      selected=active[ix<0?(position>0?0:active.length-1):(ix+position+active.length)%active.length];
    }
    selected.button.focus();
  }
  function closeNested(restore=false){
    if(!openNested) return;
    const branch=openNested;
    branch.panel.hidden=true;
    branch.parent.button.setAttribute("aria-expanded","false");
    openNested=null;
    if(restore)branch.parent.button.focus();
  }
  function closeAll(restore=false){
    closeNested();
    if(!openTop) return;
    const top=openTop;
    top.panel.hidden=true;top.button.setAttribute("aria-expanded","false");
    openTop=null;
    if(restore)top.button.focus();
  }
  function openRoot(top, focus="first"){
    if(openTop===top){
      if(focus) itemFocus(top,focus);
      return;
    }
    closeAll();
    openTop=top;
    top.panel.hidden=false;top.button.setAttribute("aria-expanded","true");
    topButton(top.button);
    if(focus)itemFocus(top,focus);
  }
  function selectRootRelative(from,delta,open){
    const ix=roots.indexOf(from);
    const next=roots[((ix<0?0:ix)+delta+roots.length)%roots.length];
    if(open)openRoot(next);
    else{topButton(next.button);next.button.focus();}
  }
  function openBranch(item){
    if(item.button.disabled || !item.branch) return;
    closeNested();
    openNested=item.branch;
    item.branch.panel.hidden=false;item.button.setAttribute("aria-expanded","true");
    itemFocus(item.branch,"first");
  }
  function invoke(action){
    if(!action)return;
    if(openTop)closeAll(true);
    const payload=action==="set-theme"?{theme:state.dark?"light":"dark"}:undefined;
    try {Promise.resolve(run(action,payload)).catch(error=>setStatus(error?.message||"Couldn't run that command.",true));}
    catch(error){setStatus(error?.message||"Couldn't run that command.",true);}
  }
  function choose(item){
    if(item.button.disabled) return;
    if(item.branch) openBranch(item);
    else invoke(item.def.action);
  }
  function appendItems(definitions,to){
    for(const def of definitions){
      if(def==="separator"){
        const line=makeNode(doc,"div","hr-web-menu-divider");
        line.setAttribute("role","separator");to.panel.append(line);
        continue;
      }
      const button=makeNode(doc,"button","hr-web-menu-item");
      button.type="button";button.tabIndex=-1;button.dataset.action=def.action||"";
      button.setAttribute("role",def.checked?"menuitemcheckbox":"menuitem");
      const name=makeNode(doc,"span","hr-web-menu-label",def.label);
      const accessory=makeNode(doc,"span","hr-web-menu-accessory",(shortcuts?.value(def.action)||DEFAULT_SHORTCUTS[def.action])||(def.children?"▸":def.checked?"✓":""));
      accessory.setAttribute("aria-hidden","true");
      const mark=def.checked?accessory:null;
      if(def.checked){
        mark.classList.add("hr-web-menu-check");button.setAttribute("aria-checked","false");
        mark.hidden=true;
        button.append(mark,name);
      } else button.append(name,accessory);
      const item={button,def,group:to,branch:null,mark};
      item.accessory=accessory;
      to.items.push(item);allItems.push(item);itemsByButton.set(button,item);
      button.addEventListener("click",()=>choose(item));
      if(def.children){
        const row=makeNode(doc,"div","hr-web-menu-branch");
        row.setAttribute("role","none");
        const branch=popup(def.label,item);item.branch=branch;
        button.setAttribute("aria-haspopup","menu");
        button.setAttribute("aria-expanded","false");
        button.setAttribute("aria-controls",branch.panel.id);
        row.append(button,branch.panel);to.panel.append(row);
        appendItems(def.children,branch);
      } else to.panel.append(button);
    }
  }
  for(const [label,definitions] of MENU){
    const wrap=makeNode(doc,"div","hr-web-menu-root");wrap.setAttribute("role","none");
    const b=makeNode(doc,"button","hr-web-menu-title",label);
    b.type="button";b.tabIndex=roots.length?-1:0;
    b.setAttribute("role","menuitem");b.setAttribute("aria-haspopup","menu");
    b.setAttribute("aria-expanded","false");
    const top=popup(label,null);
    top.button=b;roots.push(top);
    b.setAttribute("aria-controls",top.panel.id);
    wrap.append(b,top.panel);root.append(wrap);
    b.addEventListener("focus",()=>topButton(b));
    b.addEventListener("click",()=>openTop===top?closeAll(true):openRoot(top));
    b.addEventListener("pointerenter",e=>{
      if(e.pointerType==="mouse" && openTop && openTop!==top) {
        openRoot(top,false);
        b.focus();
      }
    });
    appendItems(definitions,top);
  }
  const stop=e=>{e.preventDefault();e.stopPropagation();};
  root.addEventListener("keydown",e=>{
    const target=e.target.closest?.("button");
    const top=roots.find(x=>x.button===target);
    const item=itemsByButton.get(target);
    if(e.key==="Tab"){closeAll();return;}
    if(e.key==="Escape" && openTop){
      stop(e);if(openNested)closeNested(true);else closeAll(true);
      return;
    }
    if(top){
      if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
        stop(e);selectRootRelative(top,e.key==="ArrowLeft"?-1:1,!!openTop);
      } else if(e.key==="Home"||e.key==="End"){
        stop(e);
        const t=e.key==="Home"?roots[0]:roots.at(-1);
        if(openTop)openRoot(t);else{topButton(t.button);t.button.focus();}
      } else if(e.key==="ArrowDown"||e.key==="ArrowUp"||e.key===" "||e.key==="Enter"){
        stop(e);openRoot(top,e.key==="ArrowUp"?"last":"first");
      }
      return;
    }
    if(!item) return;
    if(e.key==="ArrowDown"||e.key==="ArrowUp"||e.key==="Home"||e.key==="End"){
      stop(e);itemFocus(item.group,{ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[e.key]);
    } else if(e.key==="Enter"||e.key===" "){
      stop(e);choose(item);
    } else if(e.key==="ArrowRight"){
      stop(e);
      if(item.branch)openBranch(item);
      else if(!item.group.parent)selectRootRelative(openTop,1,true);
    } else if(e.key==="ArrowLeft"){
      stop(e);
      if(item.group.parent)closeNested(true);
      else selectRootRelative(openTop,-1,true);
    }
  });
  const outside=e=>{if(openTop && !isInside(e.target))closeAll();};
  doc.addEventListener("pointerdown",outside,true);
  doc.addEventListener("focusin",outside,true);
  const recordShortcuts=e=>{
    // Allow the browser's own history inside text fields. Shortcuts apply to
    // the record only when focus is outside text entry and wizard dialogs.
    if(e.defaultPrevented||doc.querySelector("dialog[open]"))return;
    const t=e.target;
    if(t?.isContentEditable || t?.closest?.("input,select,textarea,[contenteditable]"))return;
    const key=shortcutBinding(e);
    const action=shortcuts?shortcuts.match(e):Object.keys(DEFAULT_SHORTCUTS).find(id=>DEFAULT_SHORTCUTS[id]===key);
    if(action && state[action==="undo"?"canUndo":"canRedo"]){stop(e);invoke(action);}
  };
  doc.addEventListener("keydown",recordShortcuts);
  function updateShortcutHints(){
    for(const item of allItems){
      if(!Object.hasOwn(DEFAULT_SHORTCUTS,item.def.action))continue;
      const key=shortcuts?.value(item.def.action)||DEFAULT_SHORTCUTS[item.def.action];
      item.accessory.textContent=key;
      item.button.setAttribute("aria-keyshortcuts",key.replace("Ctrl","Control"));
    }
  }
  const unsubscribe=shortcuts?.subscribe(updateShortcutHints);
  updateShortcutHints();
  function update(next={}){
    if(Object.hasOwn(next,"hasDriver"))driverStateExplicit=true;
    Object.assign(state,next);
    if(!driverStateExplicit)state.hasDriver=state.hasRecord;
    for(const item of allItems){
      if(item.def.when)item.button.disabled=!state[item.def.when];
      if(item.def.checked){
        const selected=!!state.dark;
        item.button.setAttribute("aria-checked",String(selected));
        item.mark.hidden=!selected;
      }
    }
    if(openNested?.parent.button.disabled)closeNested();
  }
  function destroy(){
    closeAll();
    unsubscribe?.();
    doc.removeEventListener("pointerdown",outside,true);
    doc.removeEventListener("focusin",outside,true);
    doc.removeEventListener("keydown",recordShortcuts);
    root.remove();
  }
  update();
  return {update,destroy};
}

