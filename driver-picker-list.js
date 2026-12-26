const {driverPickerDisplayName,hasSemiInductanceParameters}=await import(new URL("./hornresp-driver-file.js"+new URL(import.meta.url).search,import.meta.url));
let serial=0;
export function driverPickerRow(entry){
  return {name:driverPickerDisplayName(entry),sle:hasSemiInductanceParameters(entry?.driver?.hornrespDriver?.extra)};
}
export function createDriverPickerList(container,label){
  const id="hr-driver-picker-"+(++serial);
  const wrap=document.createElement("div");wrap.className="hr-driver-picker-wrap";
  const caption=document.createElement("div");caption.id=id+"-label";caption.textContent=label;
  const list=document.createElement("div");list.className="hr-driver-picker-list";list.tabIndex=0;
  list.setAttribute("role","listbox");list.setAttribute("aria-labelledby",caption.id);
  wrap.append(caption,list);container.append(wrap);
  let rows=[],options=[],selected=-1,typeBuffer="",typeTime=0;
  function scrollToOption(option){
    const top=option.offsetTop, bottom=top+option.offsetHeight;
    if(top<list.scrollTop)list.scrollTop=top;
    else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
  }
  function select(index,{notify=true,scroll=true}={}){
    const next=rows.length?Math.max(0,Math.min(rows.length-1,index)):-1;
    const changed=selected!==next;
    if(selected>=0&&options[selected])options[selected].setAttribute("aria-selected","false");
    selected=next;
    const option=options[selected];
    if(option){option.setAttribute("aria-selected","true");list.setAttribute("aria-activedescendant",option.id);if(scroll)scrollToOption(option);}
    else list.removeAttribute("aria-activedescendant");
    if(changed&&notify)list.dispatchEvent(new Event("change"));
  }
  function setRows(entries,index=-1){
    rows=entries.map(driverPickerRow);
    options=rows.map((row,i)=>{
      const option=document.createElement("div");option.className="hr-driver-picker-option";option.id=id+"-option-"+i;
      option.setAttribute("role","option");option.setAttribute("aria-selected","false");option.dataset.index=String(i);
      const name=document.createElement("span");name.className="hr-driver-picker-name";name.textContent=row.name;name.title=row.name;
      option.append(name);
      if(row.sle){
        const badge=document.createElement("span");badge.className="hr-driver-picker-sle";badge.textContent="SLE";badge.title="Complete semi-inductance parameters";badge.setAttribute("aria-label","SLE – semi-inductance available");option.append(badge);
      }
      return option;
    });
    selected=-1;list.replaceChildren(...options);
    select(index>=0?index:0,{notify:false});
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
    if(e.key==="ArrowDown")next=selected+1;
    else if(e.key==="ArrowUp")next=selected-1;
    else if(e.key==="Home")next=0;
    else if(e.key==="End")next=rows.length-1;
    else if(e.key==="PageDown")next=selected+page;
    else if(e.key==="PageUp")next=selected-page;
    else if(e.key.length===1&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      const now=Date.now();typeBuffer=now-typeTime<750?typeBuffer+e.key.toLocaleLowerCase():e.key.toLocaleLowerCase();typeTime=now;
      for(let step=1;step<=rows.length;step++){const i=(selected+step)%rows.length;if(rows[i].name.toLocaleLowerCase().startsWith(typeBuffer)){next=i;break;}}
    }
    if(next!=null){e.preventDefault();select(next);}
  });
  return {element:list,setRows,get selectedIndex(){return selected;}};
}
