// Optional thumbnail browsing: previews describe existing saved data only.
const {getClassicTopologyDiagram}=await import(new URL("./topology-diagram-data.js"+new URL(import.meta.url).search,import.meta.url));
const {driverLibraryMetadata}=await import(new URL("./driver-library-metadata.js"+new URL(import.meta.url).search,import.meta.url));
const {catalog}=await import(new URL("./solver-catalog.js"+new URL(import.meta.url).search,import.meta.url));
const templates=new Map(catalog.templates.map(t=>[t.id,t]));
const ns="http://www.w3.org/2000/svg";
const element=(doc,tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
const svg=(doc,tag,attrs={},text)=>{const n=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text)n.textContent=text;return n;};
const finite=Number.isFinite;
const round=x=>+x.toFixed(2);
export const LIBRARY_THUMBNAILS_KEY="hornresp.preview.library-thumbnails.v1";
export const LIBRARY_THUMBNAILS_CHANGE="hornresp:library-thumbnails-change";
export function libraryThumbnailsEnabled(storage){
 try{return storage?.getItem(LIBRARY_THUMBNAILS_KEY)==="true";}catch{return false;}
}
export function thumbnailLayoutToggle(host,{storage,key,onChange,dialog=null,hideHostWhenDisabled=false}){
 let preferredTiles=false;try{preferredTiles=storage?.getItem(key)==="tiles";}catch{}
 let enabled=libraryThumbnailsEnabled(storage);
 const doc=host.ownerDocument,view=doc.defaultView,group=element(doc,"div","hr-library-layout-toggle");
 group.setAttribute("role","group");group.setAttribute("aria-label","Library display");
 const buttons=["List","Thumbnails"].map((name,i)=>{
  const b=element(doc,"button",null,name);b.type="button";group.append(b);
  b.addEventListener("click",()=>{
   if(!enabled||preferredTiles===!!i)return;preferredTiles=!!i;try{storage?.setItem(key,preferredTiles?"tiles":"list");}catch{}
   sync();onChange?.(enabled&&preferredTiles);
  });return b;
 });
 function sync(){
  group.hidden=!enabled;
  if(hideHostWhenDisabled)host.hidden=!enabled;
  buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String((enabled&&preferredTiles)===!!i)));
 }
 function syncExperiment(){
  const next=libraryThumbnailsEnabled(storage);if(next===enabled)return;
  enabled=next;sync();onChange?.(enabled&&preferredTiles);
 }
 function storageChanged(event){if(event.key===LIBRARY_THUMBNAILS_KEY||event.key===null)syncExperiment();}
 // Only an open library watches settings changes (including a different tab).
 // Closing the dialog removes the listeners without touching the saved view.
 if(view&&dialog){
  view.addEventListener("storage",storageChanged);
  view.addEventListener(LIBRARY_THUMBNAILS_CHANGE,syncExperiment);
  dialog.addEventListener("close",()=>{
   view.removeEventListener("storage",storageChanged);
   view.removeEventListener(LIBRARY_THUMBNAILS_CHANGE,syncExperiment);
  },{once:true});
 }
 sync();host.append(group);return {get enabled(){return enabled;},get tiles(){return enabled&&preferredTiles;}};
}
export function thumbnailColumnCount(list){
 const options=[...list.querySelectorAll(".hr-driver-picker-option")];
 if(!options.length)return 1;
 const top=options[0].offsetTop;
 return Math.max(1,options.filter(item=>Math.abs(item.offsetTop-top)<2).length);
}
export function tileNavigationIndex(key,index,count,columns=1){
 if(key==="Home")return 0;if(key==="End")return count-1;
 if(key==="ArrowDown")return index+columns;if(key==="ArrowUp")return index-columns;
 if(columns>1&&key==="ArrowRight")return index+1;if(columns>1&&key==="ArrowLeft")return index-1;
 return null;
}
// Sample the saved magnitude data (same source precedence as roomResponseView).
// Logarithmic x, linear dB y. Keep bucket extrema and gap boundaries; do not
// interpolate missing values or manufacture a curve for an absent profile.
export function roomThumbnailShape(profile,buckets=72){
 const records=profile?.records?.length?profile.records:profile?.freq?.map((f,i)=>[f,profile.gainDb?.[i]])??[];
 const valid=records.filter(r=>finite(r?.[0])&&r[0]>0);
 const values=valid.filter(r=>finite(r[1])).map(r=>r[1]);
 if(valid.length<2||values.length<2)return null;
 const first=Math.log(valid[0][0]),last=Math.log(valid.at(-1)[0]);if(!(last>first))return null;
 const lo=Math.min(...values),hi=Math.max(...values),span=Math.max(hi-lo,1);
 const points=[];let bucket=null,segmentBreak=true;
 const flush=()=>{
  if(!bucket)return;
  const selected=[bucket.first,bucket.min,bucket.max,bucket.last].sort((a,b)=>a.i-b.i);
  for(const p of selected){if(points.at(-1)?.i===p.i)continue;points.push({...p,move:segmentBreak});segmentBreak=false;}
  bucket=null;
 };
 for(const [i,r] of valid.entries()){
  if(!finite(r[1])){flush();segmentBreak=true;continue;}
  const x=(Math.log(r[0])-first)/(last-first),yb=(r[1]-lo+(span-(hi-lo))/2)/span;
  const p={i,x:round(7+146*x),y:round(61-54*yb),gain:r[1]},bin=Math.min(buckets-1,Math.max(0,Math.floor(x*buckets)));
  if(bucket?.bin!==bin){flush();bucket={bin,first:p,last:p,min:p,max:p};}
  else{bucket.last=p;if(p.gain<bucket.min.gain)bucket.min=p;if(p.gain>bucket.max.gain)bucket.max=p;}
 }
 flush();
 return {path:points.map(p=>(p.move?"M":"L")+p.x+" "+p.y).join(" "),min:lo,max:hi,points};
}
const titleNode=(doc,host,text)=>host.append(svg(doc,"title",{},text));
function previewHost(doc,type){
 const host=element(doc,"div","hr-library-thumbnail hr-library-thumb-"+type);
 host.setAttribute("aria-hidden","true");return host;
}
export function roomThumbnail(doc,entry,{none=false}={}){
 const host=previewHost(doc,"room"),shape=none?null:roomThumbnailShape(entry);
 if(!shape){host.append(element(doc,"span","hr-library-thumbnail-empty",none?"No room response":"No magnitude preview"));return host;}
 const chart=svg(doc,"svg",{viewBox:"0 0 160 68",class:"hr-room-thumbnail-graph",focusable:"false"});
 titleNode(doc,chart,"Saved magnitude response · logarithmic frequency · "+shape.min.toFixed(1)+" to "+shape.max.toFixed(1)+" dB");
 for(const y of [7,34,61])chart.append(svg(doc,"line",{x1:7,y1:y,x2:153,y2:y,class:"hr-room-thumb-grid"}));
 chart.append(svg(doc,"path",{d:shape.path,class:"hr-room-thumb-curve",fill:"none"}));host.append(chart);return host;
}
export function driverThumbnail(doc,entry){
 const actual=entry?.preferred??entry,meta=driverLibraryMetadata(actual);
 const host=previewHost(doc,"driver");
 const brand=meta?.brand||"Driver";
 const headline=meta?.series||meta?.model||actual?.name||"Unknown model";
 host.append(element(doc,"span","hr-library-brand",brand),element(doc,"strong","hr-library-model-banner",headline));
 return host;
}
export function driverThumbnailBrand(entry){return driverLibraryMetadata(entry?.preferred??entry)?.brand||"Unknown brand";}
export function recordThumbnail(doc,entry){
 const host=previewHost(doc,"record"),id=entry?.state?.id||entry?.topology;
 let diagram=null;try{diagram=getClassicTopologyDiagram(templates.get(id)||id,entry?.state);}catch{}
 if(!diagram?.nodes?.length){host.append(element(doc,"span","hr-library-thumbnail-empty","No topology preview"));return host;}
 // Verified acoustic routing, not a scaled cabinet silhouette. Simplified
 // symbols read at tile size and avoid the full renderer's labeling algorithm.
 const nodes=diagram.nodes.filter(n=>finite(n.x)&&finite(n.y));
 if(!nodes.length){host.append(element(doc,"span","hr-library-thumbnail-empty","No topology preview"));return host;}
 const coords=[...nodes,...(diagram.edges??[]).flatMap(e=>(e.via??[]).map(p=>Array.isArray(p)?{x:p[0],y:p[1]}:p)).filter(p=>finite(p?.x)&&finite(p?.y))];
 const left=Math.min(...coords.map(p=>p.x))-10,right=Math.max(...coords.map(p=>p.x))+10;
 const top=Math.min(...coords.map(p=>p.y))-10,bottom=Math.max(...coords.map(p=>p.y))+10;
 const root=svg(doc,"svg",{viewBox:[left,top,right-left,bottom-top].join(" "),class:"hr-record-thumbnail-diagram",focusable:"false"});
 titleNode(doc,root,(diagram.label||id)+" · Acoustic topology, not to scale");
 const byId=new Map(nodes.map(n=>[n.id,n]));
 for(const e of diagram.edges??[]){
  const a=byId.get(e.from),b=byId.get(e.to);if(!a||!b)continue;
  const via=(e.via??[]).map(p=>Array.isArray(p)?{x:p[0],y:p[1]}:p).filter(p=>finite(p?.x)&&finite(p?.y));
  const points=[a,...via,b];root.append(svg(doc,"polyline",{points:points.map(p=>p.x+","+p.y).join(" "),class:"hr-thumb-topology-edge "+(["port","duct","coupling"].includes(e.kind)?"hr-thumb-duct":""),fill:"none"}));
 }
 for(const n of nodes){
  const x=n.x,y=n.y,group=svg(doc,"g",{transform:"translate("+x+" "+y+")",class:"hr-thumb-topology-node"});
  if(n.kind==="chamber")group.append(svg(doc,"rect",{x:-8,y:-8,width:16,height:16,rx:1}));
  else if(n.kind==="driver"||n.kind==="passive")group.append(svg(doc,"circle",{cx:0,cy:0,r:6}),svg(doc,"path",{d:"M -2 -4 L 3 0 L -2 4 Z",class:"hr-thumb-driver-cone"}));
  else if(n.kind==="closed")group.append(svg(doc,"path",{d:"M 0 -7 V 7",fill:"none"}));
  else if(n.kind==="mouth"||n.kind==="air")group.append(svg(doc,"path",{d:"M -3 -4 L 5 0 L -3 4",fill:"none"}));
  else if(n.kind==="port")group.append(svg(doc,"rect",{x:-4,y:-3,width:8,height:6,rx:1}));
  else group.append(svg(doc,"circle",{cx:0,cy:0,r:2.2}));
  if(n.direction&&["closed","mouth","air"].includes(n.kind)){const rotation={right:0,down:90,left:180,up:270}[n.direction]??0;group.setAttribute("transform","translate("+x+" "+y+") rotate("+rotation+")");}
  root.append(group);
 }
 host.append(root);return host;
}
