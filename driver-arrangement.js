/** Preserve physical driver mounts and wiring without silently flattening them. */
export function cleanDriverArrangement(arrangement, {tapped=false, taps, segmentCount}={}) {
  if (arrangement === undefined) return {taps};
  if (!arrangement || typeof arrangement !== 'object' || Array.isArray(arrangement)
      || !['series','parallel'].includes(arrangement.wiring)
      || !Array.isArray(arrangement.rows) || arrangement.rows.length<1) {
    throw new Error('Driver arrangement needs Series or Parallel wiring and at least one mount.');
  }
  if(arrangement.sharedChambers!==undefined && typeof arrangement.sharedChambers!=='boolean')
    throw new Error('Shared chambers must be enabled or disabled.');
  if(arrangement.sharedChambers && !tapped)
    throw new Error('The shared chamber option is only available on tapped horns.');
  const rows=arrangement.rows.map((r,i)=>{
    if (!r || typeof r !== 'object' || !['single','isobaric'].includes(r.mount))
      throw new Error('Choose a single driver or an isobaric pair for mount '+(i+1)+'.');
    const row={mount:r.mount};
    if(r.coilWiring!==undefined){
      if(r.mount!=='isobaric'||!['series','parallel'].includes(r.coilWiring))
        throw new Error('Choose Series or Parallel for the coils of an isobaric pair.');
      row.coilWiring=r.coilWiring;
    }
    if (!tapped) {
      if (r.taps !== undefined) throw new Error('Custom driver taps are only available on tapped horns.');
      return row;
    }
    const p=r.taps===undefined?taps:r.taps;
    if (!Array.isArray(p) || p.length!==2 || !p.every(Number.isInteger)
        || !Number.isInteger(segmentCount) || p[0]<2 || p[1]>segmentCount || p[0]>=p[1]) {
      throw new Error('Mount '+(i+1)+' needs two different internal tap stations, in path order (S2–S'+segmentCount+').');
    }
    return {...row,taps:[...p]};
  });
  const innerWiring=r=>r.mount==='isobaric'?(r.coilWiring??arrangement.wiring):null;
  if(!tapped||arrangement.sharedChambers){
    const first=rows[0];
    if(rows.some(r=>r.mount!==first.mount||innerWiring(r)!==innerWiring(first)))
      throw new Error('Co-located mounts must use the same driver type and pair wiring.');
    if(tapped&&rows.some(r=>r.taps[0]!==first.taps[0]||r.taps[1]!==first.taps[1]))
      throw new Error('Shared chambers require the same tap positions for every mount.');
  }
  const first=tapped?rows[0].taps:taps;
  // Preserve legacy representation and interchange for a lone ordinary driver.
  return rows.length===1 && rows[0].mount==='single' ? {taps:first} :
    {taps:first,drivers:{wiring:arrangement.wiring,rows,...(arrangement.sharedChambers?{sharedChambers:true}:{})}};
}
