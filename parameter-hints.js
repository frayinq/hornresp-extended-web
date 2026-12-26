/** Hover help is optional. Keep only facts not already supplied by the field,
 * its units, bounds or enclosing group. Do not truncate technical cautions.
 */
const plain=s=>String(s??"").replace(/\s+/g," ").trim();
const canonical=s=>plain(s).toLowerCase().replace(/[.?!]+$/,"");
export function conciseParameterHint(label,tip){
  let text=plain(tip);
  if(!text)return "";
  const name=canonical(label);
  const t=canonical(text);
  if([name,"adjust "+name,"enter "+name,"enable or disable "+name].includes(t))return "";
  // The enclosure group and parameter label are already visible.
  text=text.replace(/^(?:Chamber|Port) \d+\. /i,"");
  const replacements=[
    [/^Volume of chamber \d+\.$/i,"Chamber volume."],
    [/^Depth of chamber \d+\.$/i,"Acoustic chamber depth."],
    [/^Cross-sectional area of port \d+\.$/i,"Port area."],
    [/^Physical length of port \d+, before end correction\.$/i,"Length before end correction."],
    [/^Driver acoustic offset along chamber \d+\. Must not exceed its depth\.$/i,"Driver offset cannot exceed chamber depth."],
    [/^Port quality factor\..*$/i,"Port damping Qp. Lower = more loss; 0 = native lossless; default 80. Not nonlinear compression."],
    [/^Total end correction as a multiple of the equivalent circular diameter.*$/i,"K × equivalent duct diameter. 0 = none; −1 = native Hornresp; 0.732 = one flanged end (default)."],
    [/^Radiation boundary condition, multiple of π steradians\..*$/i,"Radiation solid angle (π steradians)."],
    [/^Which outlet\(s\) to use for the power response.*$/i,"Outlet used for power response; velocity traces remain per station."],
    [/^Physical distance between the radiating outlets for combined power\.$/i,"Outlet spacing for combined output."],
    [/^Select the rear chamber termination\..*$/i,""],
    [/^Change this open record to a native enclosure model\..*$/i,"Keeps compatible driver and enclosure settings. Undo restores the previous model."],
    [/^Number of physical segments in this path\..*$/i,"Driver and branch connections must remain on a junction."],
    [/^Length along the acoustic path between the two stations\.$/i,""],
    [/^Start area of this path\.$/i,""],
    [/^Terminal cross-sectional area of this path\.$/i,""],
    [/^Shape parameter used by this flare\.$/i,""],
    [/^Changes all lengths proportionally within this full path\.$/i,"Scales all segment lengths proportionally."],
    [/^Uses one native flare law across the selected lengths\..*$/i,"Applies one flare across the range and removes internal steps."],
    [/^Load in ohms\. Auto uses the impedance curve.*$/i,"Auto uses minimum impedance and Re. Override with nominal load; simulation unchanged."],
  ];
  for(const [pattern,replacement] of replacements)if(pattern.test(text)){text=text.replace(pattern,replacement);break;}
  // If a plain-language label already names the brief description, omit it.
  if(!text||canonical(text)===name)return "";
  if(/^(volume|area|depth|length)$/i.test(label)&&/^(chamber volume|acoustic chamber depth|port area)$/i.test(canonical(text)))return "";
  return text;
}

/** Internal stations already identify a single shared area by their S label. */
export function serialAreaHint(upstream,downstream,steps){
  if(steps)return upstream===downstream?"Step sets the downstream area.":"Step sets "+downstream+".";
  return upstream===downstream?"":"Also sets "+downstream+".";
}

/** Bind help only to its actual label text or interactive control. Leaving a
 * control always dismisses the hover, even if a mouse click focused it. */
export function bindParameterHint(target,tip,{show,dismiss}={}){
  if(!tip)return;
  if(typeof show!=="function"||typeof dismiss!=="function"){
    target.title=tip;
    return;
  }
  target.addEventListener("pointerenter",event=>{
    if(event.pointerType==="mouse"||event.pointerType==="pen")show(target,tip);
  });
  target.addEventListener("pointerleave",()=>dismiss(target));
  target.addEventListener("focus",()=>{
    if(target.matches(":focus-visible"))show(target,tip);
  });
  target.addEventListener("blur",()=>dismiss(target));
}
