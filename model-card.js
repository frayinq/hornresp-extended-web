const {bindDetailsMenu}=await import(new URL("./menu-surface.js"+new URL(import.meta.url).search,import.meta.url));
export const MODEL_FOOTPRINT_KEY='hornresp.preview.model-footprint.v1';
export const DEFAULT_MODEL_FOOTPRINT='1x1';
const footprints=new Map([['1x1',[1,1]],['2x1',[2,1]],['1x2',[1,2]],['2x2',[2,2]]]);
export function normalizeModelFootprint(value){
  return footprints.has(value)?value:DEFAULT_MODEL_FOOTPRINT;
}
/** The model reserves its top-left rectangle first; the unit graph cells
 * auto-flow in graph order over the remaining positions. Count slots rather
 * than cards so explicit grid rows and diagnostic messages never overlap. */
export function modelGridMetrics(visibleCount,hasModel,rawFootprint,columns){
  columns=Math.max(1,Math.min(3,Math.trunc(columns)||1));
  const [requestedWidth,height]=footprints.get(normalizeModelFootprint(rawFootprint));
  const width=Math.min(columns,requestedWidth),graphs=Math.max(0,Math.trunc(visibleCount)||0);
  const occupied=graphs+(hasModel?width*height:0);
  const placeholder=graphs===0?1:0;
  return {width,height,rows:Math.max(1,hasModel?height:0,Math.ceil((occupied+placeholder)/columns))};
}
export function readModelFootprint(storage){
  try{return normalizeModelFootprint(storage?.getItem(MODEL_FOOTPRINT_KEY));}
  catch{return DEFAULT_MODEL_FOOTPRINT;}
}
export function writeModelFootprint(storage,next){
  const value=normalizeModelFootprint(next);
  try{storage?.setItem(MODEL_FOOTPRINT_KEY,value);}catch{}
  return value;
}
export function setupModelCard(tile,{onFootprintChange,onOpen,storage}={}){
  if(storage===undefined){try{storage=globalThis.localStorage;}catch{storage=null;}}
  const menu=tile.querySelector('#model-options');
  const buttons=[...tile.querySelectorAll('button[data-model-footprint]')];
  const apply=next=>{
    tile.dataset.footprint=next;
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.modelFootprint===next));
    onFootprintChange?.(next);
  };
  apply(readModelFootprint(storage));
  for(const button of buttons)button.addEventListener('click',()=>apply(writeModelFootprint(storage,button.dataset.modelFootprint)));
  if(!menu)return null;
  const trigger=menu.querySelector('summary');
  bindDetailsMenu(menu,trigger,menu.querySelector('#model-views'));
  const warning=tile.querySelector('#model-reference-warning');
  if(warning){
    const warningTrigger=warning.querySelector('summary');
    warning.addEventListener('toggle',()=>{if(warning.open)menu.open=false;});
    menu.addEventListener('toggle',()=>{if(menu.open)warning.open=false;});
    warning.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&warning.open){event.preventDefault();event.stopPropagation();warning.open=false;warningTrigger?.focus();}
    });
    tile.ownerDocument.addEventListener('pointerdown',event=>{if(warning.open&&!warning.contains(event.target))warning.open=false;});
    tile.addEventListener('focusout',event=>{if(warning.open&&event.relatedTarget&&!warning.contains(event.relatedTarget))warning.open=false;});
  }

  menu.addEventListener('toggle',()=>{if(menu.open)onOpen?.();});
  // Close when opening the existing summary dialog, while retaining its
  // original action, accessible name and focus restoration.
  const summary=tile.querySelector('#spec-summary-button');
  summary?.classList.add('hr-menu-item');
  summary?.addEventListener('click',()=>{
    menu.open=false;
    const dialog=tile.ownerDocument.getElementById('spec-summary-dialog');
    if(dialog?.open)dialog.addEventListener('close',()=>trigger?.focus({preventScroll:true}),{once:true});
  });
  return menu;
}
