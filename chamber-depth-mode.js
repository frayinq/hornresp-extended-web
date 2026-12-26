/** Auto-depth is recorded with the design; manual/ratio is the saved editor preference. */
export const supportsChamberDepthMode=model=>chamberModeKeys(model).length>0;
export const supportsAutoDepth=record=>record?.id==="bp6s";
export const depthMode=(record,ratio)=>supportsAutoDepth(record)&&record.autoDepth===true?"auto":ratio?"ratio":"manual";
export function depthModes(record){
  return [["manual","Manual depth"],["ratio","Aspect ratio"],...(supportsAutoDepth(record)?[["auto","Auto depth"]]:[])];
}
export function changeDepthMode(record,ratio,mode){
  if(!depthModes(record).some(([value])=>value===mode))return null;
  const autoDepth=mode==="auto";
  return {autoDepth,ratio:autoDepth?!!ratio:mode==="ratio",autoChanged:autoDepth!==(supportsAutoDepth(record)&&record.autoDepth===true)};
}

// Local modes are presentation metadata attached to the native dimension
// key. No computed AR is stored. Retain the old global preference only as
// a default for older records that have no local mode yet.
const {chamberVolumeKey}=await import(new URL("./chamber-aspect-ratio.js"+new URL(import.meta.url).search,import.meta.url));
export function chamberModeKeys(model){
 const keys=new Set((model?.params??[]).map(p=>p.key));
 return [...keys].filter(k=>{const volume=chamberVolumeKey(k);return volume&&keys.has(volume);});
}
export function cleanChamberDepthModes(model,modes,legacyRatio=false){
 legacyRatio=legacyRatio&&model?.family==="direct";
 const keys=chamberModeKeys(model);
 if(!keys.length)return undefined;
 const valid=modes&&typeof modes==="object"&&!Array.isArray(modes)&&keys.some(k=>modes[k]==="manual"||modes[k]==="ratio");
 if(!valid&&!legacyRatio)return undefined;
 return Object.fromEntries(keys.map(k=>[k,modes?.[k]==="ratio"||modes?.[k]==="manual"?modes[k]:legacyRatio?"ratio":"manual"]));
}
export const chamberDepthMode=(record,key,legacyRatio=false)=>record?.chamberDepthModes?.[key]==="ratio"?"ratio":record?.chamberDepthModes?.[key]==="manual"?"manual":legacyRatio?"ratio":"manual";
export const chamberRatioLocked=(record,key,legacyRatio=false)=>!(supportsAutoDepth(record)&&record.autoDepth===true&&/^Lc[12]$/.test(key))&&chamberDepthMode(record,key,legacyRatio)==="ratio";
export function setChamberDepthMode(record,model,key,mode,legacyRatio=false){
 legacyRatio=legacyRatio&&model?.family==="direct";
 if(!chamberModeKeys(model).includes(key)||!["manual","ratio"].includes(mode)||supportsAutoDepth(record)&&record.autoDepth===true&&/^Lc[12]$/.test(key))return false;
 record.chamberDepthModes={...Object.fromEntries(chamberModeKeys(model).map(k=>[k,chamberDepthMode(record,k,legacyRatio)])),[key]:mode};
 return true;
}
export function previewLockedChambers(record,model,legacyRatio=false){
 if(record.autoDepth)return [];
 legacyRatio=legacyRatio&&model?.family==="direct";
 return chamberModeKeys(model).filter(k=>chamberRatioLocked(record,k,legacyRatio)).map(k=>k==="Lrc"?"rearchamber":k==="Atc"?"throatchamber":"chamber"+k.slice(2));
}
