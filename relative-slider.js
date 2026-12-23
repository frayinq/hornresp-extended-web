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

export function relativeSliderValue(base,position,{min=-Infinity,max=Infinity,integer=false,imperial=false,zeroStep=1}={}){
  const t=clamp(position,-1,1);
  if(!Number.isFinite(base)||!Number.isFinite(t))return base;
  if(t===0)return base;
  let value=base===0?t*Math.abs(zeroStep||1):base*3**t;
  // Keep exact one-third/triple at the ends. Intermediate ticks remain tidy, even
  // when a very small geometry would otherwise round to zero.
  if(integer)value=Math.round(value);
  else if(Math.abs(t)<1){
    const magnitude=Math.abs(base)||Math.abs(zeroStep)||1;
    const places=Math.min(12,Math.max(imperial?1:0,magnitude<2?Math.ceil(-Math.log10(magnitude))+1:0));
    value=Number(value.toFixed(places));
    if(base!==0&&value===0)value=Number((base*3**t).toPrecision(12));
  }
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

// Continue a single drag at the track edge. The dwell avoids changing a quick
// click at an endpoint; an elapsed-time baseline avoids rounding drift.
export function heldEdgeValue(base,direction,elapsedMs,{min=-Infinity,max=Infinity,integer=false}={}){
  const elapsed=Math.max(0,elapsedMs-250);
  if(!Number.isFinite(base)||!Number.isFinite(elapsed)||!direction||elapsed===0)return base;
  const next=base*3**(Math.sign(direction)*elapsed/1500);
  if(!Number.isFinite(next))return Number.isFinite(max)&&next>0?max:Number.isFinite(min)&&next<0?min:base;
  const value=integer?Math.round(next):Number(next.toPrecision(12));
  return clamp(value,min,max);
}
