const {formatNumericField}=await import(new URL("./numeric-field-format.js"+new URL(import.meta.url).search,import.meta.url));
// Read-only driver summaries use the same T/S inferences and the same unit
// preferences as the driver editor. A library row is never changed by preview.
const {deriveDriver}=await import(new URL("./driver-table.js"+new URL(import.meta.url).search,import.meta.url));
const {resolveUnit}=await import(new URL("./unit-preferences.js"+new URL(import.meta.url).search,import.meta.url));
const {hasSemiInductanceParameters}=await import(new URL("./hornresp-driver-file.js"+new URL(import.meta.url).search,import.meta.url));

const finite=n=>typeof n==="number"&&Number.isFinite(n);
const nativeUnits={Fs:"Hz",Qts:"",Qes:"",Qms:"",Vas:"L",Sd:"cm²",Re:"Ω",Le:"mH",Mms:"g",Mmd:"g",Cms:"m/N",Bl:"T·m",Rms:"N·s/m",Xmax:"mm",Xmech:"mm",Pmax:"W",diameter:"cm",depth:"cm"};
const primary=["Fs","Qts","Vas","Sd","Re","Xmax","Pmax"];
const remaining=["Qes","Qms","Le","Mms","Mmd","Cms","Bl","Rms","Xmech","diameter","depth"];
const optionalKeys=new Set(["Xmax","Xmech","Pmax","diameter","depth"]);
const labels={diameter:"Frame diameter",depth:"Mounting depth"};
function measurementValue(key,value,units){
  if(!finite(value))return "Not supplied";
  const [factor,label]=resolveUnit(nativeUnits[key]||"",units,"driver:"+key);
  const n=value*factor;
  const text=["Qes","Qms","Qts"].includes(key)&&n>0&&n<.0005?"<0.001":
    formatNumericField(n,{key:"driver:"+key,unit:label});
  return text+(label?" "+label:"");
}
export function driverLibraryDetails(entry,units="metric"){
  if(!entry)return null;
  const driver=entry.driver||{};
  const data=deriveDriver(driver.provided??driver.values??{});
  const metadata=driver.hornrespDriver||{},extra=metadata.extra||{},dimensions=metadata.dimensionsCm||{};
  const entered={...data.entered};
  // Preserve the source of a parameter: a supplied measurement is distinct
  // from an inferred one; a zero optional rating is not a usable rating.
  for(const key of optionalKeys){
    const v=key==="diameter"||key==="depth"?dimensions[key]:extra[key];
    if(finite(v)&&v>0)entered[key]=v;
  }
  const field=key=>{
    const supplied=Object.hasOwn(entered,key),inferred=!supplied&&Object.hasOwn(data.inferred,key);
    const val=supplied?entered[key]:inferred?data.inferred[key]:undefined;
    let text=measurementValue(key,val,units);
    if(key==="Qms"&&!finite(val)&&data.entered.Rms===0)text="Unlimited";
    if(key==="Le"&&finite(val)&&[1000,10000].includes(driver.leFrequencyHz))
      text+=" @ "+driver.leFrequencyHz/1000+" kHz";
    return {key,label:labels[key]||key,text,inferred};
  };
  const advancedFields=[
    ["rePrime","Re′","Ω"],["Leb","Leb","mH"],["semiLe","Parallel Le","mH"],
    ["Ke","Ke","Ω·s½"],["Rss","Rss","Ω"]
  ].filter(([key])=>finite(extra[key])).map(([key,label,unit])=>({key,label,
    text:formatNumericField(extra[key],{key:"driver:"+key,unit})+(unit?" "+unit:""),inferred:false}));
  // Legacy LossyLe/Damping flags and associated mechanical fields are
  // retained for native-file interchange but not shown as web controls.
  return {name:String(entry.name||""),source:entry.current?"Current record":entry.builtIn?"Bundled driver":"My saved drivers",
    sle:hasSemiInductanceParameters(extra),primary:primary.map(field),remaining:remaining.map(field),
    advanced:advancedFields,errors:[...data.errors],missing:[...data.missing]};
}

export function renderDriverLibraryDetail(container,entry,units){
  const doc=container.ownerDocument,model=driverLibraryDetails(entry,units);
  const make=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  container.replaceChildren();
  if(!model){
    container.append(make("h3","hr-room-profile-name","No matching drivers."),make("p","editor-muted","Try a different search or filter."));
    return;
  }
  const title=make("h3","hr-room-profile-name",model.name),badges=make("div","hr-room-profile-badges");
  badges.append(make("span","hr-badge hr-driver-source-badge",model.source));
  if(model.sle){
    const sle=make("span","hr-badge hr-driver-picker-sle","SLE");sle.title="Complete semi-inductance parameters; enabled when pasted.";badges.append(sle);
  }
  const specs=(fields,cls="")=>{
    const dl=make("dl","hr-room-profile-specs"+(cls?" "+cls:""));
    for(const f of fields){
      const value=make("dd",null,f.text);
      if(f.inferred){const note=make("small","hr-driver-library-inferred","Inferred");note.title="Calculated from stored measurements, not supplied directly.";value.append(" ",note);}
      dl.append(make("dt",null,f.label),value);
    }
    return dl;
  };
  container.append(title,badges,specs(model.primary,"hr-driver-primary-specs"));
  // Less frequently used fields remain directly accessible in the same pane.
  const measurements=make("details","hr-driver-library-more"),summary=make("summary",null,"All T/S parameters and dimensions");
  measurements.append(summary,specs(model.remaining));container.append(measurements);
  if(model.advanced.length){
    const advanced=make("details","hr-driver-library-more");
    advanced.append(make("summary",null,"Advanced driver parameters"),specs(model.advanced));container.append(advanced);
  }
  if(model.errors.length||model.missing.length){
    const note=make("p","editor-muted",model.errors.length?"The saved measurements need checking before solving.":"Some native driver measurements are missing.");
    note.title=[...model.errors,...model.missing.map(x=>"Missing "+x)].join("\n");container.append(note);
  }
}
