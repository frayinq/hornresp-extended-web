const {modelGridMetrics}=await import(new URL("./model-card.js"+new URL(import.meta.url).search,import.meta.url));

export const GRAPH_ROW_HEIGHTS_KEY='hornresp.preview.graph-row-heights.v1';
export const MIN_ROW_HEIGHT=150, MAX_ROW_HEIGHT=1400;
const keyPattern=/^(?:grid-[123]|stack-1):(?:[1-9]|1[0-6])$/;
export function normalizeGraphRowHeights(raw){
 const saved={};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return saved;
 for(const [key,value] of Object.entries(raw)){
  if(keyPattern.test(key)&&Number.isFinite(value))saved[key]=Math.max(MIN_ROW_HEIGHT,Math.min(MAX_ROW_HEIGHT,Math.round(value)));
 }
 return saved;
}
export function readGraphRowHeights(storage){
 try{return normalizeGraphRowHeights(JSON.parse(storage?.getItem(GRAPH_ROW_HEIGHTS_KEY)??'{}'));}
 catch{return {};}
}
export function writeGraphRowHeights(storage,heights){
 const clean=normalizeGraphRowHeights(heights);
 try{storage?.setItem(GRAPH_ROW_HEIGHTS_KEY,JSON.stringify(clean));}catch{}
 return clean;
}

/** Match the dashboard's dense placement: reserve the model rectangle,
 * then fill the open graph cells left-to-right, top-to-bottom. */
export function graphRowLayout(ids,hasModel,footprint,columns,mode='grid'){
 columns=mode==='stack'?1:Math.max(1,Math.min(3,Math.trunc(columns)||1));
 const {width,height,rows}=modelGridMetrics(ids.length,hasModel,footprint,columns);
 const groups=Array.from({length:rows},(_,i)=>({
  key:mode+'-'+columns+':'+(i+1),index:i,graphs:[],model:hasModel&&i<height
 }));
 let cursor=0;
 for(const row of groups){
  for(let col=0;col<columns;col++){
   if(row.model&&col<width)continue;
   if(cursor<ids.length)row.graphs.push(ids[cursor++]);
  }
 }
 return groups;
}
/** Rebuilding a graph or temporarily clearing its track sizes can clamp the
 * scroll offset while the DOM is shorter. Preserve both desktop panel scroll
 * and compact document scroll until the new layout is complete. Capture
 * synchronously at the start of each operation, never in a delayed callback
 * that could override a subsequent user scroll. */
export function withGraphScrollPosition(workspace,update){
 const doc=workspace?.ownerDocument;
 if(!doc)return update();
 const positions=[];
 for(let node=workspace;node;node=node.parentElement){
  if(node===doc.scrollingElement||node.scrollTop!==0||node.scrollLeft!==0||node===workspace)
   positions.push([node,node.scrollTop,node.scrollLeft]);
 }
 const page=doc.scrollingElement;
 if(page&&!positions.some(([node])=>node===page))positions.push([page,page.scrollTop,page.scrollLeft]);
 try{return update();}
 finally{
  // Force measurement of the final layout before restoring. Browser clamps
  // naturally if the finished page is genuinely shorter than before.
  for(const [node,top,left] of positions){
   if(!node.isConnected)continue;
   if(node.scrollTop!==top)node.scrollTop=top;
   if(node.scrollLeft!==left)node.scrollLeft=left;
  }
 }
}

const px=value=>Number.parseFloat(value)||0;
const cleanHeight=(value,min=MIN_ROW_HEIGHT)=>Math.round(Math.min(Math.max(MAX_ROW_HEIGHT,min),Math.max(min,value)));
const hasPowerResponse=row=>row.graphs.includes('power');
const hasOverride=(row,saved)=>row.graphs.length>0&&Object.hasOwn(saved,row.key);
export function graphRowDisplayHeight(row,natural,minimum,saved={}){
 if(hasOverride(row,saved))return cleanHeight(saved[row.key],minimum);
 return row.graphs.length?Math.max(minimum,natural*(hasPowerResponse(row)?2:1.5)):natural;
}


/** Track overrides are independent of the axis state and solver. When any
 * row has an override, freeze each other row at its natural height for the
 * current layout, so dragging one row never steals space from its neighbors.
 * Recalculate natural heights after width/visibility/order changes. */
export function createGraphRowHeightController({workspace,grid,modelTile,getFootprint,storage}){
 if(!workspace)return null;
 const doc=workspace.ownerDocument,win=doc.defaultView;
 if(storage===undefined){try{storage=win.localStorage;}catch{storage=null;}}
 let saved=readGraphRowHeights(storage),layout=[],scheduled=0,baseline=[],minimum=[],current=[],mode='grid';
 let drag=null,latestWidth=-1,latestViewportHeight=-1,latestViewportWidth=-1;
 const rows=new Map(),tiles=new Map();
 const nextFrame=fn=>win.requestAnimationFrame(fn);
 const getVisible=()=>[...grid.children].filter(node=>node.classList.contains('hr-plot')&&!node.hidden);
 function clearSizing(){
  workspace.style.removeProperty('grid-template-rows');
  for(const tile of tiles.values())tile.style.removeProperty('block-size');
 }
 function save(){saved=writeGraphRowHeights(storage,saved);}
 function naturalMinimum(tile){
  const header=tile.querySelector('.hr-plot-header'),figure=tile.querySelector('.hr-plot-figure'),legend=tile.querySelector('.hr-plot-legend'),handle=tile.querySelector('.hr-graph-row-resize');
  const css=win.getComputedStyle(tile),figureMin=figure?px(win.getComputedStyle(figure).minHeight):0;
  return Math.ceil(Math.max(MIN_ROW_HEIGHT,(header?.getBoundingClientRect().height??0)+
    (legend?.getBoundingClientRect().height??0)+(handle?.getBoundingClientRect().height??0)+
    Math.max(figureMin,92)+px(css.borderTopWidth)+px(css.borderBottomWidth)+px(css.paddingTop)+px(css.paddingBottom)));
 }
 function updateHandles(){
  for(const [id,entry] of rows){
   const row=layout.find(item=>item.graphs.includes(id));
   entry.handle.hidden=!row;
   if(!row)continue;
   const i=row.index,raised=Object.hasOwn(saved,row.key);
   entry.handle.dataset.rowKey=row.key;
   entry.handle.dataset.customHeight=String(raised);
   entry.handle.setAttribute('aria-label','Resize graph row '+(i+1)+' ('+entry.label+')');
   entry.handle.setAttribute('aria-valuemin',String(minimum[i]??MIN_ROW_HEIGHT));
   entry.handle.setAttribute('aria-valuemax',String(Math.max(MAX_ROW_HEIGHT,minimum[i]??0,Math.ceil(current[i]??0))));
   entry.handle.setAttribute('aria-valuenow',String(Math.round(current[i]??baseline[i]??MIN_ROW_HEIGHT)));
   entry.handle.setAttribute('aria-valuetext',Math.round(current[i]??baseline[i]??MIN_ROW_HEIGHT)+' pixels'+(raised?'':hasPowerResponse(row)?' (double-height default)':' (automatic)'));
   // Each tile offers the mouse/touch grip; only one is a keyboard stop per row.
   entry.handle.tabIndex=row.graphs[0]===id?0:-1;
  }
 }
 function apply(){
  const custom=layout.some(row=>row.graphs.length>0);
  current=layout.map((row,i)=>graphRowDisplayHeight(row,baseline[i],minimum[i],saved));
  if(mode==='grid'){
   if(custom)workspace.style.gridTemplateRows=current.map(v=>v+'px').join(' ')+' auto auto auto';
   else workspace.style.removeProperty('grid-template-rows');
  }else{
   for(const row of layout)for(const id of row.graphs){
    const tile=tiles.get(id);
    if(!tile)continue;
    if(row.graphs.length)tile.style.blockSize=current[row.index]+'px';else tile.style.removeProperty('block-size');
   }
  }
  updateHandles();
 }
 function refresh(){
  if(drag)return;
  return withGraphScrollPosition(workspace,measureAndApply);
 }
 function measureAndApply(){
  clearSizing();
  const visible=getVisible(),ids=visible.map(tile=>tile.dataset.panel);
  for(const id of ids){const entry=rows.get(id);if(entry)entry.handle.hidden=false;}
  const css=win.getComputedStyle(workspace),hasModel=!!modelTile&&!modelTile.hidden;
  mode=css.display==='grid'?'grid':'stack';
  const columns=mode==='grid'?Math.max(1,Math.min(3,css.gridTemplateColumns.trim().split(/\s+/).length)):1;
  layout=graphRowLayout(ids,hasModel,getFootprint?.(),columns,mode);
  // Resolve actual grid track sizes before applying any overrides. No records
  // or preferences other than the dedicated row-height map are modified.
  const tracks=mode==='grid'?css.gridTemplateRows.trim().split(/\s+/).map(px):[];
  const modelHeight=hasModel?px(win.getComputedStyle(modelTile).minBlockSize):0;
  const modelRows=layout.filter(r=>r.model).length||1;
  minimum=layout.map(row=>{
   let min=MIN_ROW_HEIGHT;
   for(const id of row.graphs)min=Math.max(min,naturalMinimum(tiles.get(id)));
   if(row.model&&mode==='grid')min=Math.max(min,Math.ceil((modelHeight-(modelRows-1)*px(css.rowGap))/modelRows));
   return min;
  });
  baseline=layout.map((row,i)=>{
   if(mode==='grid'&&tracks[i]>0)return tracks[i];
   return Math.max(minimum[i],...row.graphs.map(id=>tiles.get(id).getBoundingClientRect().height));
  });
  apply();
 }
 function schedule(){
  if(scheduled)return;
  scheduled=nextFrame(()=>{scheduled=0;refresh();});
 }
 function refreshIfViewportChanged(){
  const width=workspace.clientWidth,viewWidth=win.innerWidth,viewHeight=win.innerHeight;
  if(width===latestWidth&&viewWidth===latestViewportWidth&&viewHeight===latestViewportHeight)return;
  latestWidth=width;latestViewportWidth=viewWidth;latestViewportHeight=viewHeight;schedule();
 }
 const observer=typeof win.ResizeObserver==='function'?new win.ResizeObserver(refreshIfViewportChanged):null;
 observer?.observe(workspace);win.addEventListener('resize',refreshIfViewportChanged);
 function getRow(handle){return layout.find(row=>row.key===handle.dataset.rowKey);}
 function setHeight(row,value,store=false){
  saved[row.key]=cleanHeight(value,minimum[row.index]);
  apply();if(store)save();
 }
 function resetRow(handle){
  const row=getRow(handle);if(!row)return;
  delete saved[row.key];save();refresh();
 }
 function attach(tile,label){
  const id=tile.dataset.panel,handle=doc.createElement('div');
  handle.className='hr-graph-row-resize';handle.tabIndex=0;
  handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','horizontal');
  handle.setAttribute('aria-label','Resize graph row ('+label+')');
  handle.title='Drag to resize this graph row. Arrow Up/Down adjusts height; double-click to reset.';
  tile.append(handle);tiles.set(id,tile);rows.set(id,{label,handle});
  handle.addEventListener('pointerdown',event=>{
   if(event.button!==0||drag)return;
   const row=getRow(handle);if(!row)return;
   handle.focus({preventScroll:true});event.preventDefault();event.stopPropagation();
   drag={id:event.pointerId,key:row.key,row,startY:event.clientY,startScroll:workspace.scrollTop,
    initial:current[row.index],original:saved[row.key],changed:false};
   handle.setPointerCapture(event.pointerId);handle.classList.add('hr-row-resizing');
  });
  handle.addEventListener('pointermove',event=>{
   if(!drag||event.pointerId!==drag.id)return;
   const delta=event.clientY-drag.startY+workspace.scrollTop-drag.startScroll;
   if(!drag.changed&&Math.abs(delta)<3)return;
   drag.changed=true;setHeight(drag.row,drag.initial+delta);
  });
  const finish=cancel=>{
   if(!drag)return;const old=drag;drag=null;handle.classList.remove('hr-row-resizing');
   if(cancel&&old.changed){if(old.original===undefined)delete saved[old.key];else saved[old.key]=old.original;apply();}
   if(!cancel&&old.changed)save();
  };
  handle.addEventListener('pointerup',event=>{if(drag?.id===event.pointerId)finish(false);});
  handle.addEventListener('pointercancel',()=>finish(true));
  handle.addEventListener('lostpointercapture',()=>finish(true));
  handle.addEventListener('dblclick',event=>{event.preventDefault();event.stopPropagation();resetRow(handle);});
  handle.addEventListener('keydown',event=>{
   const row=getRow(handle);if(!row)return;
   if(event.key==='Escape'&&drag){event.preventDefault();finish(true);return;}
   if(event.key==='Home'||event.key==='Enter'){event.preventDefault();resetRow(handle);return;}
   const delta=event.key==='ArrowUp'?-16:event.key==='ArrowDown'?16:0;
   if(!delta)return;
   event.preventDefault();event.stopPropagation();setHeight(row,current[row.index]+delta*(event.shiftKey?4:1),true);
  });
 }
 function reset(){saved={};save();refresh();}
 return {attach,schedule,reset};
}
