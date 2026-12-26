const {createMenuSurface,bindMenuDismissal}=await import(new URL("./menu-surface.js"+new URL(import.meta.url).search,import.meta.url));
const {createConfirmationPopover}=await import(new URL("./confirmation-popover.js"+new URL(import.meta.url).search,import.meta.url));
export function createLibraryEntryActions({dialog,host,panelHost=null,bulkHost=null,list,getRows,getSelected,key,canDelete=()=>true,deleteEntries,report=()=>{},onMode=()=>{},label="entries",download=null,downloadLabel="Download copy",canDownload=()=>true,canBulk=null}){
 const doc=dialog.ownerDocument,make=(tag,text,cls)=>{const n=doc.createElement(tag);n.textContent=text||"";if(cls)n.className=cls;return n;};
 const bar=make("div","","hr-library-entry-actions"),trigger=make("button","⋯","hr-library-entry-menu-trigger");
 trigger.type="button";trigger.title="Selected entry actions";trigger.setAttribute("aria-label","Library actions");trigger.setAttribute("aria-haspopup","menu");
 const surface=createMenuSurface(doc,{className:"hr-library-entry-menu",label:"Library actions"}),menu=surface.element;
 bar.append(trigger,menu);if(panelHost){bar.classList.add("hr-library-panel-menu","hr-format-panel-options");panelHost.prepend(bar);}else host.append(bar);
 const open=()=>!menu.hidden;
 const close=(restore=false)=>{surface.close();trigger.setAttribute("aria-expanded","false");if(restore)trigger.focus({preventScroll:true});};
 const action=(name,run)=>surface.appendItem({label:name,onSelect:()=>{close(true);try{Promise.resolve(run()).catch(e=>report(e.message));}catch(e){report(e.message);}}}).button;
 const confirm=createConfirmationPopover(dialog,{report});
 let bulk=false,checked=new Map();
 const toolbar=make("div","","hr-library-bulk-actions"),count=make("span","0 selected"),all=make("button","Select visible"),del=make("button","Delete selected","hr-destructive-action"),done=make("button","Done");
 for(const b of [all,del,done])b.type="button";
 toolbar.hidden=true;toolbar.append(count,all,del,done);(bulkHost||bar).append(toolbar);
 const rows=()=>getRows().filter(x=>x&&canDelete(x));
 const ids=()=>new Set(rows().map(key));
 function sync(){
  const visible=ids();for(const k of checked.keys())if(!visible.has(k))checked.delete(k);
  count.textContent=checked.size+" selected";del.disabled=!checked.size;all.disabled=!visible.size;
  all.textContent=checked.size&&checked.size===visible.size?"Clear selection":"Select visible";
  const selected=getSelected();if(remove)remove.disabled=!selected||!canDelete(selected);if(multiple){multiple.disabled=!(canBulk?canBulk():visible.size)&&!bulk;multiple.hidden=bulk;}
  if(downloadAction)downloadAction.disabled=!canDownload(selected);
  trigger.disabled=bulk;
 }
 function draw(){
  const entries=getRows();
  const options=[...list.querySelectorAll(".hr-driver-picker-option")];
  options.forEach((node,i)=>{
   node.querySelector(".hr-library-bulk-check")?.remove();
   const e=entries[i];if(!bulk||!e||!canDelete(e))return;
   const check=make("input","","hr-library-bulk-check");check.type="checkbox";check.checked=checked.has(key(e));check.setAttribute("aria-label","Select "+e.name+" for deletion");
   check.addEventListener("click",event=>event.stopPropagation());check.addEventListener("keydown",event=>event.stopPropagation());
   check.addEventListener("change",()=>{if(check.checked)checked.set(key(e),e);else checked.delete(key(e));sync();});
   node.prepend(check);
  });
  sync();
 }
 function mode(next){bulk=next;checked.clear();toolbar.hidden=!bulk;list.classList.toggle("hr-library-bulk-mode",bulk);onMode(next);draw();}
 function request(anchor,items){
  if(!items.length)return;
  const text=items.length===1?"Delete "+items[0].name+" from the library?":"Delete "+items.length+" selected "+label+" from the library?";
  confirm.open(anchor,{text,confirmLabel:"Delete",stillValid:()=>dialog.open,
    confirm:async()=>{await deleteEntries(items);if(bulk)mode(false);else draw();}});
 }
 const downloadAction=download?action(downloadLabel,download):null;
 const remove=deleteEntries?action("Delete",()=>{const e=getSelected();if(e&&canDelete(e))request(trigger,[e]);}):null;
 const multiple=deleteEntries?make("button","Select multiple","hr-library-select-multiple"):null;
 if(multiple){multiple.type="button";multiple.onclick=()=>mode(true);(bulkHost||bar).append(multiple);}
 const openMenu=(position="first")=>{sync();surface.openAt({anchor:trigger},{focusItem:position});trigger.setAttribute("aria-expanded","true");};
 trigger.onclick=()=>open()?close(true):openMenu();
 trigger.addEventListener("keydown",e=>{if(!open()&&(e.key==="ArrowDown"||e.key==="ArrowUp")){e.preventDefault();openMenu(e.key==="ArrowUp"?"last":"first");}});
 menu.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close(true);}else if(e.key==="Tab")close();else surface.navigation(e);});
 const unbind=bindMenuDismissal(doc,{isOpen:open,contains:target=>bar.contains(target),close:()=>close(),onHostClose:target=>target===dialog});
 all.onclick=()=>{if(checked.size===rows().length)checked.clear();else for(const e of rows())checked.set(key(e),e);draw();};
 done.onclick=()=>mode(false);del.onclick=()=>request(del,[...checked.values()]);
 dialog.addEventListener("close",()=>{close();unbind();},{once:true});
 return {draw,sync,trigger,downloadAction,get active(){return bulk;}};
}
