// Display aliases for independent path groups. They describe the same local
// station numbers used by the editor, not new solver stations or field keys.
const ph={mainClosed:"H1",mainBetween:"H23",mainMouth:"H4",loopClosed:"H5",loopMiddle:"H6",loopExit:"H7"};
export function pathScope(template,group){
  if(template?.mode==="paraflex")return ph[group]||"";
  if(template?.mode==="compound")return group==="front"?"F":group==="rear"?"R":"";
  if(template?.mode==="stubbed")return group==="main"?"M":group==="stub"?"B":"";
  return "";
}
export function stationControlLabel(scope,index){return (scope?scope+":":"")+"S"+index;}
export function pathHeading(template,group,label){
  const scope=pathScope(template,group);
  return scope?scope+" · "+label:label;
}
