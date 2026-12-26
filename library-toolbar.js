// One include (existing family semantics), any number of exclusions.
// Exclusion always wins. Plain strings keep older stored/API filters working.
export function normalizeBadgeSelection(value,keys=null){
 const valid=key=>typeof key==="string"&&key!=="all"&&(!keys||keys.includes(key));
 const raw=typeof value==="string"?{include:value}:value||{};
 const exclude=[...new Set((Array.isArray(raw.exclude)?raw.exclude:[]).filter(valid))];
 return {include:valid(raw.include)&&!exclude.includes(raw.include)?raw.include:"all",exclude};
}
export function badgeMatches(selection,key){
 const {include,exclude}=normalizeBadgeSelection(selection);
 return !exclude.includes(key)&&(include==="all"||include===key);
}
export function toggleBadgeSelection(selection,key,exclude=false){
 const next=normalizeBadgeSelection(selection);
 if(exclude){
   if(next.exclude.includes(key))next.exclude=next.exclude.filter(item=>item!==key);
   else{next.exclude.push(key);if(next.include===key)next.include="all";}
 }else{
   next.exclude=next.exclude.filter(item=>item!==key);
   next.include=next.include===key?"all":key;
 }
 return next;
}
// One compact filter/sort interaction pattern for library pickers.
// Consumers own the records, predicates, sort comparators, and saved state.
export function createLibraryToolbar(container,{search,modes,filters=[],badgeFilters=[],mode,reverse={},directions={},onChange=()=>{}}){
 const doc=container.ownerDocument,el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const toolbar=el('div','hr-library-toolbar'),rows=el('div','hr-library-toolbar-controls');
 if(search){const parent=search.parentElement;const wrap=parent?.tagName==='LABEL'?parent:el('div','hr-library-search');if(wrap!==parent)wrap.append(search);wrap.classList.add('hr-library-search');toolbar.append(wrap);}
 const controls=new Map(),badgeControls=new Map(),badgeStrip=el('div','hr-library-badge-strip');
 const activeBadges=new Map();
 function updateBadgeStrip(){
   badgeStrip.hidden=![...badgeControls.values()].some(group=>group.options.length);
 }
 function paintBadgeGroup(group){
   group.element.hidden=!group.options.length;
   group.element.replaceChildren(...group.options.map(option=>{
     const button=el('button','hr-library-badge-filter');
     button.type='button';button.dataset.badge=option.key;
     function paint(){
       const value=activeBadges.get(group.id),state=value.exclude.includes(option.key)?"exclude":value.include===option.key?"include":"neutral";
       button.dataset.badgeState=state;
       button.setAttribute("aria-pressed",state==="include"?"true":state==="exclude"?"mixed":"false");
       const status=state==="include"?"Required":state==="exclude"?"Excluded":"Not filtered";
       button.setAttribute("aria-label",group.label+": "+(option.title||option.text)+". "+status+". Click to require or clear; Shift-click or right-click to exclude or clear.");
       button.title=(option.title||option.text)+" · "+status+" · Click to require; Shift/right-click to exclude";
     }
     const badge=el('span',option.className||'hr-badge',option.text);
     for(const [key,value] of Object.entries(option.dataset||{}))badge.dataset[key]=value;
     button.append(badge);
     const toggle=exclude=>{
       activeBadges.set(group.id,toggleBadgeSelection(activeBadges.get(group.id),option.key,exclude));
       for(const b of group.element.children)b.paintBadge();
       changed();
     };
     button.paintBadge=paint;paint();
     button.addEventListener('click',event=>toggle(event.shiftKey===true));
     button.addEventListener('contextmenu',event=>{event.preventDefault();toggle(true);});
     button.addEventListener('keydown',event=>{
       if(event.shiftKey&&["Enter"," "].includes(event.key)){
         event.preventDefault();
         if(!event.repeat)toggle(true);
       }
     });
     return button;
   }));
 }
 function setBadgeOptions(id,options){
   const group=badgeControls.get(id);if(!group)return;
   const next=options.filter((option,index)=>option.key!=='all'&&options.findIndex(item=>item.key===option.key)===index);
   if(JSON.stringify(group.options)===JSON.stringify(next))return;
   group.options=next;
   activeBadges.set(id,normalizeBadgeSelection(activeBadges.get(id),next.map(option=>option.key)));
   paintBadgeGroup(group);updateBadgeStrip();
 }
 for(const filter of badgeFilters){
   const group={id:filter.id,label:filter.label,element:el('div','hr-library-badge-family'),options:[]};
   group.element.setAttribute('role','group');group.element.setAttribute('aria-label',filter.label);
   group.element.hidden=true;
   badgeControls.set(filter.id,group);activeBadges.set(filter.id,normalizeBadgeSelection(filter.value));badgeStrip.append(group.element);
   setBadgeOptions(filter.id,filter.options||[]);
 }
 if(badgeFilters.length){
   const hint=el('span','hr-library-badge-hint','Click to include · Right-click to exclude');
   hint.title='Shift-click or Shift+Enter/Space also excludes. Activate again to clear.';
   badgeStrip.append(hint);updateBadgeStrip();toolbar.append(badgeStrip);
 }
 const makeSelect=(label,options,value,ariaLabel=label)=>{
   const wrap=el('label','hr-library-control'),title=el('span','hr-library-control-label',label),select=el('select');
   select.setAttribute('aria-label',ariaLabel);
   for(const [key,text] of options){const o=el('option',null,text);o.value=key;select.append(o);}
   select.value=value;wrap.append(title,select);return {wrap,select};
 };
 for(const f of filters){const {wrap,select}=makeSelect(f.label,f.options,f.value,f.ariaLabel);controls.set(f.id,select);rows.append(wrap);}
 const {wrap:sortWrap,select:sortControl}=makeSelect('Sort by',modes,mode),sortPair=el('div','hr-library-sort-pair'),direction=el('button','hr-library-sort-direction');direction.type='button';
 sortControl.className='hr-library-sort-mode';sortPair.append(sortControl,direction);sortWrap.append(sortPair);rows.append(sortWrap);toolbar.append(rows);container.append(toolbar);
 const filterValue=id=>controls.get(id)?.value??activeBadges.get(id)?.include??'all';
 const badgeSelection=id=>normalizeBadgeSelection(activeBadges.get(id));
 const state=()=>({mode:sortControl.value,reverse:{...reverse},filters:Object.fromEntries([...controls].map(([id,c])=>[id,c.value]).concat([...activeBadges].map(([id,b])=>[id,b.include]))),badgeSelections:Object.fromEntries([...activeBadges].map(([id,b])=>[id,normalizeBadgeSelection(b)]))});
 function update(){
   const m=sortControl.value,rev=!!reverse[m],[forward,backward]=directions[m]??['Ascending','Descending'];
   const current=rev?backward:forward,other=rev?forward:backward,ascending=m==='recent'?rev:!rev;
   direction.textContent=ascending?'↑':'↓';direction.title=current+' · Switch to '+other.toLowerCase();direction.setAttribute('aria-label',direction.title);
 }
 function setBadgeSelections(selections={}){
   for(const [id,group] of badgeControls){
     activeBadges.set(id,normalizeBadgeSelection(selections[id],group.options.map(o=>o.key)));
     paintBadgeGroup(group);
   }
 }
 function setSortModes(nextModes,nextMode,nextReverse={}){
   const prior=sortControl.value;
   sortControl.replaceChildren(...nextModes.map(([key,text])=>{const option=el('option',null,text);option.value=key;return option;}));
   sortControl.value=nextModes.some(([key])=>key===nextMode)?nextMode:nextModes.some(([key])=>key===prior)?prior:nextModes[0]?.[0]||"";
   for(const key of Object.keys(reverse))delete reverse[key];
   Object.assign(reverse,nextReverse);update();
 }
 function changed(){update();onChange(state());}
 sortControl.addEventListener('change',changed);direction.addEventListener('click',()=>{reverse[sortControl.value]=!reverse[sortControl.value];changed();});
 for(const control of controls.values())control.addEventListener('change',changed);
 update();
 return {element:toolbar,control:sortControl,direction,filters:controls,state,filterValue,badgeSelection,setBadgeOptions,setSortModes,setBadgeSelections};
}
