/** Select the schematic preview using the same settings as the record model.
 * Native wizard state is passed through unchanged; no invented cabinet data.
 */
const moduleUrl=path=>new URL(path+new URL(import.meta.url).search,import.meta.url);
const [{renderCabinetPreview},{renderSchematic}]=await Promise.all([
  import(moduleUrl("./cabinet-preview.js")),import(moduleUrl("./visuals.js"))
]);
const NS="http://www.w3.org/2000/svg";
export function renderWizardCabinetPreview(template,state,units="metric",{experimental=false,autoLayout=false,compactCabinet=false,compactRouting=compactCabinet,acousticView=false,preferLabyrinthPorts=true}={}){
  if(!experimental)return renderCabinetPreview(template,state);
  const preview=document.createElement("div");
  renderSchematic(preview,state,template,units,{
    autoLayout:autoLayout&&!state?.autoDepth,autoDepth:!!state?.autoDepth,compactCabinet,compactRouting,acousticView:acousticView&&template.family!=="direct",freeLayout:acousticView&&template.family==="direct",compactFallback:!acousticView,optimizeSeriesRail:autoLayout&&!state?.autoDepth,preferDriverDistance:true,preferLabyrinthPorts,preferInternalPorts:compactRouting&&!state?.autoDepth
  });
  const model=preview.querySelector("svg.hr-schematic-svg");
  if(!model)return preview;
  // Reuse the actual model, including its class names and station/driver
  // artwork; the draft dimensions aren't a final cabinet-fit verification.
  // Keep the renderer's precise non-fit warning visible when present. Generic
  // estimates/notes remain accessible without duplicating explanatory copy.
  const noteNodes=[...preview.querySelectorAll(".hr-schematic-fit-warning,.hr-schematic-model-note")];
  const fitWarnings=noteNodes.filter(n=>/^No clear 2D fit[.:]/.test(n.textContent||""));
  const notes=noteNodes.map(n=>n.dataset?.summary||n.textContent);
  const desc=document.createElementNS(NS,"desc");
  desc.textContent=["Wizard draft preview; dimensions and driver data are editable after creating the record.",
    ...notes].join(" ");
  model.append(desc);
  model.setAttribute("aria-label",(model.getAttribute("aria-label")||template.label||template.id)+" · Wizard draft preview");
  const figure=document.createElement("figure");
  figure.className="hr-wizard-experimental-preview hr-system-schematic";
  figure.dataset.enclosure=template.id;
  figure.dataset.modelView="geometry";
  const details=preview.querySelector(".hr-schematic-fit-details");
  figure.append(model,...(details?[details]:fitWarnings));
  return figure;
}
