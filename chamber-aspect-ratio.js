/** Native acoustic chamber aspect ratio, not a cabinet fit promise.
 * AR = depth / diameter of the equivalent circular cross-section.
 * Native Vc#/Vrc are litres; Vtc is cm³. Throat depth is Vtc/Atc,
 * no independent Ltc is invented. All edits write the existing native
 * dimension only for AR edits; locked-volume edits update both native values.
 * A synthetic ratio is never stored in record state. */
const positive=n=>Number.isFinite(n)&&n>0;
export const chamberVolumeKey=k=>k==="Lrc"?"Vrc":k==="Atc"?"Vtc":/^Lc[1-9]$/.test(k)?"Vc"+k.slice(2):null;
export function nativeChamberSize(key,values={}){
 const volumeKey=chamberVolumeKey(key);if(!volumeKey)return null;
 const volume=values[volumeKey]*(volumeKey==="Vtc"?1:1000),dimension=values[key];
 if(!positive(volume)||!positive(dimension))return null;
 const depth=key==="Atc"?volume/dimension:dimension,area=volume/depth;
 const diameter=2*Math.sqrt(area/Math.PI),ratio=depth/diameter;
 return [depth,area,diameter,ratio].every(positive)?{volumeKey,volume,dimension,depth,area,diameter,ratio}:null;
}
export function chamberDimensionFromRatio(key,values,ratio){
 const g=nativeChamberSize(key,values);if(!g||!positive(ratio))return null;
 // Stable algebraic inversion preserving the volume exactly.
 const depth=Math.cbrt((4*g.volume/Math.PI)*ratio*ratio);
 const dimension=key==="Atc"?g.volume/depth:depth;
 return positive(dimension)?dimension:null;
}
export function chamberRatioBounds(key,values,spec={}){
 const g=nativeChamberSize(key,values);if(!g)return null;
 let nativeMin=positive(spec.min)?spec.min:.0001,nativeMax=positive(spec.max)?spec.max:1e7;
 // Respect the native driver-offset and chamber-lining domains before
 // offering a ratio slider limit. Other model constraints are checked by
 // the exact native field validator on each edit.
 if(/^Lc[12]$/.test(key)&&positive(values["Lo"+key.slice(2)]))nativeMin=Math.max(nativeMin,values["Lo"+key.slice(2)]);
 if(key==="Lrc"&&values.rear_kind==="lined"&&positive(values.Tal)){
   const t=values.Tal,epsilon=Math.max(1e-9,t*1e-9);
   nativeMin=Math.max(nativeMin,t+epsilon);
   nativeMax=Math.min(nativeMax,g.volume/(Math.PI*(t+epsilon)**2));
 }
 if(nativeMax<nativeMin)return null;
 const ratioAt=n=>nativeChamberSize(key,{...values,[key]:n})?.ratio;
 const a=ratioAt(nativeMin),b=ratioAt(nativeMax);
 return positive(a)&&positive(b)?{min:Math.min(a,b),max:Math.max(a,b),nativeMin,nativeMax}:null;
}
export function chamberRatioEdit(key,values,ratio,spec={},validate=()=> ""){
 const bounds=chamberRatioBounds(key,values,spec);
 const geometry=nativeChamberSize(key,values);
 if(!bounds||!geometry||!positive(ratio))return {error:"Enter a positive chamber aspect ratio."};
 if(Object.is(ratio,geometry.ratio))return {value:geometry.dimension};
 let value=chamberDimensionFromRatio(key,values,ratio);
 if(value==null)return {error:"Enter a valid chamber aspect ratio."};
 // Floating-point inversion can differ by a few ULPs exactly at a boundary.
 const tolerance=Math.max(1,Math.abs(value))*1e-11;
 if(value<bounds.nativeMin&&bounds.nativeMin-value<=tolerance)value=bounds.nativeMin;
 if(value>bounds.nativeMax&&value-bounds.nativeMax<=tolerance)value=bounds.nativeMax;
 if(value<bounds.nativeMin||value>bounds.nativeMax)return {error:"This ratio would place "+key+" outside its supported range."};
 const error=validate(value);return error?{error}:{value};
}

// Inverse of chamberVolumeKey, used for a single atomic native field pair.
export const chamberDimensionKey=k=>k==="Vrc"?"Lrc":k==="Vtc"?"Atc":/^Vc[1-9]$/.test(k)?"Lc"+k.slice(2):null;
export function chamberVolumeResize(volumeKey,values,volume,spec={},validate=()=>"",fallback=null){
 const key=chamberDimensionKey(volumeKey);
 if(!key||!positive(volume))return {error:"Enter a positive chamber volume; disable the entire chamber separately."};
 const g=nativeChamberSize(key,values)||nativeChamberSize(key,fallback||{});
 if(!g)return {error:"Enable the chamber with valid dimensions before locking its aspect ratio."};
 if(Object.is(volume,values[volumeKey])&&nativeChamberSize(key,values))return {values:{[volumeKey]:volume,[key]:values[key]},key};
 const next={...values,[volumeKey]:volume};
 // Holding AR implies all linear dimensions scale by V^(1/3).
 // The throat native field is area, so scales by V^(2/3).
 const scale=Math.cbrt((volume*(volumeKey==="Vtc"?1:1000))/g.volume);
 let dimension=g.dimension*(key==="Atc"?scale*scale:scale);
 if(!positive(dimension))return {error:"The requested volume produces an invalid chamber dimension."};
 const supported=chamberRatioBounds(key,{...next,[key]:dimension},spec);
 if(!supported)return {error:"This volume cannot preserve the chamber aspect ratio within native dimension and clearance limits."};
 const tolerance=Math.max(1,Math.abs(dimension))*1e-11;
 if(dimension<supported.nativeMin&&supported.nativeMin-dimension<=tolerance)dimension=supported.nativeMin;
 if(dimension>supported.nativeMax&&dimension-supported.nativeMax<=tolerance)dimension=supported.nativeMax;
 if(dimension<supported.nativeMin||dimension>supported.nativeMax)return {error:"This volume cannot preserve the chamber aspect ratio within "+key+" limits."};
 next[key]=dimension;
 const error=validate(next);
 return error?{error}:{key,values:{[volumeKey]:volume,[key]:dimension}};
}
