const {createLibraryFavouriteButton,favouriteFocusedKey,restoreFavouriteFocus}=await import(new URL("./library-favourites.js"+new URL(import.meta.url).search,import.meta.url));
const {thumbnailColumnCount,tileNavigationIndex}=await import(new URL("./library-thumbnails.js"+new URL(import.meta.url).search,import.meta.url));
const {badgeMatches}=await import(new URL("./library-toolbar.js"+new URL(import.meta.url).search,import.meta.url));
const {driverFamilyKey}=await import(new URL("./driver-library-metadata.js"+new URL(import.meta.url).search,import.meta.url));
const {driverPickerDisplayName,hasSemiInductanceParameters}=await import(new URL("./hornresp-driver-file.js"+new URL(import.meta.url).search,import.meta.url));
let serial=0;
// Empty-state text is not an option; it belongs to the scrollable list itself
// and is announced separately from the selectable items.
export function appendLibraryEmptyState(list,message){
  if(!message){list.removeAttribute("aria-describedby");return;}
  const status=document.createElement("div");
  status.id="hr-library-empty-"+(++serial);
  status.className="hr-library-empty-state";
  status.setAttribute("role","status");
  status.textContent=message;
  list.append(status);
  list.setAttribute("aria-describedby",status.id);
}
export function driverPickerRow(entry){
  return {name:driverPickerDisplayName(entry),sle:hasSemiInductanceParameters(entry?.driver?.hornrespDriver?.extra)};
}
/** Same badge meanings as the list rows; source and SLE are separate families. */
export function driverPickerMatchesBadges(entry,{source="all",sle="all",sets="all",familySets=new Set()}={}){
  return badgeMatches(source,entry?.builtIn===true?"bundled":entry?.builtIn===false?"local":"unknown")&&
    badgeMatches(sle,driverPickerRow(entry).sle?"sle":"none")&&
    badgeMatches(sets,familySets.has(driverFamilyKey(entry))?"sets":"none");
}

export function createDriverPickerList(container,label,{hideCaption=false,showSource=false,describeRow=driverPickerRow,thumbnail=null,allowNone=false,favouriteControl=null}={}){
  const id="hr-driver-picker-"+(++serial);
  const wrap=document.createElement("div");wrap.className="hr-driver-picker-wrap";
  const caption=document.createElement("div");caption.id=id+"-label";caption.textContent=label;caption.hidden=hideCaption;
  const list=document.createElement("div");list.className="hr-driver-picker-list";list.tabIndex=0;
  list.setAttribute("role","listbox");list.setAttribute("aria-labelledby",caption.id);if(hideCaption)list.setAttribute("aria-label",label);
  wrap.append(caption,list);container.append(wrap);
  let rows=[],options=[],selected=-1,typeBuffer="",typeTime=0;
  function scrollToOption(option){
    const top=option.offsetTop, bottom=top+option.offsetHeight;
    if(top<list.scrollTop)list.scrollTop=top;
    else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
  }
  function select(index,{notify=true,scroll=true}={}){
    const next=rows.length?allowNone&&index<0?-1:Math.max(0,Math.min(rows.length-1,index)):-1;
    const changed=selected!==next;
    if(selected>=0&&options[selected])options[selected].setAttribute("aria-selected","false");
    selected=next;
    const option=options[selected];
    if(option){option.setAttribute("aria-selected","true");list.setAttribute("aria-activedescendant",option.id);if(scroll)scrollToOption(option);}
    else list.removeAttribute("aria-activedescendant");
    if(changed&&notify)list.dispatchEvent(new Event("change"));
  }
  function setRows(entries,index=-1,emptyMessage="",tiles=false){
    const focused=favouriteFocusedKey(list);
    if(thumbnail)list.classList.toggle("hr-library-tiles",!!tiles);
    rows=entries.map(describeRow);
    options=rows.map((row,i)=>{
      const option=document.createElement("div");option.className="hr-driver-picker-option";option.id=id+"-option-"+i;
      option.setAttribute("role","option");option.setAttribute("aria-selected","false");option.dataset.index=String(i);
      const name=document.createElement("span");name.className="hr-driver-picker-name";name.textContent=row.name;name.title=row.title||row.name;
      let primary=option;
      if(row.secondary){
        const labels=document.createElement("span");labels.className="hr-driver-picker-labels";
        primary=document.createElement("span");primary.className="hr-driver-picker-primary";
        const secondary=document.createElement("span");secondary.className="hr-driver-picker-secondary";secondary.textContent=row.secondary;secondary.title=row.secondary;
        labels.append(primary,secondary);option.append(labels);
      }
      primary.append(name);
      if(row.sle){
        const badge=document.createElement("span");badge.className="hr-badge hr-driver-picker-sle";badge.textContent="SLE";badge.title="Complete semi-inductance parameters";badge.setAttribute("aria-label","SLE – semi-inductance available");option.append(badge);
      }
      if(row.badge){
        const badge=document.createElement("span");badge.className="hr-badge hr-library-row-badge"+(row.topologyFamily?" hr-topology-code":"");if(row.topologyFamily)badge.dataset.family=row.topologyFamily;badge.textContent=row.badge;badge.title=row.badgeTitle||row.badge;
        if(row.secondary)primary.prepend(badge);else option.append(badge);
      }
      if(row.roomBadge){
        const badge=document.createElement("span");badge.className="hr-badge hr-record-room-badge";
        badge.textContent=row.roomBadge.enabled?row.roomBadge.text:row.roomBadge.text+" off";
        badge.title=row.roomBadge.title;badge.dataset.enabled=String(row.roomBadge.enabled);badge.setAttribute("aria-label",row.roomBadge.title);
        primary.append(badge);
      }
      if(showSource){
        const source=document.createElement("span");source.className="hr-badge hr-driver-picker-source";
        source.textContent=row.sourceLabel||(entries[i].builtIn===true?"Bundled":"Local");
        source.title=row.sourceLabel?"Bundled and local measurements":entries[i].builtIn===true?"Bundled driver":"My saved drivers";option.append(source);
      }
      if(tiles&&thumbnail)option.prepend(thumbnail(option.ownerDocument,entries[i]));
      const favourite=favouriteControl?.(entries[i]);if(favourite)option.append(createLibraryFavouriteButton(option.ownerDocument,favourite));
      return option;
    });
    selected=-1;list.replaceChildren(...options);
    appendLibraryEmptyState(list,options.length?null:emptyMessage);
    select(index>=0?index:allowNone?-1:0,{notify:false});
    restoreFavouriteFocus(list,focused);
  }
  list.addEventListener("click",event=>{
    const option=event.target.closest?.(".hr-driver-picker-option");
    if(!option||!list.contains(option))return;
    select(Number(option.dataset.index));list.focus({preventScroll:true});
  });
  list.addEventListener("keydown",e=>{
    if(!rows.length)return;
    let next=null;
    const page=Math.max(1,Math.floor(list.clientHeight/(options[0]?.offsetHeight||24)));
    const columns=thumbnail&&list.classList.contains("hr-library-tiles")?thumbnailColumnCount(list):1;
    next=tileNavigationIndex(e.key,selected,rows.length,columns);
    if(e.key==="PageDown")next=selected+page*columns;
    else if(e.key==="PageUp")next=selected-page*columns;
    else if(e.key.length===1&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      const now=Date.now();typeBuffer=now-typeTime<750?typeBuffer+e.key.toLocaleLowerCase():e.key.toLocaleLowerCase();typeTime=now;
      for(let step=1;step<=rows.length;step++){const i=(selected+step)%rows.length;if(rows[i].name.toLocaleLowerCase().startsWith(typeBuffer)){next=i;break;}}
    }
    if(next!=null){e.preventDefault();select(next);}
  });
  return {element:list,setRows,clearSelection(){if(allowNone)select(-1);},get selectedIndex(){return selected;}};
}
