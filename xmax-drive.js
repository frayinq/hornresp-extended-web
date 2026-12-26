const {bindNumericDisplayDraft}=await import(new URL("./numeric-field-format.js"+new URL(import.meta.url).search,import.meta.url));
const {driverXmax}=await import(new URL("./hornresp-driver-file.js"+new URL(import.meta.url).search,import.meta.url));
const {renderHighpassControls}=await import(new URL("./highpass.js"+new URL(import.meta.url).search,import.meta.url));
const {primarySystemHighpass,activeHighpasses}=await import(new URL("./signal.js"+new URL(import.meta.url).search,import.meta.url));
const positive=x=>Number.isFinite(x)&&x>0;
export function cleanDriveLimit(raw,count=1){
  if(raw==null)return undefined;
  if(!raw||typeof raw!=="object"||!Number.isFinite(raw.min)||!Number.isFinite(raw.max)||
    raw.min<1||raw.max>40000||raw.min>=raw.max||!positive(raw.xmax))
    throw new Error("Specify a frequency band from 1 to 40,000 Hz and a positive one-way Xmax.");
  const overrides={};
  for(const [key,value] of Object.entries(raw.overrides||{})){
    const i=Number(key);
    if(Number.isInteger(i)&&i>=1&&i<=count&&positive(value))overrides[i]=value;
  }
  const rangeEnabled=raw.rangeEnabled!==false;
  return {min:rangeEnabled?raw.min:1,max:rangeEnabled?raw.max:40000,xmax:raw.xmax,rangeEnabled,overrides};
}
export function limitingDrive(result,settings,count=1,{outside=false,referenceVoltage=1}={}){
  const config=cleanDriveLimit(settings,count);
  if(!positive(referenceVoltage))throw new Error("Invalid reference drive.");
  const {min,max}=config,frequencies=result?.freq;
  if(!Array.isArray(frequencies)||!frequencies.length||frequencies.some(f=>!positive(f)))throw new Error("The solver returned no frequencies.");
  const traces=(result.charts?.excursion||[]).filter(t=>t.unit==="mm"&&/^(?:driver|driver-\d+)$/.test(t.id));
  if(traces.length!==count||traces.some(t=>!Array.isArray(t.values)||t.values.length!==frequencies.length))
    throw new Error("A peak cone-excursion curve is unavailable for one or more drivers.");
  if(!outside&&(frequencies[0]>min*(1+1e-8)||frequencies.at(-1)<max*(1-1e-8)))
    throw new Error("The simulation does not cover the whole selected band.");
  let best=null,samples=0,unknown=false;
  for(const t of traces){
    const mount=t.id==="driver"?1:Number(t.id.slice(7));
    const xmax=config.overrides[mount]??config.xmax;
    for(let i=0;i<frequencies.length;i++){
      const f=frequencies[i],inBand=f>=min*(1-1e-9)&&f<=max*(1+1e-9);
      if(inBand===outside)continue;
      samples++;
      const excursion=t.values[i];
      if(!Number.isFinite(excursion)||excursion<0){unknown=true;continue;}
      if(excursion===0)continue;
      const voltage=referenceVoltage*xmax/excursion;
      if(!best||voltage<best.voltage){
        const watts=result.charts?.power?.find(c=>c.id==="electrical-watts")?.values?.[i];
        best={voltage,hz:f,mount,label:t.label,xmax,referenceExcursion:excursion,
          watts:Number.isFinite(watts)&&watts>=0?watts*(voltage/referenceVoltage)**2:null};
      }
    }
  }
  if(unknown&&!outside)throw new Error("The selected band includes missing excursion data; no limit can be estimated.");
  if(!best&&!outside)throw new Error("No nonzero excursion was returned for the selected band.");
  return {limit:best,samples,unknown};
}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const pretty=x=>Number.isFinite(x)?x.toLocaleString("en-GB",{maximumSignificantDigits:5}):"—";
export function showXmaxDrive(dialog,{record,estimate,apply,clear}){
  const mounts=record.drivers?.rows??[{mount:"single"}],count=mounts.length;
  const saved=cleanDriveLimit(record.driveLimit,count);
  const invoker=document.activeElement;
  let revision=0,current=null,busy=false;
  dialog.replaceChildren();
  const form=el("form",null,"hr-xmax-form");
  const title=el("h2","Set drive level to Xmax");title.id="hr-xmax-title";
  const intro=el("p","Use a frequency range, a high-pass filter, or both. The calculation uses the driver’s Xmax from the T/S table.");
  const fields=el("fieldset");fields.append(el("legend","Frequency range"));
  const rangeToggle=el("input");rangeToggle.type="checkbox";rangeToggle.checked=saved?.rangeEnabled===true;
  const rangeLabel=el("label",null,"hr-signal-mode");
  rangeLabel.append(rangeToggle,document.createTextNode(" Limit calculation to a frequency range"));fields.append(rangeLabel);
  fields.className="hr-highpass";
  const grid=el("div",null,"hr-highpass-fields");
  fields.append(grid);
  const number=(caption,unit,value,min,max,required=true)=>{
    const input=el("input");input.type="number";input.step="any";input.required=required;
    input.min=String(min);if(max!=null)input.max=String(max);input.value=value??"";
    input.setAttribute("aria-label",caption);
    if(unit==="Hz"){input.dataset.desktopWheelStep="1";input.dataset.desktopWheelPolicy="frequency";}else input.dataset.desktopWheelStep=".1";
    const row=el("label"),wrap=el("span",null,"hr-unit-entry");
    wrap.append(input,el("span",unit,"hr-input-unit"));row.append(el("span",caption,"hr-hp-label"),wrap);grid.append(row);return input;
  };
  const lo=number("Minimum frequency","Hz",saved?.rangeEnabled===false?undefined:saved?.min,1,40000);
  const hi=number("Maximum frequency","Hz",saved?.rangeEnabled===false?undefined:saved?.max,1,40000);
  const rangeDrafts=[lo,hi].map(input=>bindNumericDisplayDraft(input,{quantity:"frequency",min:1,max:40000}));
  const rangeNote=el("p","With range disabled, a high-pass filter is required and the full 1 Hz–40 kHz sweep is checked.");
  fields.append(rangeNote);
  function showRange(){
    const on=rangeToggle.checked;
    grid.hidden=!on;lo.disabled=hi.disabled=!on;rangeNote.hidden=on;
  }
  rangeToggle.addEventListener("change",showRange);showRange();
  const xmax=driverXmax(record);
  const xmaxNote=el("p",positive(xmax)?`Driver Xmax: ${pretty(xmax)} mm (from T/S)`:"Enter a positive Xmax in the T/S table first.",positive(xmax)?"":"hr-xmax-warning");
  const hpHost=el("div");
  const hp=renderHighpassControls(hpHost,{initial:primarySystemHighpass(record.signal?.system),label:"Primary system high-pass filter",onChange:invalidate});
  const output=el("div",null,"hr-xmax-result");output.setAttribute("aria-live","polite");
  const error=el("p",null,"hr-signal-error");error.setAttribute("role","alert");
  const caution=el("p","The calculation uses the linear peak excursion of each powered cone, including existing EQ and delays. It does not guarantee safe amplifier power, heating, suspension travel, passive-radiator travel, or operation outside your band.");
  const actions=el("div",null,"editor-actions");
  const button=(label,fn)=>{const b=el("button",label);b.type="button";b.addEventListener("click",fn);actions.append(b);return b;};
  const cancel=button("Cancel",()=>dialog.close());
  if(saved)button("Clear saved band",()=>{clear();dialog.close();});
  const calculate=button("Calculate drive",async()=>{
    if(!form.reportValidity())return;
    const token=++revision;
    current=null;applyButton.disabled=true;error.textContent="";output.textContent="Calculating excursion over the specified band…";busy=true;calculate.disabled=true;
    try{
      const filter=hp.get();
      const rangeEnabled=rangeToggle.checked;
      if(!rangeEnabled&&!filter&&activeHighpasses(record.signal?.system).length<=1)throw new Error("Enable the frequency range, high-pass filter, or both.");
      if(!positive(xmax))throw new Error("Enter Xmax in the T/S table first.");
      const settings=cleanDriveLimit({min:rangeEnabled?rangeDrafts[0].read():1,max:rangeEnabled?rangeDrafts[1].read():40000,xmax,rangeEnabled},count);
      const result=await estimate(settings,filter);
      if(token!==revision||!dialog.open)return;
      current=result;
      const limit=result.limit;
      output.replaceChildren();
      const voltage=el("strong",limit.voltage.toFixed(2)+" V RMS"+(result.independent?" per channel":""));
      output.append(voltage,el("p",`${limit.label} reaches ${pretty(limit.xmax)} mm at ${pretty(limit.hz)} Hz.`));
      if(limit.watts!==null)output.append(el("p",`Electrical input at this frequency: ${pretty(limit.watts)} W (all drivers).`));
      const outside=result.outside?.limit;
      if(!settings.rangeEnabled)output.append(el("p","The entire 1 Hz–40 kHz filtered sweep was checked."));
      else if(outside&&outside.voltage<limit.voltage*(1-1e-8)){
        const over=outside.xmax*limit.voltage/outside.voltage;
        output.append(el("p",`Outside the selected band: ${outside.label} reaches ${pretty(over)} mm at ${pretty(outside.hz)} Hz. Use suitable filtering or reduce drive.`,"hr-xmax-warning"));
      }else if(result.outside?.unknown||result.outsideError)output.append(el("p","Outside-band excursion could not be fully verified.","hr-xmax-warning"));
      else output.append(el("p","No sampled out-of-band excursion above Xmax in the 1 Hz–40 kHz check."));
      output.append(el("p",settings.rangeEnabled?"Sampled linear estimate. The shaded band is your specified range.":"Sampled linear estimate; no user frequency band was applied."));
      if(limit.voltage<.01){error.textContent="The calculated voltage is below the app’s 0.01 V input minimum.";return;}
      applyButton.disabled=false;
    }catch(e){if(token===revision&&dialog.open){error.textContent=e.message||String(e);output.replaceChildren();}}
    finally{busy=false;updateCalculateAvailability();}
  });
  const applyButton=button("Apply drive & filter",()=>{
    if(!current||busy)return;
    try{apply(current);dialog.close();}catch(e){error.textContent=e.message||String(e);}
  });
  applyButton.disabled=true;
  function updateCalculateAvailability(){calculate.disabled=busy||!(rangeToggle.checked||hp.isEnabled());}
  function invalidate(){
    ++revision;current=null;applyButton.disabled=true;error.textContent="";updateCalculateAvailability();
    if(output.textContent)output.textContent="Settings changed. Calculate drive again.";
  }
  updateCalculateAvailability();
  form.addEventListener("input",invalidate);form.addEventListener("change",invalidate);
  form.addEventListener("submit",e=>e.preventDefault());
  form.append(title,intro,xmaxNote,fields,hpHost,caution,output,error,actions);
  dialog.append(form);dialog.setAttribute("aria-labelledby",title.id);
  dialog.addEventListener("close",()=>{++revision;if(invoker?.isConnected)invoker.focus({preventScroll:true});},{once:true});
  dialog.showModal();(rangeToggle.checked?lo:rangeToggle).focus({preventScroll:true});
}
