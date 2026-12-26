// Guide the Experimental cabinet's illustrative routing, not the solver's
// port end correction, acoustic parameters or a build-ready cabinet.
export const DEFAULT_PORT_ROUTING=Object.freeze({mouthClearance:1.5,bendRun:1});
export const LEGACY_PORT_ROUTING=DEFAULT_PORT_ROUTING;
const range=(value,min,max,def)=>Number.isFinite(Number(value))&&value!==null&&String(value).trim()!==""?Math.min(max,Math.max(min,Number(value))):def;
export function normalizePortRouting(value={}){
 return {mouthClearance:range(value?.mouthClearance,.5,3,DEFAULT_PORT_ROUTING.mouthClearance),
   bendRun:range(value?.bendRun,1,3,DEFAULT_PORT_ROUTING.bendRun)};
}

// v1 stored both values even when only bend spacing changed. An old .75
// cannot be distinguished from the retired default; migrate that exact
// value once. Other legacy/custom values and explicit v2 .75 are retained.
export function restorePortRouting(current,legacy){
 if(current&&typeof current==='object')return normalizePortRouting(current);
 if(legacy&&typeof legacy==='object')return normalizePortRouting({...legacy,mouthClearance:Number(legacy.mouthClearance)===.75?DEFAULT_PORT_ROUTING.mouthClearance:legacy.mouthClearance});
 return normalizePortRouting();
}
