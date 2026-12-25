/** Resistive-load estimates only; the acoustic solver still uses Z(f). */
const standardLoads=[0.25,0.5,1,1.5,2,3,4,6,8,12,16,24,32,48,64,96,128];
const positive=n=>Number.isFinite(n)&&n>0;
export function estimateNominal(re,minimum) {
  if(!positive(re)&&!positive(minimum)) return null;
  if(!positive(minimum)) return standardLoads.find(n=>n>=re)??re;
  // Round down to a familiar rating with roughly 20% headroom above the
  // measured minimum. Re caps the estimate if the sweep is zoomed onto a
  // peak and has missed the driver's usual low-impedance region.
  const ceiling=Math.min(minimum/.8,positive(re)?re/.64:Infinity);
  return standardLoads.findLast(n=>n<=ceiling*(1+1e-12))??minimum;
}
export function resistiveWatts(voltage,load,sourceResistance=0) {
  if(!positive(load)||!Number.isFinite(voltage)||voltage<0
    ||!Number.isFinite(sourceResistance)||sourceResistance<0) return null;
  const amps=voltage/(load+sourceResistance);
  return amps*amps*load;
}
export function ampPowerEstimate(values={},drivers,nominalOverride,combinedMinimum) {
  const re=values.Re;
  const branches=(drivers?.rows||[]).map(m=>m.mount==="isobaric"
    ?((m.coilWiring??drivers.wiring)==="series"?2:.5):1);
  const multiplier=!branches.length?1:(drivers.wiring==="series"
    ? branches.reduce((a,b)=>a+b,0)
    : 1/branches.reduce((a,b)=>a+1/b,0));
  const suggested=estimateNominal(re,positive(combinedMinimum)?combinedMinimum/multiplier:null);
  const resistance=positive(re)?re*multiplier:null;
  const autoNominal=suggested===null?null:suggested*multiplier;
  const nominal=positive(nominalOverride)?nominalOverride:autoNominal;
  return {
    resistance,nominal,autoNominal,
    reWatts:resistiveWatts(values.Eg,resistance,values.Rg??0),
    nominalWatts:resistiveWatts(values.Eg,nominal,values.Rg??0)
  };
}

/** Amplifier rating is a resistive reference independent of the simulated load.
 * Keep Eg as the canonical RMS drive for the solver and stock file exports. */
export function voltageFromRating(watts,ohms) {
  if(!positive(watts)||!positive(ohms))return null;
  const voltage=Math.sqrt(watts)*Math.sqrt(ohms);
  return Number.isFinite(voltage)&&voltage>=.01?voltage:null;
}
export function ratingFromVoltage(voltage,ohms) {
  if(!positive(voltage)||!positive(ohms))return null;
  const watts=(voltage/Math.sqrt(ohms))**2;
  return positive(watts)?watts:null;
}
export function cleanDriveInput(input) {
  if(!input||!["voltage","power"].includes(input.mode)||!positive(input.loadOhms))return null;
  return {mode:input.mode,loadOhms:input.loadOhms};
}
export function driveInputFor(record) {
  return cleanDriveInput(record?.driveInput)??{mode:"voltage",loadOhms:positive(record?.nominalLoadOhms)?record.nominalLoadOhms:4};
}
