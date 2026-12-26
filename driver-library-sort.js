// Sort choices describe the actual row: a series in Grouped, or a single
// measured dataset in Individual. Never assign one variant's Sd/Re to a family.
const {driverDataSetLabel,driverDataSetKey}=await import(new URL("./driver-library-metadata.js"+new URL(import.meta.url).search,import.meta.url));
const collator=new Intl.Collator(undefined,{sensitivity:"base",numeric:true});
export const DRIVER_SORT_MODES=Object.freeze({
 grouped:[["name","Alphabetical"],["recent","Recent"],["sets","Measurement sets"]],
 individual:[["name","Alphabetical"],["recent","Recent"],["area","Cone area (Sd)"],["resistance","DC resistance (Re)"]]
});
export const DRIVER_SORT_DIRECTIONS=Object.freeze({
 name:["A to Z","Z to A"],recent:["Most recent first","Least recent first"],
 sets:["Fewest sets first","Most sets first"],area:["Smallest cone first","Largest cone first"],
 resistance:["Lowest resistance first","Highest resistance first"]
});
const date=n=>Number.isFinite(n)&&n>0?n:0;
const exactName=(a,b)=>collator.compare(driverDataSetLabel(a),driverDataSetLabel(b))||
 collator.compare(a.name,b.name)||driverDataSetKey(a).localeCompare(driverDataSetKey(b));
const groupName=(a,b)=>collator.compare(a.name,b.name)||a.key.localeCompare(b.key);
export function normalizeDriverSortPreferences(saved={}){
 return Object.fromEntries(Object.entries(DRIVER_SORT_MODES).map(([view,modes])=>{
  const profile=saved?.driverViews?.[view]??saved;
  return [view,{mode:modes.some(([id])=>id===profile?.mode)?profile.mode:"name",
   reverse:Object.fromEntries(modes.map(([id])=>[id,typeof profile?.reverse?.[id]==="boolean"?profile.reverse[id]:id==="sets"]))}];
 }));
}
function knownNumberCompare(a,b,reverse,descendingDefault=false){
 if(!a||!b)return (a?0:1)-(b?0:1);
 return (reverse?-1:1)*(descendingDefault?b-a:a-b);
}
export function sortIndividualDrivers(entries,order,recency=()=>0){
 const mode=order.mode,dir=order.reverse?-1:1;
 return [...entries].sort((a,b)=>{
  if(mode==="recent")return knownNumberCompare(date(recency(a)),date(recency(b)),order.reverse,true)||exactName(a,b);
  if(mode==="area"||mode==="resistance"){
   const key=mode==="area"?"Sd":"Re",value=e=>date(e.driver?.provided?.[key])||date(e.driver?.values?.[key]);
   return knownNumberCompare(value(a),value(b),order.reverse)||exactName(a,b);
  }
  return dir*exactName(a,b);
 });
}
export function sortGroupedDrivers(groups,order){
 const dir=order.reverse?-1:1;
 return [...groups].sort((a,b)=>{
  if(order.mode==="recent")return knownNumberCompare(a.latestUse,b.latestUse,order.reverse,true)||groupName(a,b);
  if(order.mode==="sets")return dir*(a.totalSets-b.totalSets)||groupName(a,b);
  return dir*groupName(a,b);
 });
}
