const {createMenuSurface,bindMenuDismissal}=await import(new URL("./menu-surface.js"+new URL(import.meta.url).search,import.meta.url));
/** Browser counterpart of the Windows File / Settings / Help menu. */
const { DEFAULT_SHORTCUTS, shortcutBinding } = await import(new URL("./web-shortcuts.js"+new URL(import.meta.url).search,import.meta.url));
// Keep the action IDs and shortcuts stable; only regroup the existing commands.
export const MENU = [
  ["File",[
    {label:"New record",action:"new-record"},
    {label:"Open record file",action:"open-project"},
    {label:"Duplicate record",action:"duplicate-record",when:"hasRecord"},
    {label:"Recover drafts",action:"recover-drafts"},
    {label:"Workspaces",action:"switch-workspace"},
    "separator",
    {label:"Save",action:"save-project",when:"hasRecord"},
    {label:"Save As",action:"collect-project",when:"hasRecord"},
    "separator",
    {label:"Import Hornresp record",action:"import-hr-record"},
    {label:"Export",when:"hasRecord",children:[
      {label:"Export current record",action:"export-current-record",when:"hasRecord"},
      "separator",
      {label:"Stock Hornresp record",action:"export-hr-record",when:"hasRecord"},
      {label:"AkAbak script",action:"export-akabak",when:"hasRecord"},
      "separator",
      {label:"Response data (CSV)",action:"export-response-csv",when:"hasRecord"},
      {label:"Response files (ZIP)",action:"export-response-zip",when:"hasRecord"}
    ]}
  ]],
  ["Libraries",[
    {label:"Record library",action:"record-editor"},
    {label:"Driver library",action:"paste-driver-from-db"},
    {label:"Room profile library",action:"room-library"}
  ]],
  ["Edit",[
    {label:"Undo",action:"undo",when:"canUndo"},
    {label:"Redo",action:"redo",when:"canRedo"}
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
    const surface=createMenuSurface(doc,{className:"hr-web-menu-popup"+(parent?" hr-web-menu-submenu":""),label});
    const panel=surface.element;panel.id=prefix+"-"+(++serial);
    return {panel,surface,parent,items:[],name:parent?.group.name||label};
  }
  function topButton(button){
    for(const top of roots)top.button.tabIndex=top.button===button?0:-1;
  }
  function itemFocus(popup,position){popup.surface.focusItem(position);}
  function closeNested(restore=false){
    if(!openNested) return;
    const branch=openNested;
    branch.surface.close();
    branch.parent.button.setAttribute("aria-expanded","false");
    openNested=null;
    if(restore)branch.parent.button.focus();
  }
  function closeAll(restore=false){
    closeNested();
    if(!openTop) return;
    const top=openTop;
    top.surface.close();top.button.setAttribute("aria-expanded","false");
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
    top.surface.openAt({anchor:top.button});top.button.setAttribute("aria-expanded","true");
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
    item.branch.surface.openAt({anchor:item.button,placement:"submenu"});item.button.setAttribute("aria-expanded","true");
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
      if(def==="separator"){to.surface.appendSeparator();continue;}
      const shortcut=shortcuts?.value(def.action)||DEFAULT_SHORTCUTS[def.action]||"";
      let item;
      const row=to.surface.appendItem({label:def.label,accessory:shortcut||(def.children?"▸":def.checked?"✓":""),checked:def.checked?false:null,className:"hr-web-menu-item",onSelect:()=>choose(item)});
      const {button,name,accessory}=row;
      button.dataset.action=def.action||"";
      name.classList.add("hr-web-menu-label");accessory.classList.add("hr-web-menu-accessory");
      const mark=def.checked?accessory:null;
      if(mark){mark.classList.add("hr-web-menu-check");mark.hidden=true;}
      item={button,def,group:to,branch:null,mark,accessory};
      to.items.push(item);allItems.push(item);itemsByButton.set(button,item);
      if(def.children){
        const row=makeNode(doc,"div","hr-web-menu-branch");
        row.setAttribute("role","none");
        const branch=popup(def.label,item);item.branch=branch;
        button.setAttribute("aria-haspopup","menu");
        button.setAttribute("aria-expanded","false");
        button.setAttribute("aria-controls",branch.panel.id);
        row.append(button,branch.panel);to.panel.append(row);
        appendItems(def.children,branch);
      }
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
    } else if(e.key.length===1 && !e.ctrlKey && !e.metaKey && !e.altKey && /[a-z0-9]/i.test(e.key)){
      const active=item.group.items.filter(row=>!row.button.disabled);
      const index=active.indexOf(item);
      for(let offset=1;offset<=active.length;offset++){
        const next=active[(index+offset)%active.length];
        if(next.def.label.toLowerCase().startsWith(e.key.toLowerCase())){
          stop(e);next.button.focus();break;
        }
      }
    }
  });
  const unbindDismiss=bindMenuDismissal(doc,{isOpen:()=>!!openTop,contains:isInside,close:()=>closeAll()});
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
    unbindDismiss();
    doc.removeEventListener("keydown",recordShortcuts);
    root.remove();
  }
  update();
  return {update,destroy};
}

