// Shared dimensions for connected illustrative cutaways. Distances remain
// native model values; projected spans are chosen by topology, not asserted
// to be a scale cabinet. Every station/flare contributes actual geometry.
export const positive=v=>Math.max(0,Number(v)||0);
export const pathLength=parts=>parts.reduce((s,p)=>s+positive(p.l),0);
export function pathSamples(parts,radius){
  const n=pathLength(parts)||1;let s=0;
  return parts.map((p,i)=>{
    const l=positive(p.l),start=s; s+=l;
    return {i, start:start/n,end:s/n,points:Array.from({length:13},(_,j)=>({f:(start+l*j/12)/n,
      a:Math.PI*radius(p,j/12)**2}))};
  });
}
// Positive area conversion with gentle compression only to keep highly
// disparate section sizes readable. Never used for measured calculations.
export const projectionDepth=(area,{min=15,span=88,reference=700}={})=>{
  // Equivalent diameter is proportional to sqrt(area). Keep that relation
  // through ordinary working ranges, then smoothly compress unusually large
  // sections to avoid an unbounded or clipped illustrative viewport.
  const r=Math.sqrt(positive(area)/reference),f=r<=2.4?r/3:.8+.2*(1-Math.exp(-(r-2.4)/.6));
  return min+span*f;
};
// A bounded aspect change preserves screen framing without hiding a uniform
// increase in length. Relative positions within each run remain proportional.
export const projectionSpan=(length,{min=30,max=180,reference=35}={})=>min+(max-min)*positive(length)/(positive(length)+reference);
export function sampleArea(parts,radius,f){
  const total=pathLength(parts);let done=0;
  for(const [i,p] of parts.entries()){
    const len=positive(p.l);
    if(i===parts.length-1||f*total<=done+len){const t=len?Math.max(0,Math.min(1,(f*total-done)/len)):0;return Math.PI*radius(p,t)**2;}
    done+=len;
  }
  return 0;
}
