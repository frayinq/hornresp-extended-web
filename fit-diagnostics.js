const positive=x=>Number.isFinite(x)&&x>0;
const portName=id=>id==='rearport'?'P1':/^port\d+$/.test(id)?id.replace('port','P'):null;
/** The bound is the entire rectangular wall shared by the connected chambers.
 * It ignores the driver/other obstructions, so an area larger than this bound
 * really exceeds that selected projection's opening capacity. A smaller area
 * does not prove that an opening fits. Never inspect stale layout geometry. */
export function projectedOpeningArea(layout,mount){
 const rooms=layout?.chambers?.filter(c=>[mount.from,mount.to].includes(c.part.id))||[];
 if(!rooms.length||!['x','y'].includes(mount.axis))return null;
 const starts=rooms.map(c=>mount.axis==='x'?c.y:c.x),ends=rooms.map(c=>mount.axis==='x'?c.y+c.h:c.x+c.w);
 const widths=rooms.map(c=>c.part.sectionWidth??layout.assumedWidth??c.part.diam);
 if(!widths.every(positive))return null;
 const span=Math.min(...ends)-Math.max(...starts);
 return positive(span)?span*Math.min(...widths):null;
}
export function schematicFitBadges({layout,stale=false,reason='',details=[]}={}){
 const badges=new Map();
 const rank=(label,severity)=>severity==='error'?5:/mouth clearance/.test(label)?4:/opening blocked/.test(label)?3:/connected route/.test(label)?2:1;
 const add=(id,label,severity='warning')=>{const old=badges.get(id);if(!old||rank(label,severity)>rank(old.label,old.severity))badges.set(id,{label,severity});};
 if(!stale)for(const m of layout?.mounts||[]){
   if(m.type==='driver'&&(!m.apertureFits||!m.depthFits||!m.routeFits))add('driver','Driver clearance');
   const id=portName(m.portPart?.id);if(!id||m.apertureFits&&m.depthFits&&m.routeFits)continue;
   const capacity=projectedOpeningArea(layout,m);
   if(!m.apertureFits&&positive(capacity)&&positive(m.portPart.area)&&m.portPart.area>capacity+1e-6)add(id,id+' opening too large for this section','error');
   else if(!m.apertureFits)add(id,id+' opening blocked');
   else if(layout.projectedAirFailures?.[m.portPart.id]?.count>0)add(id,id+' connected route not found');
   else add(id,id+' route not found');
 }
 // Current solver notes can identify causes even while old valid geometry is
 // displayed. Do not interpret a failed routing search as a proof of size.
 const notes=[reason,...details];
 for(const note of notes){
   if(/driver.*(?:clearance|mounting depth)|(?:front|rear) clearance.*driver/i.test(note))add('driver','Driver clearance');
   if(/split the displayed air region|divide the displayed air|divide this 2D chamber/i.test(note)){
     for(const match of String(note).matchAll(/\bP([1-9])\b/gi))add('P'+match[1],'P'+match[1]+' connected route not found');
   }
   const id=String(note).match(/\bP(?:ort\s*)?([1-9])\b/i)?.[1]??(/\bRear port\b/i.test(note)?'1':null);
   if(!id)continue;const p='P'+id;
   if(/mouth clearance|forward clearance/i.test(note))add(p,p+' mouth clearance');
   else if(/opening|aperture/i.test(note))add(p,p+' opening blocked');
   else if(/routing|duct|separation/i.test(note))add(p,p+' route not found');
 }
 return [...badges.values()];
}
