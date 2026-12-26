const {GRAPH_CATALOG}=await import(new URL('./graph-catalog.js'+new URL(import.meta.url).search,import.meta.url));
const {clampGraphAxis}=await import(new URL('./graph-standard.js'+new URL(import.meta.url).search,import.meta.url));
export const RANGE_RULES_KEY='hornresp.graph.range-rules.v1';
export function validateGraphRangeRule(graph,unit,min,max){
 const axis=GRAPH_CATALOG.find(g=>g.id===graph)?.axes.find(a=>a.unit===unit);
 if(!axis||typeof min!=='number'||typeof max!=='number'||!Number.isFinite(min)||!Number.isFinite(max)||(!axis.signed&&min<0))return null;
 const safe=clampGraphAxis(graph,unit,min,max);
 return safe&&safe.min===min&&safe.max===max?{graph,unit,min,max}:null;
}
export function normalizeGraphRangeRules(raw){
 const byKey=new Map();
 for(const r of Array.isArray(raw)?raw:[]){const rule=validateGraphRangeRule(r?.graph,r?.unit,r?.min,r?.max);if(rule)byKey.set(JSON.stringify([rule.graph,rule.unit]),rule);}
 return [...byKey.values()];
}
export function graphRangeRule(rules,graph,unit){return (rules??[]).find(r=>r.graph===graph&&r.unit===unit);}
export function effectiveGraphRange(rules,graph,unit,temporary){const rule=graphRangeRule(rules,graph,unit);return rule?{min:rule.min,max:rule.max,manual:true}:temporary;}
