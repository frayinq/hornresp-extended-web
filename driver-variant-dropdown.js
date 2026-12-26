const {driverLibraryMetadata,measuredWiringLabel,driverDataSetKey}=await import(new URL("./driver-library-metadata.js"+new URL(import.meta.url).search,import.meta.url));
const {hasSemiInductanceParameters}=await import(new URL("./hornresp-driver-file.js"+new URL(import.meta.url).search,import.meta.url));
let uid=0;
/** Configuration labels are intentionally independent of the driver's name.
 * Stable set numbers distinguish duplicate configuration/SLE combinations. */
export function driverVariantChoices(entries,keyOf=driverDataSetKey){
  const rows=entries.map(entry=>{
    const meta=driverLibraryMetadata(entry);
    const label=[meta?.coil||"Coil unknown",measuredWiringLabel(meta?.wiring)||"Wiring unknown"].join(" · ");
    return {key:keyOf(entry),label,sle:hasSemiInductanceParameters(entry?.driver?.hornrespDriver?.extra)};
  });
  const groups=new Map();
  for(const row of rows){
    const key=JSON.stringify([row.label.toLocaleLowerCase(),row.sle]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  for(const matching of groups.values())if(matching.length>1){
    // Reversing a list sort must not renumber the same physical measurement.
    matching.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
    for(const [i,row] of matching.entries())row.set=i+1;
  }
  return rows;
}
export const pluralCount=(value,noun)=>value+" "+noun+(value===1?"":"s");

/** Compact select-only combobox: focus stays on the trigger while active
 * descendants move, then Escape/Tab or click-away close without trapping it. */
export function createDriverVariantDropdown(host,{onChange=()=>{},label="Driver measurement variant"}={}){
  const doc=host.ownerDocument,win=doc.defaultView??globalThis,id="hr-driver-variant-"+(++uid);
  const make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;};
  const wrapper=make("div","hr-driver-variant-dropdown");
  const trigger=make("button","hr-driver-variant-trigger");trigger.type="button";
  trigger.setAttribute("role","combobox");trigger.setAttribute("aria-label",label);
  trigger.setAttribute("aria-haspopup","listbox");trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-controls",id);
  const popup=make("div","hr-driver-variant-popup");popup.id=id;popup.hidden=true;
  popup.setAttribute("role","listbox");popup.setAttribute("aria-label",label);
  // The dialog's descendants remain interactive while the modal is open.
  // A manual popover escapes clipping and retains exact in-dialog focus.
  const topLayer=typeof popup.showPopover==="function";
  if(topLayer)popup.setAttribute("popover","manual");
  wrapper.append(trigger,popup);host.append(wrapper);
  let rows=[],selectedKey=null,active=-1,open=false,options=[];
  function paintContent(node,row,{arrow=false}={}){
    node.replaceChildren();
    if(row){
      node.append(make("span","hr-driver-variant-text",row.label));
      if(row.set)node.append(make("span","hr-driver-variant-number","Set "+row.set));
      if(row.sle){
        const badge=make("span","hr-badge hr-driver-picker-sle","SLE");
        badge.setAttribute("aria-label","SLE – semi-inductance available");node.append(badge);
      }
    }else node.append(make("span","hr-driver-variant-text","Select measurement"));
    if(arrow){node.setAttribute("aria-label",label+(row?": "+row.label+(row.set?" · Set "+row.set:"")+(row.sle?" · SLE":""):""));const caret=make("span","hr-driver-variant-caret");caret.setAttribute("aria-hidden","true");node.append(caret);}
  }
  function place(){
    if(!open||!topLayer)return;
    const rect=trigger.getBoundingClientRect(),width=win.innerWidth,height=win.innerHeight;
    if(rect.bottom<=0||rect.top>=height){close(false);return;}
    const below=height-rect.bottom-6,above=rect.top-6,showAbove=below<Math.min(160,above);
    const max=Math.max(32,Math.min(240,showAbove?above:below)),w=Math.min(rect.width,width-12);
    popup.style.width=w+"px";popup.style.maxHeight=max+"px";
    popup.style.left=Math.max(6,Math.min(rect.left,width-w-6))+"px";
    popup.style.top=showAbove?Math.max(6,rect.top-Math.min(popup.scrollHeight,max))+"px":rect.bottom+"px";
    popup.dataset.side=showAbove?"above":"below";
  }
  function activeAt(index){
    if(!rows.length)return;
    active=Math.max(0,Math.min(index,rows.length-1));
    for(const [i,node] of options.entries())node.dataset.active=String(i===active);
    const node=options[active];trigger.setAttribute("aria-activedescendant",node.id);
    if(node.offsetTop<popup.scrollTop)popup.scrollTop=node.offsetTop;
    else if(node.offsetTop+node.offsetHeight>popup.scrollTop+popup.clientHeight)
      popup.scrollTop=node.offsetTop+node.offsetHeight-popup.clientHeight;
  }
  const outside=e=>{if(!wrapper.contains(e.target))close(false);};
  const focusAway=e=>{if(!wrapper.contains(e.target))close(false);};
  const blur=()=>close(false);
  const scroll=e=>{if(e.target!==popup)place();};
  function close(refocus=false){
    if(!open)return;
    open=false;trigger.setAttribute("aria-expanded","false");trigger.removeAttribute("aria-activedescendant");
    if(topLayer&&popup.matches(":popover-open"))popup.hidePopover();
    popup.hidden=true;
    doc.removeEventListener("pointerdown",outside,true);doc.removeEventListener("focusin",focusAway,true);
    doc.removeEventListener("scroll",scroll,true);win.removeEventListener("resize",place);win.removeEventListener("blur",blur);
    if(refocus&&trigger.isConnected!==false)trigger.focus({preventScroll:true});
  }
  function show(){
    if(open||rows.length<2||trigger.disabled)return;
    open=true;popup.hidden=false;trigger.setAttribute("aria-expanded","true");
    if(topLayer)popup.showPopover();
    doc.addEventListener("pointerdown",outside,true);doc.addEventListener("focusin",focusAway,true);
    doc.addEventListener("scroll",scroll,true);win.addEventListener("resize",place);win.addEventListener("blur",blur);
    trigger.focus({preventScroll:true});place();activeAt(Math.max(0,rows.findIndex(row=>row.key===selectedKey)));
  }
  function choose(index){
    const row=rows[index];if(!row)return;
    const changed=row.key!==selectedKey;selectedKey=row.key;
    close(true);paintContent(trigger,row,{arrow:true});
    for(const [i,node] of options.entries())node.setAttribute("aria-selected",String(i===index));
    if(changed)onChange(row.key);
  }
  trigger.addEventListener("click",()=>open?close(false):show());
  trigger.addEventListener("keydown",e=>{
    if(e.key==="Tab"){close(false);return;}
    if(e.key==="Escape"&&open){e.preventDefault();e.stopPropagation();close(true);return;}
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      e.preventDefault();if(!open)show();else activeAt(active+(e.key==="ArrowDown"?1:-1));return;
    }
    if(open&&(e.key==="Home"||e.key==="End")){e.preventDefault();activeAt(e.key==="Home"?0:rows.length-1);return;}
    if(e.key==="Enter"||e.key===" "){e.preventDefault();if(open)choose(active);else show();}
  });
  function setRows(next,key){
    close(false);rows=next;selectedKey=rows.some(row=>row.key===key)?key:rows[0]?.key??null;
    trigger.disabled=rows.length<2;
    paintContent(trigger,rows.find(row=>row.key===selectedKey),{arrow:true});
    options=rows.map((row,i)=>{
      const option=make("div","hr-driver-variant-option");option.id=id+"-option-"+i;
      option.setAttribute("role","option");option.setAttribute("aria-selected",String(row.key===selectedKey));
      paintContent(option,row);
      option.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse")e.preventDefault();});
      option.addEventListener("click",()=>choose(i));
      option.addEventListener("pointermove",()=>activeAt(i));
      return option;
    });
    popup.replaceChildren(...options);
  }
  return {trigger,element:wrapper,setRows,close,destroy:()=>{close(false);wrapper.remove();}};
}
