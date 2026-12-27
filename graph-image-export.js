/** Repaint the current graph at a new 16:9 export layout, not the
 * surrounding application or a screenshot. One 960×540 composition is rasterized at 2× or 4×;
 * 4K changes sampling density only, never relative text/line/legend sizes.
 */
const NS='http://www.w3.org/2000/svg';
export const GRAPH_IMAGE_SIZES=Object.freeze({
  '1080p':Object.freeze({width:1920,height:1080}),
  '4K':Object.freeze({width:3840,height:2160})
});
export const GRAPH_IMAGE_VIEWBOX=Object.freeze({width:960,height:540});
const removed='.hr-chart-cursor,[data-cursor-marker],.hr-rew-cursor,.hr-chart-axis-zoom';
const styleProperties=['fill','fill-opacity','fill-rule','stroke','stroke-width','stroke-opacity',
  'stroke-dasharray','stroke-dashoffset','stroke-linecap','stroke-linejoin','stroke-miterlimit',
  'opacity','visibility','display','font-family','font-size','font-weight','font-style','font-variant-numeric',
  'letter-spacing','text-anchor','dominant-baseline','paint-order'];
const normalizeLabel=s=>String(s??'').replace(/\s+/g,' ').trim();
const finitePositive=n=>Number.isFinite(n)&&n>0;
const node=(doc,tag,attrs={},text)=>{const el=doc.createElementNS(NS,tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,String(value));if(text!==undefined)el.textContent=text;return el;};
function plotSvg(panel){return panel?.querySelector?.('.hr-chart-svg, .hr-rew-plot svg, svg[data-hz-min]')??null;}
function viewBox(svg){
  const b=svg?.viewBox?.baseVal;
  return b&&finitePositive(b.width)&&finitePositive(b.height)?Array.from([b.x,b.y,b.width,b.height]):null;
}
export function canDownloadGraphImage(panel,graph){return !!viewBox(plotSvg(panel))&&(!graph||typeof graph.renderForImage==='function');}
// Identify the response that was actually painted, independently of current
// controls. In Compare, the version covers debounced/cancelled requests and
// the ordered records and generations cover selection and parameter edits.
export function graphImageResponseKey({viewId,comparisonVersion=null,records=[],bandKey,maximumOutputOptions}={}){
  if(!viewId||!records.length)return null;
  return JSON.stringify([viewId,comparisonVersion,records,bandKey,maximumOutputOptions]);
}
export function isGraphImageResponseReady(renderedKey,currentKey,calculating=false){
  return !calculating&&renderedKey!==null&&renderedKey!==undefined&&renderedKey===currentKey;
}


export function graphImageDimensions(resolution){
  const size=GRAPH_IMAGE_SIZES[resolution];
  if(!size)throw new Error('Choose 1080p or 4K for graph image export.');
  return {...size};
}
export function graphImageFilename(graph,resolution){
  graphImageDimensions(resolution);
  const name=normalizeLabel(graph?.label||'Graph').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').replace(/[. ]+$/,'').slice(0,150)||'Graph';
  return name+' - '+resolution+'.png';
}
// Allocate the whole available 16:9 area. The application re-paints its
// axes and trace coordinates at this size, independent of the screen aspect.
export function graphImagePlotBox({headerHeight=68,legendHeight=0}={}){
  const x=12,y=headerHeight+8,width=936,height=GRAPH_IMAGE_VIEWBOX.height-y-legendHeight-22;
  if(height<110)throw new Error('The image layout leaves too little room for the plot.');
  return {x,y,width,height};
}
const ellipsize=(text,width,measure,size)=>{
  if(measure(text,size)<=width)return text;
  let n=text.length;while(n>1&&measure(text.slice(0,n)+'…',size)>width)n--;
  return text.slice(0,n).trimEnd()+'…';
};
export function graphImageWrapText(text,width,size,measure,maxLines){
  const words=String(text??'').trim().split(/\s+/).filter(Boolean),lines=[];
  let line='';
  for(const word of words){
    if(!line){line=ellipsize(word,width,measure,size);continue;}
    const joined=line+' '+word;
    if(measure(joined,size)<=width){line=joined;continue;}
    lines.push(line);line=ellipsize(word,width,measure,size);
  }
  if(line)lines.push(line);
  if(lines.length>maxLines){lines.length=maxLines;lines[maxLines-1]=ellipsize(lines[maxLines-1]+'…',width,measure,size);}
  return lines;
}

function opaqueBackground(el,win){
  for(let n=el;n;n=n.parentElement){
    const color=win.getComputedStyle(n).backgroundColor;
    if(color&&color!=='transparent'&&!/^rgba\([^)]*,\s*0(?:\.0+)?\)$/.test(color))return color;
  }
  return '#ffffff';
}
function copyPaintedSvg(source,win){
  const copy=source.cloneNode(true);
  const originals=[source,...source.querySelectorAll('*')],clones=[copy,...copy.querySelectorAll('*')];
  for(let i=0;i<originals.length;i++){
    const original=originals[i],clone=clones[i];
    if(original.matches(removed)){clone.remove();continue;}
    const computed=win.getComputedStyle(original);
    // Inline resolved presentation values rather than relying on CSS or a theme
    // stylesheet which is not available when the SVG becomes an image.
    for(const property of styleProperties){
      let value=computed.getPropertyValue(property);
      if(property==='opacity'&&(original.matches('[data-legend-trace], [data-graph-trace]')))value='1';
      if(property==='stroke-width'&&original.classList.contains('hr-legend-trace-emphasized'))value=original.getAttribute('stroke-width')??value;
      if(value)clone.style.setProperty(property,value);
    }
    clone.removeAttribute('vector-effect'); // scale line weights with the image.
    clone.classList.remove('hr-legend-trace-dimmed','hr-legend-trace-emphasized','hr-chart-pointer-focus');
    clone.removeAttribute('tabindex');
    clone.removeAttribute('role');
    clone.removeAttribute('aria-label');
  }
  copy.removeAttribute('class'); // standalone geometry: no application styles.
  copy.removeAttribute('style');
  copy.setAttribute('preserveAspectRatio','xMidYMid meet');
  return copy;
}
const traceSelector='[data-legend-trace], [data-graph-trace]';
const traceKey=el=>el.getAttribute('data-legend-trace')??el.getAttribute('data-graph-trace');
/** All three sources of truth must agree: current graph context, visible
 * rendered SVG mark, and the current enabled checkbox in the real legend.
 * The paint step receives a snapshot, never an alternative default selection. */
export function selectedGraphTraceIds(traces,rows,marks){
  const checked=new Set(rows.filter(row=>row.checked&&!row.disabled&&!row.hidden).map(row=>row.id));
  const painted=new Set(marks);
  return new Set(traces.map(t=>t.id).filter(id=>checked.has(id)&&painted.has(id)));
}
function traceSelection(panel,source,graph){
  const rows=[...panel.querySelectorAll('.hr-plot-legend [data-trace-id]')].map(row=>{
    const input=row.querySelector('input[type=checkbox]');
    return {id:row.dataset.traceId,checked:input?input.checked:row.getAttribute('aria-pressed')==='true',
      disabled:!!input?.disabled||row.disabled||row.dataset.traceUnavailable==='true',hidden:row.hidden||!!row.closest('[hidden]')};
  });
  const marks=[...source.querySelectorAll(traceSelector)].filter(el=>{
    const p=el.matches('path,circle')?el:el.querySelector('path,circle');
    return p&&p.getAttribute('d')!=='';
  }).map(traceKey);
  return selectedGraphTraceIds(graph?.traces??[],rows,marks);
}
function traceKeysAndColors(source,graph,win,selected){
  const marks=new Map();
  for(const element of source.querySelectorAll(traceSelector)){
    const key=traceKey(element);
    if(!selected.has(key))continue;
    const path=element.matches('path,circle')?element:element.querySelector('path,circle');
    if(!path||path.getAttribute('d')==='')continue;
    const s=win.getComputedStyle(path);
    marks.set(key,{color:path.matches('circle')?s.fill:s.stroke,dash:s.strokeDasharray});
  }
  return (graph?.traces??[]).flatMap(trace=>{
    const mark=marks.get(trace.id);
    if(!mark)return [];
    const label=normalizeLabel(trace.label)+(trace.unit&&trace.unit!==graph.unit?' ('+trace.unit+')':'');
    return [{id:trace.id,label,...mark}];
  });
}
// A compact wrapped legend uses a common readable font. Extremely dense
// Compare views keep every curve painted and explicitly count any labels
// that cannot fit the fixed image; labels never overlap or clip the graph.
export function legendLayout(items,measure){
  const maxWidth=916,maxHeight=146;
  let size=14,layout;
  const rowLayout=items=>{
    const rowHeight=size+7,rows=[];let row=[],width=0;
    for(const item of items){
      const label=ellipsize(item.label,maxWidth-48,measure,size);
      const itemWidth=Math.min(maxWidth,measure(label,size)+47);
      if(row.length&&width+itemWidth>maxWidth){rows.push(row);row=[];width=0;}
      row.push({...item,label,width:itemWidth,x:width});width+=itemWidth;
    }
    if(row.length)rows.push(row);
    return {size,rowHeight,rows,height:rows.length*rowHeight+8};
  };
  for(;size>=10;size--){layout=rowLayout(items);if(layout.height<=maxHeight)return layout;}
  size=10;
  const rowHeight=size+7,columns=5,slot=maxWidth/columns,maxRows=Math.floor((maxHeight-8)/rowHeight);
  const capacity=maxRows*columns,excess=items.length>capacity?items.length-capacity+1:0;
  const kept=excess?items.slice(0,capacity-1).concat({label:'+'+excess+' additional curves',summary:true}):items;
  const rows=[];
  for(let i=0;i<kept.length;i+=columns){
    rows.push(kept.slice(i,i+columns).map((item,j)=>({...item,x:j*slot,width:slot,label:ellipsize(item.label,slot-(item.summary?8:40),measure,size)})));
  }
  return {size,rowHeight,rows,height:rows.length*rowHeight+8};
}
export function createGraphImageSvg(panel,graph,resolution){
  const size=graphImageDimensions(resolution),source=plotSvg(panel);
  if(!viewBox(source)||typeof graph?.renderForImage!=='function')throw new Error('No rendered graph is available to download.');
  const doc=source.ownerDocument,win=doc.defaultView;
  const background=opaqueBackground(source,win),foreground=win.getComputedStyle(panel).color||'#1e2930';
  const font='system-ui, sans-serif',measureContext=doc.createElement('canvas').getContext('2d');
  if(!measureContext)throw new Error('Graph image rendering is unavailable in this browser.');
  const measure=(label,size)=>{measureContext.font=size+'px '+font;return measureContext.measureText(label).width;};
  const measureTitle=(label,size)=>{measureContext.font='bold '+size+'px '+font;return measureContext.measureText(label).width;};
  const title=normalizeLabel(graph?.label||'Graph')+(normalizeLabel(graph?.recordName)?' - '+normalizeLabel(graph.recordName):'');
  let titleSize=32;while(titleSize>24&&measureTitle(title,titleSize)>884)titleSize--;
  const titleLines=graphImageWrapText(title,884,titleSize,measureTitle,2);
  const notes=graphImageWrapText(graph?.recordNotes,884,16,measure,3);
  const selected=traceSelection(panel,source,graph);
  const legend=legendLayout(traceKeysAndColors(source,graph,win,selected),measure);
  const out=node(doc,'svg',{width:size.width,height:size.height,viewBox:'0 0 960 540'});
  out.append(node(doc,'rect',{width:960,height:540,fill:background}));
  let baseline=54;
  for(const line of titleLines){out.append(node(doc,'text',{x:38,y:baseline,fill:foreground,'font-family':font,'font-weight':700,'font-size':titleSize},line));baseline+=titleSize+5;}
  if(notes.length){
    baseline+=2;
    for(const line of notes){out.append(node(doc,'text',{x:38,y:baseline,fill:foreground,'font-family':font,'font-weight':600,'font-size':16},line));baseline+=21;}
  }
  const headerHeight=notes.length?baseline-10:baseline-titleSize+1;
  const plot=graphImagePlotBox({headerHeight,legendHeight:legend.height});
  const fresh=graph.renderForImage(plot.width,plot.height);
  if(!fresh)throw new Error('Unable to repaint this graph for export.');
  // Enforce the exact current checkbox set even if a future renderer returns
  // a default or stale trace. Remove entire paths/groups, not just legend text.
  for(const mark of fresh.querySelectorAll(traceSelector))if(!selected.has(traceKey(mark)))mark.remove();
  // Resolve the current theme in an inert, off-screen staging element.
  // The live graph remains untouched, including its cursor and axes.
  const stage=doc.createElement('div');
  stage.setAttribute('aria-hidden','true');
  stage.style.cssText='position:fixed;left:-20000px;top:-20000px;overflow:hidden;pointer-events:none;opacity:0;';
  stage.style.width=plot.width+'px';stage.style.height=plot.height+'px';
  stage.append(fresh);panel.append(stage);
  let painted;
  try{painted=copyPaintedSvg(fresh,win);}finally{stage.remove();}
  for(const key of ['x','y','width','height'])painted.setAttribute(key,plot[key]);
  out.append(painted);
  const legendTop=540-legend.height-14;
  for(const [i,row] of legend.rows.entries()){
    const y=legendTop+i*legend.rowHeight+legend.rowHeight/2;
    for(const item of row){
      const x=22+item.x;
      if(!item.summary){
        const swatch=node(doc,'line',{x1:x,x2:x+28,y1:y,y2:y,stroke:item.color,'stroke-width':1.8,'stroke-linecap':'round'});
        if(item.dash&&item.dash!=='none')swatch.setAttribute('stroke-dasharray',item.dash);
        out.append(swatch);
      }
      out.append(node(doc,'text',{x:x+(item.summary?0:34),y:y+legend.size*.34,fill:foreground,'font-family':font,'font-size':legend.size},item.label));
    }
  }
  if(!legend.rows.length)out.append(node(doc,'text',{x:22,y:522,fill:foreground,'font-family':font,'font-size':14},'No visible traces'));
  return out;
}

export async function downloadGraphImage(panel,graph,resolution){
  const svg=createGraphImageSvg(panel,graph,resolution),doc=svg.ownerDocument,win=doc.defaultView;
  const size=graphImageDimensions(resolution),filename=graphImageFilename(graph,resolution);
  const xml=new win.XMLSerializer().serializeToString(svg);
  const src=win.URL.createObjectURL(new win.Blob([xml],{type:'image/svg+xml;charset=utf-8'}));
  let pngUrl;
  try {
    const image=new win.Image();
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Unable to render the graph image.'));image.src=src;});
    const canvas=doc.createElement('canvas');canvas.width=size.width;canvas.height=size.height;
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Graph image rendering is unavailable in this browser.');
    ctx.drawImage(image,0,0,size.width,size.height);
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!png)throw new Error('Unable to encode the graph PNG.');
    pngUrl=win.URL.createObjectURL(png);
    const link=doc.createElement('a');link.href=pngUrl;link.download=filename;doc.body.append(link);
    try{link.click();}finally{link.remove();}
    return filename;
  }finally{
    win.URL.revokeObjectURL(src);
    // Leave a brief grace period for the browser's download to consume the URL.
    if(pngUrl)win.setTimeout(()=>win.URL.revokeObjectURL(pngUrl),30000);
  }
}
