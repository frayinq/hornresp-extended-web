/** Group delay in ms from the actual unwrapped acoustic phase, not from SPL.
 * τg = −dφ/dω = −(1000 / 360) dφdeg/dfHz.
 *
 * The native logarithmic frequency grid is not uniformly spaced in Hz.
 * Estimate the derivative of the local quadratic interpolant, using weighted
 * secants at interior samples and one-sided estimates at either edge. Never
 * bridge a missing phase sample or a non-increasing/invalid frequency.
 */
export const GROUP_DELAY_PANEL = 'group-delay';
const finite = Number.isFinite;
const delayScale = -1000 / 360;

export function groupDelayMs(freq, phase) {
  if (!Array.isArray(freq) || !Array.isArray(phase) || freq.length !== phase.length)
    return [];
  const out = Array(freq.length).fill(null);
  const valid = i => finite(freq[i]) && freq[i] > 0 && finite(phase[i]);
  const secant = (a,b) => (phase[b] - phase[a]) / (freq[b] - freq[a]);
  const set = (i,slope) => {
    const value = delayScale * slope;
    out[i] = finite(value) ? (value === 0 ? 0 : value) : null;
  };
  let i=0;
  while(i<freq.length) {
    if(!valid(i)){i++;continue;}
    const first=i;
    while(i+1<freq.length && valid(i+1) && freq[i+1]>freq[i]) i++;
    const last=i;
    i++;
    if(first===last) continue;
    if(last===first+1) {
      const slope=secant(first,last);
      set(first,slope);set(last,slope);
      continue;
    }
    // A second-order one-sided derivative of the same quadratic interpolant.
    const left=freq[first+1]-freq[first], next=freq[first+2]-freq[first+1];
    const leftSlope=secant(first,first+1), nextSlope=secant(first+1,first+2);
    set(first,leftSlope-left/(left+next)*(nextSlope-leftSlope));
    for(let j=first+1;j<last;j++) {
      const hL=freq[j]-freq[j-1], hR=freq[j+1]-freq[j];
      set(j,(hR*secant(j-1,j)+hL*secant(j,j+1))/(hL+hR));
    }
    const prev=freq[last-1]-freq[last-2],right=freq[last]-freq[last-1];
    const prevSlope=secant(last-2,last-1),rightSlope=secant(last-1,last);
    set(last,rightSlope+right/(prev+right)*(rightSlope-prevSlope));
  }
  return out;
}

/** Create an independently toggleable group-delay panel from native solver
 * results, before comparison interpolation. Preserve the native output label
 * and reference speed; both phase and group delay exclude common 1m flight.
 */
export function updateGroupDelay(result) {
  if (!result?.charts) return result;
  const freq=result.freq??[];
  result.charts[GROUP_DELAY_PANEL]=(result.charts.phase??[])
    .filter(t=>t?.unit==='deg'&&Array.isArray(t.values)&&t.values.length===freq.length)
    .map((t,n)=>({
      id:n===0?'acoustic-group-delay':`acoustic-group-delay-${n+1}`,
      label:t.label||'Selected output',
      unit:'ms',
      values:groupDelayMs(freq,t.values),
      phaseSpeed:t.phaseSpeed,
      defaultVisible:t.defaultVisible!==false
    }))
    .filter(t=>t.values.some(finite));
  return result;
}

/** Add common propagation time to an existing trace without changing the
 * reference data. A distance of 1m matches the acoustic phase flight toggle.
 */
export function groupDelayWithFlight(trace,distanceM=1) {
  const speed=finite(trace.phaseSpeed)&&trace.phaseSpeed>0?trace.phaseSpeed:344;
  const shift=1000*distanceM/speed;
  return {...trace,values:trace.values.map(x=>finite(x)?x+shift:null),...(Array.isArray(trace.nativeGroupDelay)?{nativeGroupDelay:trace.nativeGroupDelay.map(([f,v])=>[f,finite(v)?v+shift:null])}:{})};
}
