const {favouritesFirst,createLibraryFavouriteButton,favouriteFocusedKey,restoreFavouriteFocus}=await import(new URL("./library-favourites.js"+new URL(import.meta.url).search,import.meta.url));
const {formatLibraryOverview}=await import(new URL("./library-format.js"+new URL(import.meta.url).search,import.meta.url));
const {createMenuSurface,bindMenuDismissal,positionMenu}=await import(new URL("./menu-surface.js"+new URL(import.meta.url).search,import.meta.url));
const {primaryCommand}=await import(new URL("./format-components.js"+new URL(import.meta.url).search,import.meta.url));
const {createLibraryEntryActions}=await import(new URL("./library-entry-actions.js"+new URL(import.meta.url).search,import.meta.url));
const {thumbnailLayoutToggle,roomThumbnail,thumbnailColumnCount,tileNavigationIndex}=await import(new URL("./library-thumbnails.js"+new URL(import.meta.url).search,import.meta.url));
const {createConfirmationPopover}=await import(new URL("./confirmation-popover.js"+new URL(import.meta.url).search,import.meta.url));
// Reusable browser-local transfer profiles. Applying one embeds a validated
// snapshot in the enclosure record so edits/deletions in the library cannot
// silently change an existing design.
const {appendLibraryEmptyState}=await import(new URL("./driver-picker-list.js"+new URL(import.meta.url).search,import.meta.url));
const {createLibraryToolbar,normalizeBadgeSelection,badgeMatches}=await import(new URL('./library-toolbar.js'+new URL(import.meta.url).search,import.meta.url));
const {validateRoomProfile}=await import(new URL("./room-response.js"+new URL(import.meta.url).search,import.meta.url));
const {tourX}=await import(new URL("./room-transfer.js"+new URL(import.meta.url).search,import.meta.url));
const {validateRewEditSession}=await import(new URL('./rew-room-gain.js'+new URL(import.meta.url).search,import.meta.url));
const LEGACY_ROOM_LIBRARY_KEY='hornresp.room-transfer-library.v1';
export const ROOM_LIBRARY_KEY='hornresp.room-transfer-library.v2';
export const ROOM_CATEGORIES=Object.freeze([
 {id:'vehicle',label:'Vehicle',badge:'CAR'},{id:'room',label:'Listening room',badge:'ROOM'},
 {id:'venue',label:'Large indoor space',badge:'VENUE'},{id:'outdoor',label:'Outdoor',badge:'OUT'},
 {id:'other',label:'Other environment',badge:'OTHER'}
]);
export const roomCategory=value=>ROOM_CATEGORIES.find(x=>x.id===value)??ROOM_CATEGORIES.at(-1);
const cleanText=(v,n)=>String(v??'').trim().slice(0,n);
const starter={...tourX,id:'builtin:tourx-estimate',libraryId:'builtin:tourx-estimate',category:'vehicle',notes:'Estimated rear cargo to driver headrest, relative to 2π at 1 m; rear seats up and hatch closed. Not measured.',source:'Estimated',builtIn:false,enabled:true};
function profileEntry(p){
 const profile=validateRoomProfile(p);
 if(!profile||!p.id)return null;
 const rewEdit=validateRewEditSession(p.rewEdit);
 return {...profile,...(rewEdit?{rewEdit}:{}),...(p.favourite===true?{favourite:true}:{}),id:cleanText(p.id,180),libraryId:cleanText(p.id,180),category:roomCategory(p.category).id,notes:cleanText(p.notes,2000),source:cleanText(p.source,180),createdAt:Number.isFinite(p.createdAt)?p.createdAt:null,updatedAt:Number.isFinite(p.updatedAt)?p.updatedAt:null,builtIn:false};
}
export function readRoomProfiles(storage){
 try{
  const current=storage.getItem(ROOM_LIBRARY_KEY);
  if(current!==null){const data=JSON.parse(current);return Array.isArray(data)?data.map(profileEntry).filter(Boolean).map(p=>structuredClone(p)):[];}
  // v1 injected the default on every read. Seed once on the first v2 write;
  // the stored v2 list, even an empty one, is authoritative thereafter.
  const legacy=JSON.parse(storage.getItem(LEGACY_ROOM_LIBRARY_KEY)||'[]');
  return [starter,...(Array.isArray(legacy)?legacy.map(profileEntry).filter(p=>p&&p.id!==starter.id):[])].map(p=>structuredClone(p));
 }catch{return [structuredClone(starter)];}
}
export function saveRoomProfile(profile,storage,metadata={}){
 const original=validateRoomProfile(profile);
 if(!original)throw new Error('A valid room response is required.');
 const entries=readRoomProfiles(storage);
 const id=metadata.id&&entries.some(p=>p.id===metadata.id)?metadata.id:globalThis.crypto?.randomUUID?.()??('room:'+Date.now()+':'+Math.random().toString(36).slice(2));
 const prior=entries.find(p=>p.id===id);
 const entry=profileEntry({...original,...metadata,rewEdit:profile.rewEdit??prior?.rewEdit,favourite:prior?.favourite===true,id,name:cleanText(metadata.name??original.name,180)||'Room profile',category:metadata.category??original.category,notes:metadata.notes??original.notes,source:metadata.source??original.source,createdAt:prior?.createdAt??Date.now(),updatedAt:Date.now(),builtIn:false});
 const next=[...entries.filter(p=>p.id!==id),entry];
 storage.setItem(ROOM_LIBRARY_KEY,JSON.stringify(next));
 return structuredClone(entry);
}
export function setRoomFavourite(storage,id,on){
 const entries=readRoomProfiles(storage),entry=entries.find(p=>p.id===id);if(!entry)throw new Error("The room profile was removed. Reopen the library.");
 if(on)entry.favourite=true;else delete entry.favourite;storage.setItem(ROOM_LIBRARY_KEY,JSON.stringify(entries));return structuredClone(entry);
}
export function removeRoomProfile(id,storage){
 const entries=readRoomProfiles(storage);
 storage.setItem(ROOM_LIBRARY_KEY,JSON.stringify(entries.filter(p=>p.id!==id)));
 return entries.some(p=>p.id===id);
}
export function snapshotRoomProfile(entry,{enabled=true}={}){return validateRoomProfile({...entry,libraryId:entry.id??entry.libraryId,enabled:!!enabled});}
// Compare validated snapshots, not save timestamps or the record's on/off preference.
export function appliedRoomProfileState(profile,entries){
 if(!profile?.libraryId)return "unlinked";
 const entry=entries.find(e=>e.id===profile.libraryId);
 if(!entry)return "missing";
 const a=validateRoomProfile(profile),b=snapshotRoomProfile(entry);
 if(!a||!b)return "unlinked";
 const comparable=p=>[p.name,p.freq,p.gainDb,p.records??null,p.phaseDeg??null,p.category??"",p.notes??"",p.source??""];
 return JSON.stringify(comparable(a))===JSON.stringify(comparable(b))?"current":"updated";
}
export function saveImportedRoomProfile(p,storage,meta){
 try{return snapshotRoomProfile(saveRoomProfile(p,storage,{...meta,category:p.category??'other'}));}
 catch{return validateRoomProfile(p);} // Imported response still works if local quota is exhausted.
}
export const ROOM_LIBRARY_VIEW_KEY='hornresp.room-library.view.v1';
const ROOM_SORT_MODES=[['name','Alphabetical'],['recent','Recently saved'],['environment','Environment'],['lower','Lower frequency'],['upper','Upper frequency']];
const ROOM_SORT_DIRECTIONS={name:['A to Z','Z to A'],recent:['Newest saved first','Oldest saved first'],environment:['Environment A to Z','Environment Z to A'],lower:['Lowest lower limit first','Highest lower limit first'],upper:['Lowest upper limit first','Highest upper limit first']};
export function normalizeRoomLibraryView(raw){
 const modes=ROOM_SORT_MODES.map(x=>x[0]);
 const badgeSelections={environment:normalizeBadgeSelection(raw?.badgeSelections?.environment??raw?.filters?.environment,ROOM_CATEGORIES.map(c=>c.id)),phase:normalizeBadgeSelection(raw?.badgeSelections?.phase??raw?.filters?.phase,['phase','magnitude'])};
 return {badgeSelections,mode:modes.includes(raw?.mode)?raw.mode:'name',reverse:Object.fromEntries(modes.map(m=>[m,raw?.reverse?.[m]===true])),filters:{environment:ROOM_CATEGORIES.some(c=>c.id===raw?.filters?.environment)?raw.filters.environment:'all',phase:['all','phase','magnitude'].includes(raw?.filters?.phase)?raw.filters.phase:'all'}};
}
export function visibleRoomProfiles(entries,query,view){
 const {mode,reverse,badgeSelections}=normalizeRoomLibraryView(view),q=String(query??'').trim().toLocaleLowerCase();
 const text=e=>String(e??'').toLocaleLowerCase(),phase=e=>e.phaseDeg?.some(Number.isFinite)===true;
 const index=new Map(entries.map((e,i)=>[e.id,i])),name=(a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'});
 const compare=(a,b)=>mode==='recent'?((b.updatedAt??0)-(a.updatedAt??0)||index.get(b.id)-index.get(a.id)):mode==='environment'?roomCategory(a.category).label.localeCompare(roomCategory(b.category).label)||name(a,b):mode==='lower'?a.freq[0]-b.freq[0]||name(a,b):mode==='upper'?a.freq.at(-1)-b.freq.at(-1)||name(a,b):name(a,b);
 return favouritesFirst(entries.filter(e=>badgeMatches(badgeSelections.environment,e.category)&&badgeMatches(badgeSelections.phase,phase(e)?'phase':'magnitude')&&[e.name,roomCategory(e.category).label,e.notes,e.source].some(x=>text(x).includes(q))).sort((a,b)=>(reverse[mode]?-1:1)*compare(a,b)));
}
export function openRoomLibrary({profile,storage=localStorage,apply,detach,importLocal,importRew,editRew,selectedId=null,editDetailsDraft=null,notice="",returnState=null,onLibraryChange=()=>{}}){
 if(document.querySelector('dialog[open]'))throw new Error('Close the open dialog first.');
 const make=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text)x.textContent=text;return x;};
 const dialog=make('dialog','hr-room-library hr-driver-database-dialog');
 const heading=make('h2',null,'Room profile library');heading.id='hr-room-library-title';dialog.setAttribute('aria-labelledby',heading.id);
 const search=make('input');search.type='search';search.placeholder='Search name, environment or notes';search.setAttribute('aria-label','Search room profiles');search.value=returnState?.query||'';
 const list=make('div','hr-driver-picker-list hr-room-library-list');list.setAttribute('role','listbox');list.setAttribute('aria-label','Room profiles');list.tabIndex=0;
 const detail=make('div','hr-room-profile-detail'),form=make('fieldset','hr-room-library-form');form.hidden=true;
 const name=make('input'),select=make('select'),notes=make('textarea');name.maxLength=180;notes.maxLength=2000;notes.rows=3;
 for(const c of ROOM_CATEGORIES){const o=make('option',null,c.label);o.value=c.id;select.append(o);}
 const field=(label,input)=>{const l=make('label');l.append(make('span',null,label),input);return l;};
 const report=make('p','editor-muted');report.setAttribute('role','status');report.textContent=notice;
 const actions=make('div','editor-actions hr-room-library-actions'),imports=make('div','hr-room-library-imports'),management=make('div','hr-room-library-management'),record=make('div','hr-room-library-record'),formActions=make('div','editor-actions');
 const button=(host,text,onClick)=>{const b=make('button',null,text);b.type='button';b.onclick=()=>{try{Promise.resolve(onClick()).catch(e=>report.textContent=e.message);}catch(e){report.textContent=e.message;}};host.append(b);return b;};
 const NONE_ID='room-library:none';
 const none={id:NONE_ID,name:'None'};
 let selected=null,visible=[],editing=null,entries=[];let view=normalizeRoomLibraryView(null),removal,libraryActions,revealId=returnState?.reveal?selectedId:null;
 try{view=normalizeRoomLibraryView(JSON.parse(storage.getItem(ROOM_LIBRARY_VIEW_KEY)||'null'));}catch{}
 // Badge toggles begin clear; retain genuine sort preferences only.
 view.filters={environment:'all',phase:'all'};
 const count=make('span','hr-room-library-count');
 const browseState=()=>({query:search.value,badges:toolbar.state().badgeSelections});

 function showDetail(){
  const e=entries.find(x=>x.id===selected),isNone=selected===NONE_ID;
  detail.replaceChildren();
  if(e){
   const title=make('h3','hr-room-profile-name',e.name),meta=make('div','hr-room-profile-badges');
   meta.append(make('span','hr-badge hr-room-category',roomCategory(e.category).label));
   meta.append(make('span','hr-room-phase-state',e.phaseDeg?.some(Number.isFinite)?'Magnitude + phase':'Magnitude only'));
   detail.append(title,meta);
   const specs=make('dl','hr-room-profile-specs'),hz=n=>Number(n.toPrecision(5))+' Hz';
   for(const [key,value] of [['Frequency range',hz(e.freq[0])+' – '+hz(e.freq.at(-1))],['Source',e.source||'Imported']]){specs.append(make('dt',null,key),make('dd',null,value));}
   detail.append(specs);
   if(e.notes){detail.append(make('span','hr-room-detail-caption','Notes'),make('p','hr-room-profile-notes',e.notes));}
  }else detail.append(make('h3','hr-room-profile-name',isNone?'None':'Profile details'),make('p','editor-muted',isNone?'Use the enclosure response without a room transfer function.':'Select a profile to preview its details.'));
  if(e)formatLibraryOverview(detail,{kind:"room"});
  detail.hidden=!!editing;management.hidden=!!editing;if(libraryActions?.trigger)libraryActions.trigger.hidden=!!editing;listPane.inert=!!editing;
  for(const button of imports.querySelectorAll('button'))button.disabled=!!editing;
  saveBtn.disabled=!!editing;
  editBtn.textContent='Edit details';
  editTransferBtn.hidden=!e?.rewEdit||!editRew;editTransferBtn.disabled=!!editing;
  activeLabel.textContent=typeof apply!=='function'?'Open a record to apply a room profile.':profile?'Applied to this enclosure: '+profile.name:'No room profile applied to this enclosure.';
  const appliedState=appliedRoomProfileState(profile,entries);
  activeLabel.dataset.libraryState=appliedState;
  if(typeof apply==='function'&&appliedState==='updated')activeLabel.textContent+=' · Profile updated in library';
  if(typeof apply==='function'&&appliedState==='missing')activeLabel.textContent+=' · Library entry removed; applied copy retained';
  applyBtn.textContent=appliedState==='updated'&&e?.id===profile?.libraryId?'Apply updated profile':'Apply profile';
  applyBtn.disabled=!!editing||typeof apply!=='function'||!e&&!isNone||libraryActions?.active;editBtn.disabled=!!editing||!e||libraryActions?.active;libraryActions?.sync();
  for(const n of list.children){if(!n.dataset.id)continue;const active=n.dataset.id===selected;n.setAttribute('aria-selected',String(active));if(active)list.setAttribute('aria-activedescendant',n.id);}
 }
 function render(){
  const focused=favouriteFocusedKey(list);
  removal?.cancel();
  entries=readRoomProfiles(storage);
  toolbar.setBadgeOptions('environment',ROOM_CATEGORIES.filter(c=>entries.some(e=>e.category===c.id)).map(c=>({key:c.id,text:c.badge,title:c.label,className:'hr-badge hr-room-category',dataset:{category:c.id}})));
  toolbar.setBadgeOptions('phase',[
    ...(entries.some(e=>e.phaseDeg?.some(Number.isFinite))?[{key:'phase',text:'Magnitude + phase',title:'With phase data',className:'hr-badge hr-room-phase-state'}]:[]),
    ...(entries.some(e=>!e.phaseDeg?.some(Number.isFinite))?[{key:'magnitude',text:'!',title:'Magnitude only · no phase data',className:'hr-room-phase-warning'}]:[])
  ]);
  view=normalizeRoomLibraryView(toolbar.state());
  if(revealId){
   const saved=entries.find(entry=>entry.id===revealId);revealId=null;
   if(saved){
    const badges=view.badgeSelections,environment=saved.category,phase=saved.phaseDeg?.some(Number.isFinite)?'phase':'magnitude';
    const next={...badges};
    if(!badgeMatches(badges.environment,environment))next.environment='all';
    if(!badgeMatches(badges.phase,phase))next.phase='all';
    toolbar.setBadgeSelections(next);view=normalizeRoomLibraryView(toolbar.state());
    if(!visibleRoomProfiles([saved],search.value,view).length)search.value='';
   }
  }
  const matches=visibleRoomProfiles(entries,search.value,view);
  visible=[none,...matches];count.textContent=matches.length+' / '+entries.length+' profiles';
  if(!visible.some(e=>e.id===selected))selected=visible[0]?.id??null;
  list.classList.toggle("hr-library-tiles",layout.tiles);
  list.replaceChildren(...visible.map((e,i)=>{
   const row=make('div','hr-driver-picker-option');row.id='hr-room-option-'+i;row.dataset.id=e.id;row.setAttribute('role','option');row.setAttribute('aria-selected',String(e.id===selected));row.tabIndex=-1;
   const badge=make('span','hr-badge hr-room-category',roomCategory(e.category).badge);badge.dataset.category=e.category;badge.title=roomCategory(e.category).label;
   const label=make('span','hr-driver-picker-name',e.name);label.title=e.name;row.append(label);if(e.id!==NONE_ID){
    if(!e.phaseDeg?.some(Number.isFinite)){const warning=make('span','hr-room-phase-warning','!');warning.title='Magnitude-only profile: phase and group delay are unavailable. Import phase data to enable them.';warning.setAttribute('role','img');warning.setAttribute('aria-label','No phase data');row.append(warning);}
    row.append(badge,createLibraryFavouriteButton(row.ownerDocument,{name:e.name,key:e.id,favourite:e.favourite===true,onToggle:on=>{if(!dialog.open)return;setRoomFavourite(storage,e.id,on);render();},onError:message=>report.textContent=message}));
   }else row.classList.add('hr-room-none');
   row.onclick=()=>{if(editing)return;selected=e.id;removal?.cancel();showDetail();list.focus();};
   row.ondblclick=()=>{if(editing)return;selected=e.id;applySelected();};
   if(layout.tiles)row.prepend(roomThumbnail(dialog.ownerDocument,e,{none:e.id===NONE_ID}));
   return row;
  }));
  appendLibraryEmptyState(list,matches.length?null:entries.length?'No matching profiles':'No profiles yet');
  showDetail();libraryActions?.draw();restoreFavouriteFocus(list,focused);
 }
 function applySelected(){if(libraryActions?.active||editing||typeof apply!=='function')return;if(selected===NONE_ID){if(profile)detach?.();dialog.close();return;}const e=entries.find(x=>x.id===selected);if(e){apply(snapshotRoomProfile(e,{enabled:profile?.enabled!==false}));dialog.close();}}
 function edit(e,draft=null){editing=e;name.value=draft?.name??e.name??'';select.value=roomCategory(draft?.category??e.category).id;notes.value=draft?.notes??e.notes??'';form.hidden=false;showDetail();name.focus();}
 button(formActions,'Save profile',()=>{if(!name.value.trim())throw new Error('Enter a profile name.');const e=saveRoomProfile(editing,storage,{id:editing.id??editing.libraryId,name:name.value,category:select.value,notes:notes.value,source:editing.source});selected=e.id;revealId=e.id;form.hidden=true;editing=null;onLibraryChange();render();});
 button(formActions,'Cancel edit',()=>{form.hidden=true;editing=null;showDetail();});
 form.append(make('legend',null,'Profile details'),field('Name',name),field('Environment',select),field('Notes',notes),formActions);
 const applyBtn=primaryCommand(button(actions,'Apply profile',applySelected)),editBtn=button(management,'Edit details',()=>{const e=entries.find(x=>x.id===selected);if(e)edit(e);});
 const editTransferBtn=button(management,'Edit transfer function',()=>{const e=entries.find(x=>x.id===selected);if(!e?.rewEdit||!editRew||editing)return;const state=browseState();dialog.close();editRew(e,null,state);});editTransferBtn.hidden=true;
 const saveBtn=button(record,'Save copy of applied profile',()=>{if(profile)edit({...profile,id:null,libraryId:null,builtIn:false});});saveBtn.hidden=!profile;
 button(actions,'Close',()=>dialog.close());const activeLabel=make('p','editor-muted');record.prepend(activeLabel);
 if(importLocal||importRew){
  const wrap=make('span','hr-room-import-anchor'),trigger=button(wrap,'Import profile',()=>toggleMenu());
  const surface=createMenuSurface(dialog.ownerDocument,{className:'hr-room-import-menu',label:'Import profile source'}),menu=surface.element;
  trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');
  const isOpen=()=>!menu.hidden;
  const closeMenu=(focus=false)=>{surface.close();trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus({preventScroll:true});};
  function toggleMenu(){if(isOpen()){closeMenu();return;}trigger.setAttribute('aria-expanded','true');surface.openAt({anchor:trigger},{focusItem:'first'});}
  const routes=[
    ...(importLocal?[['Upload transfer function',()=>importLocal('one',selected,browseState())],['Calculate from two files',()=>importLocal('two',selected,browseState())]]:[]),
    ...(importRew?[['Import from REW',()=>importRew(selected,browseState())]]:[])
  ];
  for(const [label,run] of routes)surface.appendItem({label,onSelect:()=>{
    closeMenu();dialog.close();
    try{Promise.resolve(run()).catch(e=>report.textContent=e.message);}catch(e){report.textContent=e.message;}
  }});
  menu.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeMenu(true);return;}
    surface.navigation(event);
  });
  trigger.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!isOpen())toggleMenu();surface.focusItem(e.key==='ArrowDown'?'first':'last');}});
  const unbind=bindMenuDismissal(dialog.ownerDocument,{isOpen,contains:target=>wrap.contains(target),close:()=>closeMenu()});
  dialog.addEventListener('close',()=>{closeMenu();unbind();},{once:true});
  wrap.append(menu);
  const help=make('button','hr-format-icon-button hr-format-import-help','?');
  help.type='button';help.setAttribute('aria-label','About transfer function imports');help.setAttribute('aria-haspopup','dialog');help.setAttribute('aria-expanded','false');
  const explanation=make('div','hr-format-import-help-body');
  explanation.id='hr-room-import-help';help.setAttribute('aria-controls',explanation.id);
  explanation.append(make('strong',null,'Transfer functions'),make('p',null,'A transfer function describes how a room, vehicle or other system changes magnitude and phase with frequency.'),make('strong',null,'Upload transfer function'),make('p',null,'Use an existing relative response in TXT, FRD, CSV or DAT format. Columns: frequency (Hz), magnitude (dB), optional phase (degrees).'),make('strong',null,'Calculate from two files'),make('p',null,'Divide the measured response by a reference response at the same source level; subtract magnitudes in dB and subtract phase where available.'),make('strong',null,'Import from REW'),make('p',null,'Select the measured and reference responses directly from REW using its API.'));
  const helpSurface=createMenuSurface(dialog.ownerDocument,{element:explanation,role:'dialog',label:'About transfer function imports'});
  const helpOpen=()=>!explanation.hidden,positionHelp=()=>({anchor:help,boundary:dialog,placement:'below-end'});
  function closeHelp(restoreFocus=false){
    helpSurface.close();help.setAttribute('aria-expanded','false');
    if(restoreFocus&&help.isConnected&&!help.disabled)help.focus({preventScroll:true});
  }
  help.addEventListener('click',()=>{
    if(helpOpen()){closeHelp(true);return;}
    closeMenu();helpSurface.openAt(positionHelp());help.setAttribute('aria-expanded','true');
    explanation.focus({preventScroll:true});
  });
  const helpKey=event=>{if(helpOpen()&&event.key==='Escape'){event.preventDefault();event.stopPropagation();closeHelp(true);}};
  const repositionHelp=()=>{if(helpOpen())positionMenu(explanation,positionHelp());};
  const unbindHelp=bindMenuDismissal(dialog.ownerDocument,{isOpen:helpOpen,contains:target=>help.contains(target)||explanation.contains(target),close:()=>closeHelp()});
  dialog.addEventListener('keydown',helpKey,true);dialog.addEventListener('scroll',repositionHelp,true);
  dialog.addEventListener('close',()=>{closeHelp();unbindHelp();dialog.removeEventListener('keydown',helpKey,true);dialog.removeEventListener('scroll',repositionHelp,true);},{once:true});
  imports.append(wrap,help);dialog.append(explanation);
 }
 list.onkeydown=e=>{if(editing)return;const i=visible.findIndex(x=>x.id===selected);if(e.key==='Enter'){e.preventDefault();applySelected();}else {const next=tileNavigationIndex(e.key,i,visible.length,layout.tiles?thumbnailColumnCount(list):1);if(next===null)return;e.preventDefault();removal?.cancel();selected=visible[Math.max(0,Math.min(visible.length-1,next))]?.id;showDetail();[...list.children].find(n=>n.dataset.id===selected)?.scrollIntoView({block:'nearest'});}};
 search.oninput=render;
 const header=make('header','hr-room-library-header');header.append(heading,imports);
 const listPane=make('section','hr-room-library-browse'),selectedPane=make('section','hr-room-library-selected');
 const toolbar=createLibraryToolbar(listPane,{search,modes:ROOM_SORT_MODES,mode:view.mode,reverse:view.reverse,directions:ROOM_SORT_DIRECTIONS,badgeFilters:[
 {id:'environment',label:'Filter room environment',value:returnState?.badges?.environment},{id:'phase',label:'Filter phase data',value:returnState?.badges?.phase}],
 onChange:next=>{view=normalizeRoomLibraryView(next);try{storage.setItem(ROOM_LIBRARY_VIEW_KEY,JSON.stringify({mode:view.mode,reverse:view.reverse,filters:{environment:'all',phase:'all'}}));}catch{}render();}});
 const display=make("div","hr-library-layout-row");display.append(count);
 const layout=thumbnailLayoutToggle(display,{storage,key:"hornresp.room-library.display.v1",onChange:render,dialog});
 listPane.append(display,list);selectedPane.append(detail,management,form);
 const body=make('div','hr-room-library-body');body.append(listPane,selectedPane);
 const bottom=make('footer','hr-room-library-footer');bottom.append(record,report,actions);dialog.append(header,body,bottom);
 removal=createConfirmationPopover(dialog,{report:message=>report.textContent=message});
 libraryActions=createLibraryEntryActions({dialog,host:management,panelHost:selectedPane,bulkHost:display,list,getRows:()=>visible,getSelected:()=>entries.find(e=>e.id===selected),key:e=>e.id,
  canDelete:e=>e?.id!==NONE_ID&&!editing,report:message=>report.textContent=message,label:"profiles",onMode:()=>showDetail(),
  deleteEntries:targets=>{
   const rows=readRoomProfiles(storage);
   for(const target of targets){const current=rows.find(e=>e.id===target.id);if(!current||current.updatedAt!==target.updatedAt)throw new Error("A profile changed elsewhere. Reopen the library.");}
   const ids=new Set(targets.map(e=>e.id));storage.setItem(ROOM_LIBRARY_KEY,JSON.stringify(rows.filter(e=>!ids.has(e.id))));onLibraryChange();render();
  }});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);selected=selectedId??profile?.libraryId??NONE_ID;render();dialog.showModal();if(editDetailsDraft){const entry=entries.find(x=>x.id===selected);if(entry)edit(entry,editDetailsDraft);else search.focus();}else search.focus();
}
