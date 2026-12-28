/** Native project file codec and user-facing legacy-export disclosure.
 * Keep all record state in the Extended file; only cleanState validates it
 * at the point of import. No library ID is embedded in a portable file. */
const {activeHighpasses}=await import(new URL("./signal.js"+new URL(import.meta.url).search,import.meta.url));
export const PROJECT_VERSIONS=Object.freeze([1,2,3,4,5,6,7]);
export function readProjectFile(text){
  let data;
  try{data=JSON.parse(String(text??"").replace(/^\uFEFF/,""));}
  catch{throw new Error("Choose a valid Hornresp Extended .hrgui.json project.");}
  if(!data||data.format!=="hornresp-gui"||!PROJECT_VERSIONS.includes(data.version)||
     !data.record||typeof data.record!=="object"||Array.isArray(data.record))
    throw new Error("Choose a Hornresp Extended .hrgui.json project.");
  return data;
}
export function createProjectFile({record,template,info={},roomGain,name}){
  const channels=[record.signal?.system,...Object.values(record.signal?.mounts||{})];
  const hasHP=channels.some(c=>activeHighpasses(c).length);
  const typedFilters=channels.some(c=>c?.filters?.some(b=>b.type&&b.type!=="peaking"));
  const hasPortOptions=template?.params?.some(p=>p.portControl&&record.values[p.key]!==p.nativeValue);
  const version=typedFilters||record.portDesignModes||record.chamberDepthModes||record.portLossEstimate?7:hasPortOptions?6:record.driveLimit||hasHP?5:record.signal?4:
    record.drivers?.sharedChambers||record.drivers?.rows.some(r=>r.coilWiring)?3:record.drivers?2:1;
  return {text:JSON.stringify({format:"hornresp-gui",version,record,
    ...(info.name||info.comments?{info}:{}),...(roomGain?{roomGain}:{})},null,2)+"\n",
    suggestedName:String(name||"Untitled record").replace(/\.hrgui\.json$/i,"")+".hrgui.json"};
}
/** A portable file from the selected saved entry only, never from an open tab. */
export function createSavedRecordFile(entry,template){
  if(!entry||!entry.state||typeof entry.name!=="string")throw new Error("Select a saved record to export.");
  return createProjectFile({record:entry.state,template,name:entry.name,
    info:{name:entry.name,comments:typeof entry.meta?.comments==="string"?entry.meta.comments:""},
    roomGain:entry.meta?.roomGain});
}
/** Warn about settings not stored by native formats even when their physical
 * model is representable. The native backend still rejects unsupported
 * acoustic settings instead of silently dropping them. */
export function legacyExportWarnings({record,roomGain,comments,format}){
  const missing=[];
  if(roomGain)missing.push(roomGain.enabled===false?"saved room profile (response off)":"room response");
  if(record.portDesignModes)missing.push("port calculation modes");
  if(record.chamberDepthModes)missing.push("chamber dimension modes");
  if(record.portLossEstimate)missing.push("experimental automatic port-loss Q settings (native files retain manual Qp)");
  if(record.autoDepth)missing.push("automatic chamber depth");
  if(record.driveLimit)missing.push("Extended drive-limit settings");
  if(record.driveInput||record.nominalLoadOhms!=null)missing.push("amplifier input mode / nominal load");
  if(record.driverInputs)missing.push("entered/inferred driver data provenance");
  if(record.hornrespDriver?.name)missing.push("driver model name");
  if(record.hornrespDriver?.dimensionsCm)missing.push("driver dimensions");
  if(record.hornrespDriver?.extra?.Xmech!=null)missing.push("Xmech rating");
  if(comments)missing.push("record notes");
  if(format==="akabak"&&record.hornrespDriver?.extra&&(record.hornrespDriver.extra.Pmax!=null||record.hornrespDriver.extra.Xmax!=null))
    missing.push("driver power and excursion ratings");
  return missing.length?["This format does not store "+missing.join(", ")+". Export the current record in Extended format to preserve them."]:[];
}
