/** Canonical popup menu surface: item construction, positioning, focus,
 * activation and dismissal. Each caller owns the commands and their data. */
const create=(doc,tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const focus=node=>node?.focus?.({preventScroll:true});
export function menuItems(element){return [...element.querySelectorAll('button[role^="menuitem"]:not(:disabled)')].filter(n=>!n.closest('[hidden]')&&n.closest('.hr-menu-surface')===element);}
export function moveMenuFocus(element,position,active=element.ownerDocument.activeElement){
 const items=menuItems(element);if(!items.length)return false;
 const index=items.indexOf(active);
 const next=position==="first"?0:position==="last"?items.length-1:index<0?(position>0?0:items.length-1):(index+position+items.length)%items.length;
 focus(items[next]);return true;
}
export function menuNavigation(element,event){
 const position={ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[event.key];
 if(position===undefined)return false;
 if(!moveMenuFocus(element,position))return false;
 event.preventDefault();event.stopPropagation();return true;
}
export function positionMenu(element,{anchor=null,x=0,y=0,placement="below",boundary=null}={}){
 const win=element.ownerDocument.defaultView,v=win.visualViewport,pad=8;
 const viewLeft=v?.offsetLeft||0,viewTop=v?.offsetTop||0,viewRight=viewLeft+(v?.width||win.innerWidth),viewBottom=viewTop+(v?.height||win.innerHeight);
 const limits=boundary?.getBoundingClientRect();
 const left=Math.max(viewLeft,limits?.left??viewLeft),top=Math.max(viewTop,limits?.top??viewTop);
 const width=Math.max(0,Math.min(viewRight,limits?.right??viewRight)-left),height=Math.max(0,Math.min(viewBottom,limits?.bottom??viewBottom)-top);
 element.style.maxWidth=Math.max(0,width-2*pad)+"px";
 element.style.maxHeight=Math.max(0,height-2*pad)+"px";
 const box=element.getBoundingClientRect(),r=anchor?.getBoundingClientRect();
 if(r){
   if(placement==="submenu"){x=r.right; y=r.top;if(x+box.width>left+width-pad)x=r.left-box.width;}
   else{x=placement==="below-end"?r.right-box.width:r.left;y=r.bottom+3;if(y+box.height>top+height-pad&&r.top-box.height-3>=top+pad)y=r.top-box.height-3;}
 }
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
 element.style.left=clamp(x,left+pad,left+width-box.width-pad)+"px";
 element.style.top=clamp(y,top+pad,top+height-box.height-pad)+"px";
}
export function createMenuSurface(doc,{className="",label="",element=null,role="menu"}={}){
 const surface=element||create(doc,"div");
 surface.classList.add("hr-menu-surface");
 if(className)surface.classList.add(...className.split(/\s+/).filter(Boolean));
 surface.setAttribute("role",role);if(label)surface.setAttribute("aria-label",label);
 surface.tabIndex=-1;surface.hidden=true;
 const native=typeof surface.showPopover==="function";
 if(native)surface.setAttribute("popover","manual");
 function appendItem({label,icon=null,accessory="",disabled=false,checked=null,ariaLabel=null,className="",onSelect=()=>{}}){
   const button=create(doc,"button","hr-menu-item"+(className?" "+className:""));button.type="button";button.tabIndex=-1;button.disabled=disabled;
   button.setAttribute("role",checked===null?"menuitem":"menuitemcheckbox");
   const name=create(doc,"span","hr-menu-label",label),hint=create(doc,"span","hr-menu-accessory",accessory);
   hint.setAttribute("aria-hidden","true");
   if(ariaLabel)button.setAttribute("aria-label",ariaLabel);
   if(checked!==null)button.setAttribute("aria-checked",String(checked));
   if(icon){
     const glyph=create(doc,"span","hr-command-icon");glyph.setAttribute("data-icon",icon);glyph.setAttribute("aria-hidden","true");button.append(glyph);
   }
   button.append(name,hint);button.addEventListener("click",()=>{if(!button.disabled)onSelect(button);});
   surface.append(button);return {button,name,accessory:hint};
 }
 function appendSeparator(){const line=create(doc,"div","hr-menu-divider");line.setAttribute("role","separator");surface.append(line);return line;}
 function openAt(position,{focusItem=null}={}){
   surface.hidden=false;
   if(native&&!surface.matches(":popover-open")){try{surface.showPopover();}catch{}}
   positionMenu(surface,position);
   if(focusItem!==null){if(!moveMenuFocus(surface,focusItem))focus(surface);}
 }
 function close(){if(native&&surface.matches(":popover-open"))surface.hidePopover();surface.hidden=true;}
 return {element:surface,appendItem,appendSeparator,openAt,close,focusItem:pos=>moveMenuFocus(surface,pos),navigation:event=>menuNavigation(surface,event)};
}
/** Common outside / viewport dismissal. Preserve each owner's focus policy. */
export function bindMenuDismissal(doc,{isOpen,contains,close,onHostClose=null,viewport=true}){
 const win=doc.defaultView,off=[];
 const bind=(target,event,fn,capture=true)=>{target.addEventListener(event,fn,capture);off.push(()=>target.removeEventListener(event,fn,capture));};
 const outside=e=>{if(isOpen()&&!contains(e.target))close();};
 bind(doc,"pointerdown",outside);bind(doc,"focusin",outside);
 if(onHostClose)bind(doc,"close",e=>{if(isOpen()&&onHostClose(e.target))close();});
 if(viewport){bind(win,"resize",()=>{if(isOpen())close();});bind(win,"blur",()=>{if(isOpen())close();},false);}
 return ()=>off.forEach(fn=>fn());
}
/** Existing native details menus retain their .open state while sharing the
 * anchored surface and dismissal behavior; form controls remain native. */
export function bindDetailsMenu(details,trigger,body){
 const doc=details.ownerDocument,surface=createMenuSurface(doc,{element:body,role:"group"});
 const open=()=>{if(details.open)surface.openAt({anchor:trigger});else surface.close();trigger.setAttribute("aria-expanded",String(details.open));};
 trigger.setAttribute("aria-haspopup","true");trigger.setAttribute("aria-expanded",String(details.open));
 details.addEventListener("toggle",open);
 const close=(restore=false)=>{details.open=false;surface.close();trigger.setAttribute("aria-expanded","false");if(restore)focus(trigger);};
 // Delegate dismissal to the local details node's document, but discard the
 // global listeners when dynamically rebuilt instances disconnect.
 const outside=e=>{if(!details.isConnected){cleanup();return;}if(details.open&&!details.contains(e.target))close();};
 const key=e=>{if(!details.open||e.key!=="Escape")return;e.preventDefault();e.stopPropagation();close(true);};
 const cleanup=()=>{doc.removeEventListener("pointerdown",outside,true);doc.removeEventListener("focusin",outside,true);details.removeEventListener("keydown",key);};
 doc.addEventListener("pointerdown",outside,true);doc.addEventListener("focusin",outside,true);details.addEventListener("keydown",key);
 if(details.open)open();
 return {close,destroy(){cleanup();close();details.removeEventListener("toggle",open);}};
}
