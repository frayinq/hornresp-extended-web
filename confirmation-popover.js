// Anchored, explicit confirmation for previously guarded destructive actions.
// The consumer captures its own target and supplies a current-selection guard.
let serial=0;
export function createConfirmationPopover(host,{report=()=>{}}={}){
 const doc=host.ownerDocument,win=doc.defaultView;
 const make=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const popup=make("div","hr-confirm-popover"),message=make("p","hr-confirm-description"),actions=make("div","hr-confirm-actions");
 message.id="hr-confirm-message-"+(++serial);
 popup.setAttribute("role","dialog");popup.setAttribute("aria-label","Confirmation");popup.setAttribute("aria-describedby",message.id);
 const cancelButton=make("button",null,"Cancel"),confirmButton=make("button","hr-destructive-action","Confirm"),discardButton=make("button","hr-destructive-action","Discard");
 cancelButton.type=confirmButton.type=discardButton.type="button";discardButton.hidden=true;
 actions.append(cancelButton,confirmButton,discardButton);popup.append(message,actions);host.append(popup);
 const native=typeof popup.showPopover==="function";
 if(native)popup.setAttribute("popover","manual");else popup.hidden=true;
 let request=null;
 const reposition=()=>{
   if(!request)return;
   const anchor=request.anchor;
   if(!anchor.isConnected||anchor.disabled||!host.contains(anchor)){cancel(false);return;}
   const r=anchor.getBoundingClientRect(),gap=5,edge=8,w=popup.offsetWidth,h=popup.offsetHeight;
   const width=win.innerWidth,height=win.innerHeight;
   popup.style.left=Math.max(edge,Math.min(r.right-w,width-w-edge))+"px";
   popup.style.top=Math.max(edge,Math.min(r.bottom+gap+h<=height-edge?r.bottom+gap:r.top-h-gap,height-h-edge))+"px";
 };
 const outside=event=>{
   if(request&&!popup.contains(event.target)&&!request.anchor.contains(event.target))cancel(false);
 };
 const escape=event=>{
   if(request&&event.key==="Escape"){event.preventDefault();event.stopPropagation();cancel(true);}
 };
 function cancel(restoreFocus=false){
   if(!request)return;
   const anchor=request.anchor;request=null;
   doc.removeEventListener("pointerdown",outside,true);doc.removeEventListener("focusin",outside,true);
   doc.removeEventListener("keydown",escape,true);win.removeEventListener("resize",reposition);
   doc.removeEventListener("scroll",reposition,true);
   anchor.setAttribute("aria-expanded","false");
   if(native){if(popup.matches(":popover-open"))popup.hidePopover();}else popup.hidden=true;
   if(restoreFocus&&anchor.isConnected&&!anchor.disabled)anchor.focus({preventScroll:true});
 }
 function open(anchor,{text,confirm,stillValid=()=>true,confirmLabel="Confirm",discard=null,destructiveConfirm=true}){
   if(anchor.disabled||!stillValid())return;
   if(request?.anchor===anchor){cancel(true);return;}
   cancel(false);
   request={anchor,confirm,discard,stillValid};
   confirmButton.textContent=confirmLabel;confirmButton.className=destructiveConfirm?"hr-destructive-action":"";discardButton.hidden=typeof discard!=="function";
   anchor.setAttribute("aria-haspopup","dialog");anchor.setAttribute("aria-expanded","true");
   message.textContent=text;
   if(native)popup.showPopover();else popup.hidden=false;
   reposition();
   // Default to the safe action: a repeated Enter never removes anything.
   cancelButton.focus({preventScroll:true});
   doc.addEventListener("pointerdown",outside,true);doc.addEventListener("focusin",outside,true);
   doc.addEventListener("keydown",escape,true);win.addEventListener("resize",reposition);doc.addEventListener("scroll",reposition,true);
 }
 cancelButton.addEventListener("click",()=>cancel(true));
 function runAction(kind){
   if(!request||typeof request[kind]!=="function")return;
   const action=request[kind],{stillValid}=request;
   cancel(true);
   if(!stillValid())return;
   try{Promise.resolve(action()).catch(error=>report(error?.message||String(error)));}catch(error){report(error?.message||String(error));}
 }
 confirmButton.addEventListener("click",()=>runAction("confirm"));
 discardButton.addEventListener("click",()=>runAction("discard"));
 host.addEventListener("close",()=>cancel(false));
 return {open,cancel,get isOpen(){return request!==null;}};
}
