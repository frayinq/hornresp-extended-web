/** Hornresp arrangement state; each row represents one acoustic mounting location. */
const coLocated = new Set(["serial","serial-rear","offset","stubbed","compound","paraflex","ripole",
  "sealed","infinite_baffle","unbaffled","flat_baffle","h_frame","u_frame","stock-box"]);
export const isIndependentTapModel = (template) => template?.mode === "tapped";
export function arrangementAvailable(template) {
  return template?.driverArrangement !== false &&
    (isIndependentTapModel(template) || template?.driverArrangement === true || coLocated.has(template?.mode));
}
export function fittedTapPair(pair,count) {
  const toInt=(v,fallback)=>Number.isSafeInteger(Number(v)) ? Number(v) : fallback;
  const b=Math.max(3,Math.min(count,toInt(pair?.[1],3)));
  const a=Math.max(2,Math.min(b-1,toInt(pair?.[0],2)));
  return [a,b];
}
export function canShareMountChambers(arrangement) {
  const {wiring, rows}=arrangement;
  const first=rows[0];
  return Boolean(first?.taps && rows.every(row=>row.taps?.[0]===first.taps[0] &&
    row.taps?.[1]===first.taps[1] && row.mount===first.mount &&
    (row.mount!=="isobaric" || (row.coilWiring||wiring)===(first.coilWiring||wiring))));
}
export function readArrangement(state,tapCount=0) {
  const provided=state.drivers;
  const records=Array.isArray(provided?.rows) && provided.rows.length ?
    provided.rows : [{mount:"single"}];
  const pair=tapCount>=3 ? fittedTapPair(records[0]?.taps || state.taps,tapCount) : null;
  const config={
    wiring:provided?.wiring==="series" ? "series" : "parallel",
    rows:records.map(record=>({
      mount:record?.mount==="isobaric" ? "isobaric" : "single",
      ...(record?.mount==="isobaric" && ["series","parallel"].includes(record.coilWiring)
        ? {coilWiring:record.coilWiring} : {}),
      ...(pair ? {taps:fittedTapPair(record?.taps || pair,tapCount)} : {})
    }))
  };
  if(provided?.sharedChambers===true && canShareMountChambers(config)) config.sharedChambers=true;
  return config;
}
export function writeArrangement(state,arrangement,tapCount=0) {
  const normalized=readArrangement({taps:state.taps,drivers:arrangement},tapCount);
  if(tapCount>=3) state.taps=[...normalized.rows[0].taps];
  if(normalized.rows.length===1 && normalized.rows[0].mount==="single") delete state.drivers;
  else state.drivers=normalized;
  return normalized;
}
export function writeLeadTapPair(state,pair,tapCount) {
  const arrangement=readArrangement(state,tapCount);
  arrangement.rows[0].taps=fittedTapPair(pair,tapCount);
  return writeArrangement(state,arrangement,tapCount);
}
export function physicalDriverCount(arrangement) {
  return arrangement.rows.reduce((n,row)=>n+(row.mount==="isobaric" ? 2 : 1),0);
}
