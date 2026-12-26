const {quantityRule}=await import(new URL("./graph-standard.js"+new URL(import.meta.url).search,import.meta.url));
// One graph catalog for chart construction, graph settings, saved axes, and
// the existing all-axes editor. Adding a plot here creates its settings row.
export const GRAPH_CATALOG=Object.freeze([
  {id:'power',label:'Power response',settingsOrder:0,defaultVisible:true,axes:[{unit:'dB',signed:true,isSPL:true}]},
  {id:'excursion',label:'Excursion',settingsOrder:1,defaultVisible:true,axes:[{unit:'mm'}]},
  {id:'impedance',label:'Impedance',settingsOrder:2,defaultVisible:true,axes:[{unit:'Ω'}]},
  {id:'velocity',label:'Particle velocity',settingsOrder:4,defaultVisible:true,axes:[{unit:'m/s'}]},
  {id:'apparent-driver-power',label:'Driver power',settingsOrder:6,defaultVisible:true,axes:[{unit:'W'}]},
  {id:'driver-power',label:'Power & efficiency',settingsOrder:5,defaultVisible:true,axes:[{unit:'W',label:'Input / output power'},{unit:'%',label:'Efficiency'}]},
  {id:'phase',label:'Acoustic phase',settingsOrder:3,defaultVisible:true,axes:[
    {unit:'°',label:'Wrapped acoustic phase',signed:true},{unit:'deg',label:'Unwrapped acoustic phase',signed:true}
  ]},
  {id:'acoustic-impedance',label:'Acoustical impedance',settingsOrder:8,defaultVisible:true,axes:[{unit:'Pa·s/m³',signed:true}]},
  {id:'group-delay',label:'Group delay',settingsOrder:7,defaultVisible:true,axes:[{unit:'ms',signed:true}]},
  {id:'maximum-spl',label:'Maximum SPL',settingsOrder:9,defaultVisible:false,axes:[{unit:'dB',signed:true,isSPL:true}]}
].map(g=>Object.freeze({...g,axes:Object.freeze(g.axes.map(axis=>Object.freeze({...axis,...quantityRule(g.id,axis.unit).bounds})))})));
export const graphSettingsOrder=()=>[...GRAPH_CATALOG].sort((a,b)=>(a.settingsOrder??Infinity)-(b.settingsOrder??Infinity));
// Plot order is independent of visibility. Preserve hidden graphs' positions and
// append new catalog entries on upgrade without disturbing known user order.
export const defaultGraphOrder=()=>GRAPH_CATALOG.map(g=>g.id);
export function normalizedGraphOrder(saved){
  const defaults=defaultGraphOrder(),known=new Set(defaults);
  return [...new Set([...(Array.isArray(saved)?saved:[]).filter(id=>known.has(id)),...defaults])];
}
export function moveGraphOrder(saved,id,direction){
  const order=normalizedGraphOrder(saved),i=order.indexOf(id),j=i+direction;
  if(i>=0&&Number.isInteger(direction)&&direction!==0&&j>=0&&j<order.length){order.splice(i,1);order.splice(j,0,id);}
  return order;
}
export const defaultGraphVisibility=()=>GRAPH_CATALOG.filter(g=>g.defaultVisible!==false).map(g=>g.id);
export function normalizedGraphVisibility(saved){
  return Array.isArray(saved)?GRAPH_CATALOG.filter(g=>saved.includes(g.id)).map(g=>g.id):defaultGraphVisibility();
}
export const graphAxisRanges=()=>GRAPH_CATALOG.flatMap(g=>g.axes.map(a=>({
  ...a,keys:['vertical',g.id,a.unit],label:(a.label||g.label)+' ('+(a.unit==='deg'?'°':a.unit)+')',
  name:g.label,unit:a.unit
})));
