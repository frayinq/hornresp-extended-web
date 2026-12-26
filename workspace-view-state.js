/** View context is separate from the user's saved record and preferences. */
export const WORKSPACE_VIEW_IDLE_MS=30*60*1000;
const VIEWS=['driver','enclosure','signal'];
const scroll=value=>Number.isFinite(value)?Math.max(0,value):0;
export function normalizeInspectorView(value){
  return {view:VIEWS.includes(value?.view)?value.view:'driver',scroll:Object.fromEntries(VIEWS.map(k=>[k,scroll(value?.scroll?.[k])]))};
}
export function resolveWorkspaceView(value,{activeId,now=Date.now(),reload=false,discarded=false}={}){
  const empty={inspector:normalizeInspectorView(null),graphs:0,page:0};
  if(!value||value.activeId!==activeId||!Number.isFinite(value.lastActive))return empty;
  const recent=now>=value.lastActive&&now-value.lastActive<=WORKSPACE_VIEW_IDLE_MS;
  if(!recent&&(!reload||discarded))return empty;
  return {inspector:normalizeInspectorView(value.inspector),graphs:scroll(value.graphs),page:scroll(value.page)};
}
