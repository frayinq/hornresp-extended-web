const {badgeMatches}=await import(new URL("./library-toolbar.js"+new URL(import.meta.url).search,import.meta.url));
const {roomProfileSummary}=await import(new URL("./room-response.js"+new URL(import.meta.url).search,import.meta.url));
const {catalog}=await import(new URL("./solver-catalog.js"+new URL(import.meta.url).search,import.meta.url));
const templates=new Map(catalog.templates.map(template=>[template.id,template]));
const text=value=>typeof value==="string"?value.trim():"";
const formatDate=value=>Number.isFinite(value)&&value>0?new Date(value).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"";

// The stored arrangement has one shared driver parameter set. Count physical
// drivers (an isobaric mount contains two) without consulting the active model.
function driverSummary(state,name){
  const label=name||"Unnamed driver";
  const rows=state?.drivers?.rows;
  if(!Array.isArray(rows)||!rows.length||rows.some(row=>!["single","isobaric"].includes(row?.mount)))return label;
  const pairs=rows.filter(row=>row.mount==="isobaric").length;
  const count=rows.length+pairs;
  if(count===1)return label;
  const parts=[count+" × "+label];
  if(pairs===rows.length)parts.push(rows.length===1?"Isobaric pair":rows.length+" isobaric pairs");
  else if(pairs)parts.push(pairs+" "+(pairs===1?"pair":"pairs")+" + "+(rows.length-pairs)+" "+(rows.length-pairs===1?"single":"singles"));
  else parts.push(rows.length+" mounts");
  if(rows.length>1){
    if(state.signal?.independent===true)parts.push("Independent");
    else if(["series","parallel"].includes(state.drivers.wiring))parts.push(state.drivers.wiring==="series"?"Series":"Parallel");
  }else if(pairs){
    const wiring=rows[0].coilWiring||state.drivers.wiring;
    if(["series","parallel"].includes(wiring))parts.push(wiring==="series"?"Series":"Parallel");
  }
  return parts.join(" · ");
}

/** Read-only summary of a stored record, never the currently edited model. */
export function recordLibraryPresentation(entry={}){
  const topology=text(entry.topology)||text(entry.state?.id)||"Unknown";
  const model=templates.get(topology),topologyLabel=model?.label||topology;
  const topologyFamily=model?.family==="horn"?"H":model?.family==="direct"?"D":"other";
  const topologyBadge=topologyLabel.includes(" · ")?topologyLabel.split(" · ")[0]:topologyLabel;
  const driverName=text(entry.state?.hornrespDriver?.name);
  const room=roomProfileSummary(entry.meta?.roomGain);
  return {
    topologyLabel,topologyBadge,topologyFamily,driverName,
    driverSummary:driverSummary(entry.state,driverName),
    room,
    roomBadge:room.loaded?{text:"ROOM",title:room.text,enabled:room.enabled}:null,
    saved:formatDate(entry.updated),lastOpened:formatDate(entry.lastUsed),
    comments:text(entry.meta?.comments)||text(entry.state?.stock?.comment)
  };
}
export function recordLibraryMatches(entry,query="",{topology="all",room="all",profile="all"}={}){
  const view=recordLibraryPresentation(entry);
  if(!badgeMatches(topology,text(entry.topology)||text(entry.state?.id)))return false;
  if(!badgeMatches(profile,view.room.loaded?"profile":"none"))return false;
  const roomState=!view.room.loaded?"none":view.room.enabled?"on":"off";
  if(room!=="all"&&room!==roomState)return false;
  const haystack=[entry.name,entry.topology,view.topologyLabel,view.driverName,view.room.name,view.comments].join(" ").toLocaleLowerCase();
  return String(query).toLocaleLowerCase().trim().split(/\s+/).every(word=>haystack.includes(word));
}
