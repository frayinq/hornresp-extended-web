/** Spring-centred relative sliders. Positions are -1 (one third) to +1 (triple).
 *  Geometry units are displayed units here; the editor converts back to native units.
 */
const clamp=(n,lo,hi)=>Math.min(Math.max(n,lo),hi);
// Escape zero using 50 cm / 100 cm² / 50 L, independent of
// the display unit (50 litres for a throat chamber stored natively in cm³).
export function sliderZeroStep(nativeUnit,factor=1,step=1){
  const u=String(nativeUnit||"").toLowerCase().replace(/[\s^]/g,"").replaceAll("³","3").replaceAll("²","2");
  const seed=({cm:50,cm2:100,sqcm:100,mm:500,l:50,litres:50,liters:50,litre:50,liter:50,dm3:50,cm3:50000,cc:50000})[u];
  return (seed??(Number(step)>0?Number(step):1))*factor;
}

export function relativeSliderValue(base,position,{min=-Infinity,max=Infinity,integer=false,imperial=false,zeroStep=1,normalStep=0}={}){
  const t=clamp(position,-1,1);
  if(!Number.isFinite(base)||!Number.isFinite(t))return base;
  if(t===0)return base;
  // Compress the affected half of the gesture when a physical bound is
  // nearer than the normal one-third/triple endpoint. Clamping the old
  // curve instead makes the thumb snap to the end before the pointer arrives.
  const direction=Math.sign(t),fraction=Math.abs(t);
  const zeroZone=Math.abs(zeroStep||1)*.01;
  let target=base===0?direction*Math.abs(zeroStep||1):direction<0&&min===0&&base>0&&base<=zeroZone?0:base*3**direction;
  // The old zero escape seed is meaningful for geometry but 0.00112×3 is
  // not. Extend that seed continuously into the near-zero positive range.
  if(normalStep>0&&direction>0&&base>0)target=Math.max(target,Math.abs(zeroStep||normalStep),normalStep*10);
  const end=clamp(target,min,max);
  // A linear departure at tiny values prevents the first half of the
  // gesture being consumed by microscopic exponential increments.
  const continuous=base!==0&&end!==0&&Math.sign(base)===Math.sign(end)&&!(normalStep>0&&direction>0&&Math.abs(base)<normalStep)
    ? base*(end/base)**fraction : base+(end-base)*fraction;
  let value=fraction===1?end:continuous;
  // Keep exact one-third/triple at the ends. Intermediate ticks remain tidy, even
  // when a very small geometry would otherwise round to zero.
  if(integer)value=Math.round(value);
  else if(Math.abs(t)<1){
    const magnitude=Math.abs(base)||Math.abs(zeroStep)||1;
    const places=Math.min(12,Math.max(imperial?1:0,magnitude<2?Math.ceil(-Math.log10(magnitude))+1:0));
    value=Number(value.toFixed(places));
    if(base!==0&&value===0)value=Number(continuous.toPrecision(12));
  }
  // Display rounding must not send the underlying value to a real bound
  // while the pointer is still inside the track.
  if(fraction<1 && end!==base){
    if(end===max&&value>=max)value=integer?Math.max(base,Math.ceil(max)-1):continuous;
    if(end===min&&value<=min)value=integer?Math.min(base,Math.floor(min)+1):continuous;
  }
  if(fraction===1&&(end===min||end===max))return end;
  if(!Number.isFinite(value))value=Math.sign(value)>0?max:min;
  return clamp(Number(value.toPrecision(14)),min,max);
}

export function fineSliderValue(base,ticks,{min=-Infinity,max=Infinity,integer=false,fineStep=.1}={}){
  const value=base+ticks*(integer?1:fineStep);
  return clamp(Number((integer?Math.round(value):value).toPrecision(14)),min,max);
}

export function sliderPosition(clientX,left,width){
  // Thumb centre reaches the physical track ends, not the element's padding.
  return clamp(2*(clientX-left)/Math.max(1,width)-1,-1,1);
}

// While held, add a clean delta without snapping the current value to a grid.
// Use familiar 1/2/5 magnitude bands to keep the rate readable as it accelerates.
export function heldEdgeIncrement(value,{integer=false,zeroStep=1,normalStep=0}={}){
  const magnitude=Math.abs(value)||Math.abs(zeroStep)||1;
  const desired=Math.max(1e-12,magnitude*.05);
  const power=10**Math.floor(Math.log10(desired)+1e-12);
  const fraction=desired/power;
  const delta=(fraction>=5?5:fraction>=2?2:1)*power;
  return integer?Math.max(1,Math.round(delta)):Math.max(normalStep,delta);
}
export function heldEdgeTick(value,direction,{min=-Infinity,max=Infinity,integer=false,zeroStep=1,normalStep=0}={}){
  if(!Number.isFinite(value)||!direction||value===0)return value;
  const delta=heldEdgeIncrement(value,{integer,zeroStep,normalStep});
  // The original relative gesture scales magnitude. Do not cross zero on a
  // shrinking hold unless zero is the actual allowed limit.
  const magnitude=Math.max(0,Math.abs(value)+Math.sign(direction)*delta);
  const proposed=Math.sign(value)*magnitude;
  if(!Number.isFinite(proposed))return value;
  return clamp(Number((integer?Math.round(proposed):proposed).toPrecision(14)),min,max);
}

// The resting thumb is centred normally, but stays at a real bound.
export function sliderLimitPosition(value,{min=-Infinity,max=Infinity}={}){
  if(Number.isFinite(min)&&value<=min+1e-12*Math.max(1,Math.abs(min)))return -1;
  if(Number.isFinite(max)&&value>=max-1e-12*Math.max(1,Math.abs(max)))return 1;
  return 0;
}
/** Rest in the middle unless a bound lies within the normal scaling window.
 * The logarithmic position indicates the actual remaining travel; a narrow
 * range uses its entire track, so approaching either limit is continuous.
 */
export function sliderRestPosition(value,options={}){
  const {min=-Infinity,max=Infinity,zeroStep=1}=options;
  const limit=sliderLimitPosition(value,options);
  if(limit||!Number.isFinite(value)||value<=0)return limit;
  if(min>0&&Number.isFinite(max)&&max>min&&max/min<9)
    return clamp(2*Math.log(value/min)/Math.log(max/min)-1,-1,1);
  const zone=Math.abs(zeroStep||1)*.01;
  if(min===0&&max>0&&max<=zone*3)
    return clamp(2*value/max-1,-1,1);
  if(min===0&&value<=zone)return clamp(value/zone-1,-1,0);
  if(min>0&&value<min*3)return clamp(Math.log(value/min)/Math.log(3)-1,-1,0);
  if(max>0&&Number.isFinite(max)&&value>max/3)return clamp(1-Math.log(max/value)/Math.log(3),0,1);
  return 0;
}
export function sliderGesturePosition(rest,displacement){
  const visual=clamp(rest+displacement,-1,1),delta=visual-rest;
  const span=delta>0?1-rest:rest+1;
  return {visual,relative:span>0?delta/span:0};
}
