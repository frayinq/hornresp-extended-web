/** User-editable palette for the hosted Hornresp GUI. All saved values are colors, never CSS. */
export const THEME_STORAGE_KEY = "hornresp.web.theme.v1";
const STUDIO_KEY="hornresp.web.theme.studio.v1";
const DRAFT_KEY="hornresp.web.theme.draft.v1";
const DRAFT_BASELINE_KEY="hornresp.web.theme.draft-baseline.v1";
const traceLight=["#00729b","#aa4b19","#6b4f9a","#237449","#9a3659","#826200","#315db1","#a32930"];
const traceDark=["#8cbfc6","#ffa66f","#c2a6fc","#6dd7a0","#f18ebb","#e9cf69","#a7afd3","#ff777f"];
const groups=[
  ["Workspace",[
    ["page","Page background","#ecf0f4","#131313","Space around the editor, schematic and charts."],
    ["pane","Panel background","#ffffff","#1b1b1b","Main surface behind the editor and drawings."],
    ["raised","Raised surface","#e8eef6","#242424","Secondary panels and small inset areas."],
    ["top-bar","App bar background","#f8fafc","#222222","Top strip containing menus, the app name and the calculation indicator."],
    ["section-bar","Section heading background","#e6edf6","#242424","Header strips above the system model, editor and graphs."],
    ["status-bar","Status bar background","#f8fafc","#222222","Bottom strip that reports solver and file status."],
    ["dialog","Dialog background","#ffffff","#1b1b1b","Wizard, help and other application dialogs."],
    ["overlay","Dialog backdrop","#00000066","#09090991","Tint laid over the page when a modal is open. The final two digits control opacity."],
    ["shadow","Dialog shadow","#00000053","#0000008c","Shadow behind a dialog. The final two digits control opacity."],
    ["table-stripe","Alternating table rows","#f2f6fa","#202020","Tint on every other geometry row to make long tables easier to scan."],
    ["table-divider","Geometry row divider","#dce4ec","#424242","Thin line separating rows in the compact geometry table."],
    ["diagram-panel","Diagram card background","#f9fbfd","#1e1e1e","Background around each topology preview in the New Record wizard."],
  ]],
  ["Text & controls",[
    ["ink","Main text","#172333","#f3f3f3","Primary page text, headings and many control labels."],
    ["muted","Secondary text","#4d5d71","#bdbdbd","Quiet labels, units, hints and status text."],
    ["border","Panel border","#b8c4d2","#424242","Standard separators, panel outlines and section dividers."],
    ["border-strong","Control border","#899cb1","#686868","Outline around editable fields and modal windows."],
    ["accent","Control accent","#165a9d","#a9a9a9","Slider, checkbox and selected control accent color."],
    ["focus","Keyboard focus ring","#145a95","#c4c4c4","Outline that shows where keyboard input will go."],
    ["input","Input background","#ffffff","#161616","Background behind numeric, text and dropdown values."],
    ["input-text","Input text","#172333","#f3f3f3","Values entered in inputs and the selected text of dropdowns."],
    ["calculated-text","Calculated values","#2c6784","#91bacb","Calculated T/S values and their inline provenance label."],
    ["select-arrow","Dropdown arrow","#4d5d71","#bdbdbd","Small chevron on a select box."],
    ["button","Button background","#edf3fa","#292929","Ordinary command button fill."],
    ["button-hover","Hovered button","#dbe9f8","#353535","Button fill when the pointer is over it."],
    ["button-text","Button text","#172333","#f3f3f3","Text on ordinary command buttons."],
    ["link","Links","#165a9d","#c4c4c4","Color for links not previously visited."],
    ["visited","Visited links","#663b93","#d1bbfb","Color for links previously opened."],
  ]],
  ["Messages & tooltips",[
    ["info","Information background","#f1f6fc","#242424","Quiet welcome and informational panel fill."],
    ["warning-bg","Warning background","#fff4e1","#372e1b","Background behind solver or record warnings."],
    ["warning-ink","Warning text","#49371e","#f3d896","Text printed in warning panels."],
    ["warning-edge","Warning accent","#a5611a","#ddb159","Visible accent line alongside a warning."],
    ["error","Error text","#9b2525","#ff9ba1","Error text, including failed calculations and invalid driver values."],
    ["error-border","Invalid field border","#ad5056","#ff9ba1","Outline of a field that needs correcting."],
    ["tooltip","Tooltip background","#f5f8fc","#292929","Floating help box shown for an editor control."],
    ["tooltip-ink","Tooltip text","#172333","#f3f3f3","Text inside a floating help box."],
    ["tooltip-border","Tooltip border","#576a7c","#686868","Outline separating a tooltip from the editor behind it."],
    ["tooltip-shadow","Tooltip shadow","#12243a33","#0b0b0b90","Soft edge behind a tooltip. Eight-digit hex adds opacity."],
  ]],
  ["Graphs",[
    ["graph-panel","Graph card background","#ffffff","#1b1b1b","Surface behind the chart legend and its frame."],
    ["graph-header","Graph heading background","#ffffff","#242424","Strip behind the graph title, controls and cursor readout."],
    ["plot-surface","Plotting surface","#ffffff","#1b1b1b","Area behind grid lines and response traces."],
    ["plot-ink","Graph labels","#172333","#f3f3f3","Frequency and level tick labels and graph title."],
    ["plot-muted","Graph units and readouts","#4d5d71","#bdbdbd","Axis units, readouts and secondary legend text."],
    ["grid-minor","Minor grid lines","#d5dfe2","#383838","Fainter subdivisions between major graph ticks."],
    ["grid-major","Major grid lines","#aab9bf","#585858","Grid lines associated with the main graph ticks."],
    ["axes","Plot outline","#8d9da4","#7b7b7b","Outline around the plotted data bounds."],
    ["cursor","Graph cursor","#324e60","#bababa","Guide line that tracks the current sample."],
    ["marker-ring","Cursor marker ring","#ffffff","#1b1b1b","Small ring around each sampled point; the center uses its trace color."],
    ["plot-button-on","Selected graph toggle","#dcecf4","#303030","Fill of a selected graph toggle button."],
    ["plot-button-hover","Selected graph toggle hover","#d4e9f3","#3b3b3b","Fill when hovering over a selected graph toggle."],
    ["plot-button-line","Selected graph toggle border","#86acbd","#7c7c7c","Outline of selected graph toggles."],
    ["plot-button-ink","Selected graph toggle text","#123b51","#ededed","Text on a selected graph toggle."],
    ...traceLight.map((light,i)=>["trace-"+(i+1),"Trace "+(i+1),light,traceDark[i],
      "Simulator curve, trace label and cursor marker for palette slot "+(i+1)+". Slots repeat after the eighth trace; dash styles remain independent. REW measurement roles keep their own colors."]),
  ]],
  ["System schematic",[
    ["model-horn","Horn fill","#d7eaf4","#353535","Fill of the first horn path in the live size-changing system schematic."],
    ["model-horn-alt","Alternate horn fill","#e3f1f4","#424242","Second horn or branch fill, for distinguishing neighboring paths."],
    ["model-outline","Horn outline","#1c566f","#aaaaaa","Line along the boundary of a horn path."],
    ["model-center","Acoustic centerline","#486472","#aaaaaa","Dashed line down a live horn path."],
    ["model-driver","Driver / tap mark","#9b3d14","#ffac72","Live driver marks, tap positions and branch connectors."],
    ["model-baffle","Baffle line","#536a72","#a5a5a5","Baffle edge for the direct-radiator system drawing."],
    ["model-chamber","Chamber fill","#e2edf0","#353535","Area inside a chamber on the live system diagram."],
    ["model-chamber-line","Chamber outline","#536a72","#aaaaaa","Line around live chamber shapes."],
    ["model-port","Port fill","#efe8d6","#443b26","Area inside live port or duct shapes."],
    ["model-port-line","Port outline","#77602d","#e1bf75","Line around live port shapes."],
    ["model-ink","Schematic labels","#172333","#f3f3f3","Live diagram labels and primary dimension readouts."],
    ["model-muted","Schematic readout captions","#4d5d71","#bdbdbd","Path names and dimension captions beneath the schematic."],
  ]],
  ["Topology diagrams",[
    ["topo-paper","Diagram background","#fbfdfe","#181818","Drawing surface in topology comparison diagrams."],
    ["topo-border","Diagram frame","#b8c9d0","#515151","Outer frame around each topology drawing."],
    ["topo-ink","Diagram labels and stations","#203444","#f3f3f3","Main labels and node marks in the topology chooser."],
    ["topo-muted","Secondary diagram labels","#4d6371","#bdbdbd","Smaller edge labels, captions and notes."],
    ["topo-fill","Horn-path fill","#dceaf1","#353535","Fill inside horns in the reference topology diagrams."],
    ["topo-line","Horn and chamber outline","#3d687e","#aaaaaa","Outlines of horn paths, chamber bodies and stations."],
    ["topo-center","Path centerline","#526b7a","#a9a9a9","Line connecting topology elements."],
    ["topo-duct","Duct centerline","#688291","#a3a3a3","Dashed centerline inside an acoustic duct."],
    ["topo-coupling","Coupling fill","#edf3f7","#383838","Fill inside a link coupling two parts of the topology."],
    ["topo-wire","Electrical link","#7b8a91","#a0a0a0","Dashed electrical connection in reference diagrams."],
    ["topo-driver-line","Driver outline","#8e4527","#ffac72","Driver cone outline and links that represent driver motion."],
    ["topo-driver-fill","Driver fill","#f2e3d8","#523729","Inside the loudspeaker cone symbol."],
    ["topo-chamber","Chamber fill","#edf4f7","#353535","Fill inside boxes or coupling chambers."],
    ["topo-port","Port fill","#f0e8d5","#443b26","Fill inside highlighted port passages."],
    ["topo-port-line","Port and passive radiator line","#806226","#e1bf75","Outlines of ports and marks for passive radiators."],
    ["topo-mouth","Mouth and open-air mark","#31647c","#bfbfbf","Radiating mouth and open-air symbols."],
    ["topo-leader","Label leader line","#7b909b","#a0a0a0","Fine lines connecting a label to a diagram part."],
  ]],
  ["Menus",[
    ["menu-bg","Menu panel background","#ffffff","#1b1b1b","Background of fly-out application and context menus."],
    ["menu-ink","Menu text","#172333","#f3f3f3","Menu names and command labels."],
    ["menu-muted","Keyboard shortcuts","#4d5d71","#bdbdbd","Shortcut hints and secondary menu marks."],
    ["menu-hover","Menu highlight","#dae5ef","#353535","Fill behind a hovered or open menu command."],
    ["menu-line","Menu border and dividers","#b8c4d2","#424242","Popup outlines and lines between command groups."],
    ["menu-shadow","Menu shadow","#00000040","#00000075","Shadow behind an open menu. Eight-digit hex adds opacity."],
  ]],
];
// Preserve existing custom palettes when changing the built-in neutral
// baseline. A default profile had no overrides; only customized profiles
// inherit their old effective values before the new default is introduced.
const LEGACY_DARK_BASELINE=Object.freeze({"page":"#181818","pane":"#212121","raised":"#282828","top-bar":"#2a2a2a","section-bar":"#2a2a2a","status-bar":"#2a2a2a","dialog":"#212121","table-stripe":"#252525","table-divider":"#515151","diagram-panel":"#232323","border":"#515151","border-strong":"#7b7b7b","accent":"#c3c3c3","focus":"#d5d5d5","input":"#1c1c1c","button":"#303030","button-hover":"#3e3e3e","link":"#d0d0d0","info":"#282828","tooltip":"#2d2d2d","tooltip-border":"#7b7b7b","graph-panel":"#212121","graph-header":"#282828","plot-surface":"#212121","marker-ring":"#212121","plot-button-on":"#383838","plot-button-hover":"#444444","plot-button-line":"#858585","plot-button-ink":"#f6f6f6","topo-paper":"#1e1e1e","menu-bg":"#212121","menu-hover":"#383838","menu-line":"#515151"});
const THEME_BASELINE_KEY="hornresp.web.theme.baseline.v1";
const THEME_BASELINE_REVISION="charcoal-v1";
const fields = new Map(groups.flatMap(([group,rows])=>rows.map(([key,label,light,dark,tip])=>
  [key,{key,group,label,light,dark,tip}])));
export const THEME_FIELDS = Object.freeze([...fields.values()].map(field=>Object.freeze({...field})));

// Light presets change accents only; dark presets also recolor the warm workspace surfaces.
const accentKeys=["accent","focus","link","menu-hover","plot-button-on",
  "plot-button-hover","plot-button-line","plot-button-ink"];
const accentPresets=[
  ["default","Default"],
  ["blue","Blue",
    ["#1959a8","#1556a7","#1959a8","#dceafb","#e2effe","#d3e5fc","#7096c5","#183c69"],
    ["#8abaf7","#9fcbff","#a8cfff","#293b51","#293b51","#354862","#749bcb","#eef5ff"]],
  ["teal","Teal",
    ["#00685e","#07675d","#00685e","#dbefea","#def2ee","#cbece5","#659e93","#174d45"],
    ["#72d2bf","#8fe6d4","#93e2d3","#253e38","#253e38","#304e45","#6aa89b","#e9fbf7"]],
  ["green","Green",
    ["#346529","#3d682e","#346529","#e4efd9","#e7f2de","#d9ebcc","#7c9c69","#2c4a23"],
    ["#a8cf88","#bce49c","#c0dfa7","#343e2c","#343e2c","#414e35","#8faa76","#f2faeb"]],
  ["amber","Amber",
    ["#895208","#8b560c","#825006","#f6ead7","#f8efdf","#f3e5c9","#ab884c","#593807"],
    ["#ecc077","#ffe0a0","#f3ce90","#463822","#463822","#55442a","#ae905c","#fff4df"]],
  ["violet","Violet",
    ["#673a9e","#673a9e","#673a9e","#ede4f6","#f0e8f9","#e8daf4","#9b80bd","#4f2e72"],
    ["#c8a8fa","#d9bfff","#d7bbff","#3e334c","#3e334c","#4b3e5c","#9d85c0","#f7f0ff"]],
  ["rose","Rose",
    ["#9a365a","#a03259","#9a365a","#f5e3ea","#f7e8ee","#f5dce7","#bf8097","#6e2b43"],
    ["#f3a1bc","#ffb9cd","#f9b9ce","#4a303c","#4a303c","#5a3a48","#bb7894","#fff0f5"]],
];
// Each ramp keeps the dark/light hierarchy of the original surfaces. Semantic colors,
// plot traces, and intentional black layers are not part of the preset.
const darkSurfaceTones=[
  ["page"], ["input"], ["topo-paper"],
  ["pane","dialog","graph-panel","plot-surface","marker-ring","menu-bg"],
  ["diagram-panel"], ["table-stripe"], ["raised","info","graph-header"],
  ["top-bar","section-bar","status-bar"], ["tooltip"], ["button"], ["button-hover"],
  ["border","table-divider","menu-line"], ["border-strong","tooltip-border"],
];
const darkSurfaceRamps={
  blue:   ["#151a21","#191f28","#1b222b","#1d2530","#1f2733","#222a36","#242d3a","#27313e","#2a3442","#2c3746","#37465a","#4e5b6d","#75849a"],
  teal:   ["#151c1c","#192121","#1b2424","#1d2727","#1f2929","#222c2c","#252f2f","#273333","#2b3636","#2d3939","#394949","#4c5f5c","#738b84"],
  green:  ["#171b16","#1c211a","#1e231c","#20261e","#222820","#252b22","#272e25","#2a3127","#2d352a","#30382d","#3d4736","#535e4d","#7d8a71"],
  amber:  ["#1d1914","#231e17","#25201a","#28231b","#2a251d","#2d2720","#302a22","#332d24","#373027","#393229","#494031","#625747","#8f816c"],
  violet: ["#191620","#1e1a27","#201c2a","#241f2e","#262130","#292433","#2c2738","#302a3d","#332d41","#363044","#453c56","#5c536f","#897d9c"],
  rose:   ["#1d161a","#231a20","#261c22","#2a1f25","#2c2127","#2f242a","#33272e","#362a31","#392d35","#3c3038","#4c3c46","#65515c","#917986"],
};
// Neutral default also resets old warm text and nonsemantic schematic colors.
const darkNeutralKeys=["ink","muted","input-text","select-arrow","button-text","tooltip-ink","plot-ink","plot-muted","model-ink","model-muted","model-horn","model-horn-alt","model-outline","model-center","model-baffle","model-chamber","model-chamber-line","topo-ink","topo-muted","topo-fill","topo-line","topo-center","topo-duct","topo-coupling","topo-wire","topo-chamber","topo-mouth","topo-leader","menu-ink","menu-muted"];
const presetKeys=(mode)=>mode==="dark" ? [...accentKeys,...darkSurfaceTones.flat(),...darkNeutralKeys] : accentKeys;
export function accentPresetValues(mode,id) {
  const preset=accentPresets.find(([key])=>key===id);
  if(!preset||!(mode==="light"||mode==="dark"))return null;
  const colors=preset[mode==="dark"?3:2];
  const values=Object.fromEntries(accentKeys.map((key,i)=>[key, colors?.[i]??fields.get(key)[mode]]));
  if(mode==="dark") {
    const ramp=darkSurfaceRamps[id];
    darkSurfaceTones.forEach((keys,i)=>{
      for(const key of keys) values[key]=ramp?.[i]??fields.get(key).dark;
    });
    if(id==="default")for(const key of darkNeutralKeys)values[key]=fields.get(key).dark;
  }
  return values;
}
function matchingAccent(mode,profile) {
  return accentPresets.find(([id])=>Object.entries(accentPresetValues(mode,id))
    .every(([key,value])=>(profile[key]??fields.get(key)[mode])===value))?.[0]??"custom";
}

export function normalizeThemeHex(value) {
  if (typeof value !== "string") return null;
  const text = value.trim().replace(/^#/,"").toLowerCase();
  if (!/^(?:[a-f0-9]{3}|[a-f0-9]{4}|[a-f0-9]{6}|[a-f0-9]{8})$/.test(text)) return null;
  return "#"+(text.length<6 ? [...text].map(c=>c+c).join("") : text);
}
export function readThemeProfiles(value) {
  try {
    if (typeof value==="string") value=JSON.parse(value);
  } catch { value=null; }
  return Object.fromEntries(["light","dark"].map(mode=>[mode,Object.fromEntries([...fields].flatMap(([key,f])=>{
    const v=normalizeThemeHex(value?.[mode]?.[key]);
    return v&&v!==f[mode] ? [[key,v]] : [];
  }))]));
}
export function migrateLegacyThemeProfiles(value) {
  let raw=value;
  try { if(typeof raw==="string")raw=JSON.parse(raw); } catch { raw=null; }
  const oldDark=raw?.dark;
  const customized=oldDark&&Object.entries(oldDark).some(([key,value])=>{
    const color=normalizeThemeHex(value),field=fields.get(key);
    return color&&field&&color!==(LEGACY_DARK_BASELINE[key]??field.dark);
  });
  if(!customized)return readThemeProfiles({light:raw?.light,dark:{}});
  const explicit=Object.fromEntries(Object.entries(oldDark).filter(([key,value])=>fields.has(key)&&normalizeThemeHex(value)));
  return readThemeProfiles({light:raw?.light,dark:{...LEGACY_DARK_BASELINE,...explicit}});
}
const el=(tag,className,text)=>{
  const node=document.createElement(tag);
  if (className) node.className=className;
  if (text!==undefined) node.textContent=text;
  return node;
};
let instance=0;
const rgb=(hex)=>{
  const v=normalizeThemeHex(hex);
  return [1,3,5,7].map((i,j)=>i===7 ? (v.length===9 ? parseInt(v.slice(i,i+2),16)/255 : 1) : parseInt(v.slice(i,i+2),16));
};
const over=(a,b)=>a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3]));
const luminance=(color)=>color.map(channel=>channel/255).map(value=>value<=0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4)
  .reduce((sum,value,i)=>sum+value*[.2126,.7152,.0722][i],0);
function ratio(foreground,background,base) {
  const paper=over(rgb(background),rgb(base));
  const text=over(rgb(foreground),paper);
  const a=luminance(paper),b=luminance(text);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}

export function createThemeSettings({getTheme, setAppearance=()=>{}, setStatus=()=>{}}={}) {
  const root=document.documentElement;
  const activeMode=()=> {
    const selected=getTheme?.();
    return (selected==="light" || selected==="dark") ? selected : root.dataset.theme==="dark" ? "dark" : "light";
  };
  let profiles;
  let legacyBaseline=false;
  try {
    const saved=localStorage.getItem(THEME_STORAGE_KEY);
    legacyBaseline=localStorage.getItem(THEME_BASELINE_KEY)!==THEME_BASELINE_REVISION;
    profiles=legacyBaseline?migrateLegacyThemeProfiles(saved):readThemeProfiles(saved);
    if(legacyBaseline){
      // Write migrated overrides before recording the baseline version.
      if(saved!==null)localStorage.setItem(THEME_STORAGE_KEY,JSON.stringify(profiles));
      localStorage.setItem(THEME_BASELINE_KEY,THEME_BASELINE_REVISION);
    }
  }catch{profiles??=readThemeProfiles(null);}
  let studio={}, recovery=null;
  try { studio=JSON.parse(localStorage.getItem(STUDIO_KEY))||{}; } catch {}
  try { recovery=JSON.parse(sessionStorage.getItem(DRAFT_KEY));if(recovery&&sessionStorage.getItem(DRAFT_BASELINE_KEY)!==THEME_BASELINE_REVISION)recovery=migrateLegacyThemeProfiles(recovery); } catch {}
  let draft=null, dialog=null, originalMode="light", editing="light", group=groups[0][0], rowHost, note, formStatus, preview, commit, popup, popupAnchor, accentSelect, groupTabs;
  const rememberStudio=()=>{
    studio={editing,group};
    try { localStorage.setItem(STUDIO_KEY,JSON.stringify(studio)); } catch {}
  };
  const clearRecovery=()=>{
    recovery=null;
    try { sessionStorage.removeItem(DRAFT_KEY);sessionStorage.removeItem(DRAFT_BASELINE_KEY); } catch {}
  };
  const protectDraft=()=>{
    if(JSON.stringify(draft)===JSON.stringify(profiles)){clearRecovery();return;}
    recovery=draft;
    try { sessionStorage.setItem(DRAFT_KEY,JSON.stringify(draft));sessionStorage.setItem(DRAFT_BASELINE_KEY,THEME_BASELINE_REVISION); } catch {}
  };
  const rendered=new Map(), errors=new Map();
  const uid="hr-theme-"+(++instance);
  const valueFor=(scheme,key,source=draft||profiles)=>source[scheme][key] || fields.get(key)[scheme];
  function apply() {
    const mode=activeMode();
    root.dataset.hrTheme=mode;
    for(const k of fields.keys()) {
      const value=valueFor(mode,k);
      if(rendered.get(k)!==value) {
        root.style.setProperty("--hr-theme-"+k,value);
        rendered.set(k,value);
      }
    }
    if(note && draft) {
      note.textContent= editing===mode ?
        "Live preview · Apply to save or Cancel to discard." :
        "Previewing the selected colors.";
    }
  }
  function hideHelp(target) {
    if (target && popupAnchor!==target) return;
    popupAnchor=null;
    if (popup?.matches(":popover-open")) popup.hidePopover();
  }
  function showHelp(anchor,text) {
    if(!popup || typeof popup.showPopover!=="function") return;
    popupAnchor=anchor;
    popup.textContent=text;
    if(!popup.matches(":popover-open")) popup.showPopover();
    const box=anchor.getBoundingClientRect(), pw=popup.offsetWidth, ph=popup.offsetHeight;
    const width=document.documentElement.clientWidth, height=document.documentElement.clientHeight;
    popup.style.left=Math.max(8,Math.min(box.left,width-pw-8))+"px";
    popup.style.top=Math.max(8,box.bottom+ph+7>height ? box.top-ph-6 : box.bottom+6)+"px";
  }
  function updateFooter() {
    if (!draft) return;
    const labelErrors=[...errors.values()].map(e=>e.label);
    accentSelect.value=presetKeys(editing).some(key=>errors.has(editing+"/"+key))?"custom":matchingAccent(editing,draft[editing]);
    const v=k=>valueFor(editing,k);
    const base=v("page");
    const checks=[
      ["main text / panel",ratio(v("ink"),v("pane"),base)],
      ["input text / input background",ratio(v("input-text"),v("input"),base)],
      ["graph labels / plot background",ratio(v("plot-ink"),v("plot-surface"),base)],
    ];
    const low=checks.filter(([,r])=>r<4.5).map(([label])=>label);
    commit.disabled=labelErrors.length>0;
    formStatus.textContent=labelErrors.length ?
      "Enter valid hex for: "+labelErrors.slice(0,3).join(", ")+(labelErrors.length>3 ? " and others." : ".") :
      low.length ? "Low text contrast: "+low.join("; ")+". You can still apply the palette." : " ";
    formStatus.dataset.issue=labelErrors.length || low.length ? "true" : "false";
    for(const key of ["pane","ink","border","plot-surface","grid-major","trace-1","trace-2","accent","plot-button-on","plot-button-ink"]) {
      preview.style.setProperty("--hr-sample-"+key,v(key));
    }
  }
  function update() {apply();updateFooter();if(draft)protectDraft();}
  function renderRows() {
    hideHelp();
    rowHost.replaceChildren();
    const [groupName,palette]=groups.find(([k])=>k===group)||groups[0];
    rowHost.setAttribute("aria-labelledby",uid+"-group-"+groups.findIndex(([name])=>name===groupName));
    for(const tab of groupTabs.children){const active=tab.dataset.group===group;tab.setAttribute("aria-selected",String(active));tab.tabIndex=active?0:-1;}
    const fieldset=el("fieldset","hr-theme-palette");
    fieldset.append(el("legend",null,groupName));
    rowHost.append(fieldset);
    for(const [key] of palette) {
      const f=fields.get(key), fieldId=uid+"-"+editing+"-"+key, errorKey=editing+"/"+key;
      const line=el("div","hr-theme-color-row");
      const name=el("div","hr-theme-color-label");
      const label=el("label",null,f.label);label.htmlFor=fieldId;
      const help=el("button","hr-theme-help","?");help.type="button";
      const description=el("span","hr-theme-sr",f.tip);
      description.id=fieldId+"-tip";
      help.setAttribute("aria-label","About "+f.label);
      help.setAttribute("aria-describedby",description.id);
      help.title=f.tip;
      name.append(label,help,description);
      const picker=el("input","hr-theme-picker");picker.type="color";
      picker.value=valueFor(editing,key).slice(0,7);
      picker.setAttribute("aria-label",f.label+" color picker");
      picker.setAttribute("aria-describedby",description.id);
      picker.title=f.tip;
      const hex=el("input","hr-theme-hex");hex.type="text";hex.id=fieldId;
      hex.value=errors.get(errorKey)?.raw??valueFor(editing,key).toUpperCase();
      hex.maxLength=9;hex.autocomplete="off";hex.spellcheck=false;hex.className="hr-theme-hex";
      hex.setAttribute("aria-describedby",description.id);
      hex.title=f.tip+" Enter #RGB, #RRGGBB or #RRGGBBAA.";
      if(errors.has(errorKey)) hex.setAttribute("aria-invalid","true");
      const reset=el("button","hr-theme-reset-one","Reset");
      reset.type="button";reset.title="Reset "+f.label+" to the default for this profile.";
      reset.setAttribute("aria-label","Reset "+f.label);
      const store=(normalized)=>{
        if(normalized===f[editing]) delete draft[editing][key]; else draft[editing][key]=normalized;
        errors.delete(errorKey);
        hex.removeAttribute("aria-invalid");picker.value=normalized.slice(0,7);
        update();
      };
      hex.addEventListener("input",()=>{
        const normalized=normalizeThemeHex(hex.value);
        if(normalized) store(normalized);
        else {
          errors.set(errorKey,{label:(editing==="dark" ? "Dark" : "Light")+" / "+f.label,raw:hex.value});
          hex.setAttribute("aria-invalid","true");
          updateFooter();
        }
      });
      hex.addEventListener("blur",()=>{if(!errors.has(errorKey)) hex.value=valueFor(editing,key).toUpperCase();});
      const pick=()=>{
        const value=valueFor(editing,key), next=normalizeThemeHex(picker.value+(value.length===9 ? value.slice(7) : ""));
        if(next){hex.value=next.toUpperCase();store(next);}
      };
      picker.addEventListener("input",pick);picker.addEventListener("change",pick);
      reset.addEventListener("click",()=>{hex.value=f[editing].toUpperCase();store(f[editing]);});
      const explain=()=>showHelp(name,f.tip);
      help.addEventListener("pointerenter",explain);
      help.addEventListener("pointerleave",()=>{if(document.activeElement!==help) hideHelp(name);});
      help.addEventListener("focus",explain);
      help.addEventListener("blur",()=>hideHelp(name));
      help.addEventListener("click",()=>popupAnchor===name && popup?.matches(":popover-open") ? hideHelp(name) : explain());
      const color=el("div","hr-theme-color-field");color.append(picker,hex);
      line.append(name,color,reset);fieldset.append(line);
    }
  }
  function changeAccent(id) {
    const values=accentPresetValues(editing,id);
    if(!values)return;
    for(const [key,value] of Object.entries(values)) {
      if(value===fields.get(key)[editing]) delete draft[editing][key];
      else draft[editing][key]=value;
      errors.delete(editing+"/"+key);
    }
    const scroll=rowHost.scrollTop;
    renderRows();rowHost.scrollTop=scroll;update();
  }
  function resetProfile() {
    draft[editing]={};
    for(const k of [...errors.keys()]) if(k.startsWith(editing+"/")) errors.delete(k);
    renderRows();update();
  }
  function discard() {
    draft=null;
    clearRecovery();
    errors.clear();
    hideHelp();
    setAppearance(originalMode,false);
    apply();
  }
  function save() {
    if(errors.size) return;
    profiles=readThemeProfiles(draft);
    draft=null;
    clearRecovery();
    hideHelp();
    setAppearance(editing,true);
    apply();
    try {
      localStorage.setItem(THEME_STORAGE_KEY,JSON.stringify(profiles));
      setStatus("Theme colors saved.");
    } catch {
      setStatus("Theme colors applied for this session. This browser did not save the settings.");
    }
    dialog.close();
  }
  function initDialog() {
    dialog=el("dialog","hr-theme-dialog");
    dialog.setAttribute("aria-labelledby",uid+"-title");
    const header=el("header","hr-theme-header");
    const title=el("h2",null,"Theme editor");title.id=uid+"-title";
    header.append(title);
    const selectors=el("div","hr-theme-selectors");
    const select=(labelText,options,changed)=>{
      const label=el("label","hr-theme-select-label",labelText);
      const control=el("select");
      for(const [value,text] of options) {
        const option=el("option",null,text);option.value=value;control.append(option);
      }
      control.addEventListener("change",()=>changed(control.value));
      label.append(control);selectors.append(label);
      return control;
    };
    const scheme=select("Appearance",[["light","Light"],["dark","Dark"]],v=>{editing=v;rememberStudio();dialog.dataset.profile=v;setAppearance(v,false);renderRows();update();});
    scheme.dataset.role="profile";
    accentSelect=select("Accent preset",[...accentPresets.map(([id,label])=>[id,label]),["custom","Custom"]],changeAccent);
    accentSelect.querySelector('option[value="custom"]').disabled=true;
    accentSelect.title="Change controls and highlights for this palette. Dark presets also tint workspace surfaces.";
    groupTabs=el("div","hr-theme-groups");groupTabs.setAttribute("role","tablist");groupTabs.setAttribute("aria-label","Color groups");
    function showGroup(name,focus=false){group=name;rememberStudio();renderRows();rowHost.scrollTop=0;if(focus)[...groupTabs.children].find(tab=>tab.dataset.group===name)?.focus();}
    for(const [index,[name]] of groups.entries()){
      const tab=el("button",null,name);tab.type="button";tab.id=uid+"-group-"+index;tab.dataset.group=name;
      tab.setAttribute("role","tab");tab.setAttribute("aria-controls",uid+"-palette");tab.tabIndex=-1;
      tab.addEventListener("click",()=>showGroup(name));groupTabs.append(tab);
    }
    groupTabs.addEventListener("keydown",event=>{
      const i=groups.findIndex(([name])=>name===group),last=groups.length-1;
      const next=event.key==="ArrowRight"?(i+1)%groups.length:event.key==="ArrowLeft"?(i+last)%groups.length:event.key==="Home"?0:event.key==="End"?last:null;
      if(next!==null){event.preventDefault();showGroup(groups[next][0],true);}
    });
    note=el("p","hr-theme-note");
    preview=el("div","hr-theme-sample");
    preview.setAttribute("aria-label","Sample of the selected palette");
    const previewLabel=el("span","hr-theme-sample-label","Panel");
    previewLabel.append(el("span","hr-theme-sample-accent","Accent"));
    preview.append(previewLabel);
    const graph=el("span","hr-theme-sample-graph");
    graph.append(el("i","hr-theme-sample-line first"),el("i","hr-theme-sample-line second"));
    graph.setAttribute("aria-hidden","true");
    preview.append(graph);
    rowHost=el("section","hr-theme-rows");
    rowHost.id=uid+"-palette";rowHost.tabIndex=0;
    rowHost.setAttribute("role","tabpanel");
    rowHost.addEventListener("scroll",()=>hideHelp());
    formStatus=el("p","hr-theme-form-status"," ");
    formStatus.setAttribute("aria-live","polite");
    const buttons=el("div","hr-theme-actions");
    const button=(label,action,cls)=>{
      const n=el("button",cls,label);n.type="button";n.addEventListener("click",action);buttons.append(n);return n;
    };
    button("Reset colors",resetProfile,"hr-theme-reset-all").title="Restore defaults for the selected light or dark palette. Apply to keep the reset.";
    button("Cancel",()=>{discard();dialog.close();});
    commit=button("Apply colors",save,"hr-theme-apply");
    const footer=el("footer","hr-theme-footer");footer.append(formStatus,buttons);
    popup=el("div","hr-theme-tooltip");
    popup.setAttribute("popover","manual");popup.setAttribute("aria-hidden","true");
    dialog.append(header,selectors,preview,groupTabs,rowHost,footer,popup);footer.prepend(note);
    dialog.addEventListener("cancel",event=>{event.preventDefault();discard();dialog.close();});
    dialog.addEventListener("close",()=>{if(draft) discard();});
    document.body.append(dialog);
  }
  function open() {
    if(dialog?.open) return;
    if(!dialog) initDialog();
    originalMode=activeMode();
    draft=readThemeProfiles(recovery||profiles);
    editing=recovery&&["light","dark"].includes(studio.editing)?studio.editing:originalMode;
    setAppearance(editing,false);
    group=groups.some(([key])=>key===studio.group)?studio.group:groups[0][0];
    errors.clear();
    dialog.dataset.profile=editing;
    dialog.querySelector('[data-role="profile"]').value=editing;
    renderRows();update();
    dialog.showModal();
    accentSelect.focus();
  }
  apply();
  return {apply,open,resume:()=>{if(recovery)open();}};
}
