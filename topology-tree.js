/** Accessible hierarchical enclosure selector. Presentation-only: each leaf's
 * value is the existing V55 visible alias; no native record IDs are rewritten. */
let instance=0;
export const SEGMENTED_LAYOUT_LABEL="Segmented layouts";
const familyName={H:SEGMENTED_LAYOUT_LABEL,D:"Direct radiators",other:"Other layouts"};
const keyOf=(...parts)=>parts.join("/");
const normalize=value=>String(value??"").toLocaleLowerCase().trim();
const words=value=>normalize(value).split(/\s+/).filter(Boolean);
function matching(option,query){
 const haystack=normalize([option.code,option.name,option.label,option.group,option.value,...(option.variants||[]),...(option.searchTerms||[])].join(" "));
 return words(query).every(word=>haystack.includes(word));
}
export const TOPOLOGY_GROUPING_KEY="hornresp.web.topology-grouping.v1";
export const TOPOLOGY_GROUPINGS=["layout","order","family"];
export function readTopologyGrouping(storage){try{const result=preferenceStorage(storage)?.getItem(TOPOLOGY_GROUPING_KEY);return TOPOLOGY_GROUPINGS.includes(result)?result:"layout";}catch{return "layout";}}
export function setTopologyGrouping(mode,storage){const value=TOPOLOGY_GROUPINGS.includes(mode)?mode:"layout";try{preferenceStorage(storage)?.setItem(TOPOLOGY_GROUPING_KEY,value);}catch{}return value;}
export function topologyGroup(option,mode="layout"){
 if(mode==="family")return null;
 if(mode!=="order"||option.marker!=="D")return option.group||"Layouts";
 const order={SB:2,BR:4,PR:4,BP4:4,BP6S:6,BP6P:6,BP8S:8,BP8P:8}[option.code];
 // Do not assign a fictitious order to complex or open topologies.
 return order?(order===2?"2nd":order===3?"3rd":order+"th")+"-order":(option.group||"Other layouts");
}
export function buildTopologyTree(options,current,grouping="layout"){
 const byFamily=new Map();
 for(const option of options||[]){
  const family=option.marker==="H"||option.marker==="D"?option.marker:"other";
  if(!byFamily.has(family))byFamily.set(family,{key:keyOf("family",family),kind:"family",family,label:familyName[family],children:[],...(grouping==="family"?{fixed:true}:{})});
  const f=byFamily.get(family);
  if(grouping==="family"){
   // Existing records have two fixed headings, with the choices directly
   // underneath. No synthetic "All layouts" branch or collapse preference.
   f.children.push({kind:"leaf",key:keyOf("leaf",option.value),parent:f.key,family,label:[option.code,option.name].filter(Boolean).join(" ")||option.label,option,value:option.value});
   continue;
  }
  const groupName=topologyGroup(option,grouping),groupKey=keyOf("group",family,groupName);
  let group=f.children.find(g=>g.key===groupKey);
  if(!group){group={kind:"group",key:groupKey,parent:f.key,family,label:groupName,children:[]};f.children.push(group);}
  group.children.push({kind:"leaf",key:keyOf("leaf",option.value),parent:group.key,family,label:[option.code,option.name].filter(Boolean).join(" ")||option.label,option,value:option.value});
 }
 if(grouping==="family")return [...byFamily.values()].sort((a,b)=>["D","H","other"].indexOf(a.family)-["D","H","other"].indexOf(b.family));
 if(grouping==="order"){const direct=byFamily.get("D");if(direct)direct.children.sort((a,b)=>(parseInt(a.label)||99)-(parseInt(b.label)||99));}
 const selected=(options||[]).find(o=>o.value===current||o.variants?.includes(current));
 const first=selected?.marker==="H"||selected?.marker==="D"?selected.marker:selected?"other":null;
 return [...byFamily.values()].sort((a,b)=>(a.family===first?-1:b.family===first?1:0)||["H","D","other"].indexOf(a.family)-["H","D","other"].indexOf(b.family));
}
export const TOPOLOGY_EXPANSION_KEY="hornresp.web.topology-expansion.v1";
const defaultGroups=new Set([
 keyOf("group","H","Horn layouts"),
 keyOf("group","D","Sealed, ported and passive radiator boxes"),
 keyOf("group","D","4th-order bandpass"),
 keyOf("group","D","6th-order bandpass"),keyOf("group","D","2nd-order"),keyOf("group","D","4th-order"),keyOf("group","D","6th-order")
]);
function cleanExpansionPreferences(value){
 if(!value||typeof value!=="object"||Array.isArray(value))return {};
 return Object.fromEntries(Object.entries(value).filter(([k,v])=>typeof v==="boolean"&&/^(?:family|group)\/(?:H|D|other)(?:\/[^\r\n]+)?$/.test(k)));
}
let memoryExpansionPreferences={};
function preferenceStorage(storage){if(storage!==undefined)return storage;try{return globalThis.localStorage;}catch{return null;}}
export function readTopologyExpansionPreferences(storage){
 const target=preferenceStorage(storage);if(!target)return {...memoryExpansionPreferences};
 try{return cleanExpansionPreferences(JSON.parse(target.getItem(TOPOLOGY_EXPANSION_KEY)||"{}"));}catch{return {...memoryExpansionPreferences};}
}
export function rememberTopologyExpansion(key,expanded,storage){
 if(typeof expanded!=="boolean")return;
 const update=cleanExpansionPreferences({[key]:expanded});if(!Object.keys(update).length)return;
 const target=preferenceStorage(storage),next={...readTopologyExpansionPreferences(storage),...update};
 memoryExpansionPreferences=next;
 try{target?.setItem(TOPOLOGY_EXPANSION_KEY,JSON.stringify(next));}catch{/* retain the in-memory fallback */}
 return next;
}
export function initialTopologyExpansion(tree,current,preferences={}){
 const prefs=cleanExpansionPreferences(preferences),open=new Set();
 const expanded=(key,fallback)=>Object.hasOwn(prefs,key)?prefs[key]:fallback;
 let foundSelection=false;
 for(const family of tree){
  if(family.fixed){if(family.children.some(n=>n.value===current||n.option.variants?.includes(current)))foundSelection=true;continue;}
  if(expanded(family.key,false))open.add(family.key);
  for(const group of family.children){
   if(expanded(group.key,defaultGroups.has(group.key)))open.add(group.key);
   if(group.children.some(n=>n.value===current||n.option.variants?.includes(current))){
    // This is a transient visibility override, not a change to the saved preference.
    foundSelection=true;open.add(family.key);open.add(group.key);
   }
  }
 }
 if(!foundSelection&&tree.length&&!tree[0].fixed){open.add(tree[0].key);if(tree[0].children.length)open.add(tree[0].children[0].key);}
 return open;
}
export function filterTopologyTree(tree,query){
 if(!words(query).length)return tree;
 return tree.map(f=>({...f,children:f.fixed?f.children.filter(n=>matching(n.option,query)||words(query).every(w=>normalize(f.label+" "+n.label).includes(w))):f.children.map(g=>({...g,children:g.children.filter(n=>matching(n.option,query)||words(query).every(w=>normalize(f.label+" "+g.label+" "+n.label).includes(w)))})).filter(g=>g.children.length)})).filter(f=>f.children.length);
}
export function visibleTopologyNodes(tree,open,{searching=false}={}){
 const rows=[];for(const f of tree){if(f.fixed){rows.push(...f.children);continue;}rows.push(f);if(!searching&&!open.has(f.key))continue;for(const g of f.children){rows.push(g);if(searching||open.has(g.key))rows.push(...g.children);}}return rows;
}
const element=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
function styleOption(container,option,{selected=false,reserveCheck=false}={}){
 if(option?.code){const badge=element("span","hr-badge hr-topology-code",option.code);badge.dataset.family=option.marker||"other";container.append(badge);}
 const label=element("span","hr-topology-name",option?.name||option?.label||"Choose enclosure");
 container.append(label);
 if(selected||reserveCheck){const marker=element("span","hr-topology-check",selected?"✓":"");marker.setAttribute("aria-hidden","true");container.append(marker);}
}
export function createTopologyDropdown({options,current,choose,assign=()=>{},storage,grouping="family"}={}){
 let tree=buildTopologyTree(options,current,grouping);
 const selected=options.find(o=>o.value===current||o.variants?.includes(current));
 const trigger=element("button","editor-select hr-topology-trigger");trigger.type="button";assign(trigger);
 const id="hr-topology-menu-"+(++instance);
 trigger.setAttribute("aria-haspopup","tree");trigger.setAttribute("aria-expanded","false");
 trigger.setAttribute("aria-label","Enclosure type: "+(selected?.code?selected.code+" ":"")+(selected?.name||selected?.label||"Choose enclosure"));
 styleOption(trigger,selected);
 const chevron=element("span","hr-topology-chevron","▾");chevron.setAttribute("aria-hidden","true");trigger.append(chevron);
 let popup=null,search=null,root=null,observer=null,open=new Set(),filtered=tree,query="",activeKey=null,dom=new Map();
 function position(){
  if(!popup||!trigger.isConnected)return;
  const rect=trigger.getBoundingClientRect(),vw=window.innerWidth,vh=window.innerHeight;
  if(rect.bottom<0||rect.top>vh)return close(false);
  const width=Math.min(Math.max(rect.width,340),vw-16);
  const below=vh-rect.bottom-12,above=rect.top-12,upper=below<280&&above>below;
  popup.style.width=width+"px";popup.style.left=Math.max(8,Math.min(rect.left,vw-width-8))+"px";
  popup.style.maxHeight=Math.max(110,Math.min(480,upper?above:below))+"px";
  popup.dataset.side=upper?"above":"below";trigger.dataset.popupSide=popup.dataset.side;
  if(upper){popup.style.top="auto";popup.style.bottom=(vh-rect.top-1)+"px";}
  else{popup.style.bottom="auto";popup.style.top=(rect.bottom+4)+"px";}
 }
 function close(focus=true){
  if(!popup)return;
  const old=popup;popup=null;observer?.disconnect();observer=null;
  document.removeEventListener("pointerdown",outside,true);document.removeEventListener("scroll",onScroll,true);
  window.removeEventListener("resize",position);window.removeEventListener("blur",blurWindow);
  old.remove();trigger.setAttribute("aria-expanded","false");trigger.removeAttribute("aria-controls");delete trigger.dataset.popupSide;
  if(focus&&trigger.isConnected)trigger.focus({preventScroll:true});
 }
 const outside=e=>{if(popup&&!popup.contains(e.target)&&!trigger.contains(e.target))close(false);};
 const onScroll=e=>{if(popup&&!popup.contains(e.target))position();};
 const blurWindow=()=>close(false);
 function focusNode(k,{scroll=true}={}){
  if(!dom.has(k))return false;
  activeKey=k;for(const [key,n] of dom)n.tabIndex=key===k?0:-1;
  const node=dom.get(k);node.focus({preventScroll:true});
  if(scroll)node.firstElementChild?.scrollIntoView({block:"nearest",inline:"nearest"});
  return true;
 }
 const rows=()=>visibleTopologyNodes(filtered,open,{searching:!!query});
 function firstLeaf(){return rows().find(n=>n.kind==="leaf");}
 function render({focus=null}={}){
  if(!root)return;
  root.replaceChildren();dom.clear();
  function append(parent,node){
   if(node.fixed){
    // The visible family heading labels a semantic group, not a treeitem,
    // so pointer/keyboard navigation cannot focus or collapse it.
    const family=element("li","hr-topology-node hr-topology-node-family hr-topology-flat-family");
    family.setAttribute("role","none");family.dataset.family=node.family;
    family.append(element("div","hr-topology-line",node.label));
    const child=element("ul","hr-topology-children");child.setAttribute("role","group");child.setAttribute("aria-label",node.label);
    family.append(child);parent.append(family);
    for(const leaf of node.children)append(child,leaf);
    return;
   }
   const li=element("li","hr-topology-node hr-topology-node-"+node.kind);li.setAttribute("role","treeitem");li.setAttribute("aria-label",node.label);li.dataset.treeKey=node.key;li.dataset.family=node.family;li.tabIndex=-1;
   dom.set(node.key,li);
   const line=element("div","hr-topology-line");li.append(line);parent.append(li);
   if(node.kind==="leaf"){
    const isCurrent=node.value===selected?.value;li.setAttribute("aria-selected",String(isCurrent));styleOption(line,node.option,{selected:isCurrent,reserveCheck:true});
    if(isCurrent)li.classList.add("is-current");
   }else{
    const expanded=!!query||open.has(node.key);li.setAttribute("aria-expanded",String(expanded));
    const icon=element("span","hr-topology-disclosure",expanded?"▾":"▸");icon.setAttribute("aria-hidden","true");
    line.append(icon,element("span","hr-topology-group-name",node.label));
    if(expanded){const child=element("ul","hr-topology-children");child.setAttribute("role","group");li.append(child);for(const x of node.children)append(child,x);}
   }
  }
  for(const node of filtered)append(root,node);
  if(!filtered.length){const n=element("li","hr-topology-empty","No matching enclosure");n.setAttribute("role","none");root.append(n);}
  const preferred=focus&&dom.has(focus)?focus:dom.has(activeKey)?activeKey:dom.has("leaf/"+selected?.value)?"leaf/"+selected.value:rows()[0]?.key;
  if(preferred){activeKey=preferred;dom.get(preferred).tabIndex=0;if(focus)focusNode(preferred);}
 }
 function setSearch(value){query=normalize(value);filtered=filterTopologyTree(tree,query);render();position();}
 function move(delta){const list=rows(),index=list.findIndex(x=>x.key===activeKey),next=list[Math.min(list.length-1,Math.max(0,index+delta))];if(next)focusNode(next.key);}
 function setExpanded(node,expanded){if(query||node?.kind==="leaf"||node?.fixed)return;expanded?open.add(node.key):open.delete(node.key);rememberTopologyExpansion(node.key,expanded,storage);render({focus:node.key});position();}
 function activate(node){if(!node)return;if(node.kind==="leaf"){const value=node.value;close(true);if(value!==selected?.value)choose(value);return;}
  if(query)return;setExpanded(node,!open.has(node.key));}
 function nodeKey(e){
  const node=rows().find(x=>x.key===activeKey);if(!node)return;
  if(e.key==="ArrowDown"){e.preventDefault();move(1);}
  else if(e.key==="ArrowUp"){e.preventDefault();move(-1);}
  else if(e.key==="Home"||e.key==="End"){e.preventDefault();const list=rows();focusNode((e.key==="Home"?list[0]:list.at(-1))?.key);}
  else if(e.key==="ArrowRight"){e.preventDefault();if(node.kind!=="leaf"){if(!open.has(node.key)&&!query){setExpanded(node,true);}else focusNode(node.children[0]?.key);}}
  else if(e.key==="ArrowLeft"){e.preventDefault();if(node.kind!=="leaf"&&open.has(node.key)&&!query){setExpanded(node,false);}else if(node.parent)focusNode(node.parent);}
  else if(e.key==="Enter"||e.key===" "){e.preventDefault();activate(node);}
  else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();search.focus();search.value+=e.key;setSearch(search.value);}
 }
 function openMenu(seed=""){
  if(popup)return;
  tree=buildTopologyTree(options,current,grouping);
  open=initialTopologyExpansion(tree,current,readTopologyExpansionPreferences(storage));query=normalize(seed);filtered=filterTopologyTree(tree,query);activeKey=null;
  popup=element("div","hr-topology-popup");
  const tools=element("div","hr-topology-search-bar");
  search=element("input","hr-topology-search hr-format-control");search.type="search";search.placeholder="Search enclosures…";search.autocomplete="off";search.setAttribute("aria-label","Search enclosure types");search.value=seed;tools.append(search);popup.append(tools);
  const listPane=element("div","hr-topology-list-pane");
  root=element("ul","hr-topology-tree");root.id=id;root.setAttribute("role","tree");root.setAttribute("aria-label","Enclosure types");listPane.append(root);popup.append(listPane);
  search.addEventListener("input",()=>setSearch(search.value));
  search.addEventListener("keydown",e=>{
   if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const list=rows();const chosen=e.key==="ArrowDown"?(firstLeaf()||list[0]):list.at(-1);if(chosen)focusNode(chosen.key);}
   if(e.key==="Enter"){e.preventDefault();const leaf=firstLeaf();if(leaf)activate(leaf);}
  });
  root.addEventListener("focusin",e=>{const x=e.target.closest?.("[data-tree-key]");if(x&&dom.has(x.dataset.treeKey)){activeKey=x.dataset.treeKey;for(const [key,n] of dom)n.tabIndex=key===activeKey?0:-1;}});
  root.addEventListener("click",e=>{const x=e.target.closest?.("[data-tree-key]");if(!x)return;const n=rows().find(x2=>x2.key===x.dataset.treeKey);if(n){focusNode(n.key);activate(n);}});
  root.addEventListener("keydown",nodeKey);
  popup.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close(true);}else if(e.key==="Tab"){close(true);}});
  // A modal dialog makes body siblings inert. Its popup belongs to the
  // dialog, and the top-layer popover keeps fixed coordinates viewport-based.
  const modal=trigger.closest("dialog[open]");
  if(modal&&typeof popup.showPopover==="function"){
   popup.setAttribute("popover","manual");popup.classList.add("hr-topology-modal-popup");
   modal.append(popup);popup.showPopover();
  }else document.body.append(popup);
  trigger.setAttribute("aria-expanded","true");trigger.setAttribute("aria-controls",id);
  document.addEventListener("pointerdown",outside,true);document.addEventListener("scroll",onScroll,true);
  window.addEventListener("resize",position);window.addEventListener("blur",blurWindow);
  observer=new MutationObserver(()=>{if(!trigger.isConnected||trigger.closest("[hidden]"))close(false);});observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden"]});
  render();position();
  if(seed)search.focus();else if(!focusNode("leaf/"+selected?.value))focusNode(rows()[0]?.key);
 }
 trigger.addEventListener("click",()=>popup?close(true):openMenu());
 trigger.addEventListener("keydown",e=>{
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(!popup)openMenu();}
  else if(e.key==="Escape"&&popup){e.preventDefault();e.stopPropagation();close(true);}
  else if(e.key.length===1&&e.key!==" "&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();openMenu(e.key);}
 });
 return trigger;
}
