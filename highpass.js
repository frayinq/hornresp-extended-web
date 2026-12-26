/** Continuous-time high pass, described in pole order and stage Qs. */
const profiles={butterworth:"Butterworth",linkwitzRiley:"Linkwitz–Riley",custom:"Custom Q"};
export const slopesFor=profile=>profile==="linkwitzRiley"?[12,24,36,48]:[6,12,18,24,30,36,42,48];
export function cleanHighpass(raw){
  if(raw==null)return undefined;
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||!Object.hasOwn(profiles,raw.profile)||
     !Number.isFinite(raw.hz)||raw.hz<1||raw.hz>40000||!slopesFor(raw.profile).includes(raw.slope))
    throw new Error("Choose a valid high-pass frequency, profile and slope.");
  const {profile,hz,slope}=raw,result={profile,hz,slope};
  if(profile==="custom"){
    if(!Array.isArray(raw.qs)||raw.qs.length!==Math.floor(slope/12)||raw.qs.some(q=>!Number.isFinite(q)||q<.05||q>50))
      throw new Error("Enter a Q from 0.05 to 50 for every second-order stage.");
    result.qs=[...raw.qs];
  }
  return result;
}
function butterworth(order){
  return {first:order%2,qs:Array.from({length:Math.floor(order/2)},(_,k)=>1/(2*Math.sin(Math.PI*(2*k+1)/(2*order))))};
}
export function highpassStages(raw){
  const hp=cleanHighpass(raw);
  if(!hp)return {first:0,qs:[]};
  const order=hp.slope/6;
  if(hp.profile==="custom")return {first:order%2,qs:hp.qs};
  if(hp.profile==="linkwitzRiley"){
    const half=butterworth(order/2);return {first:half.first*2,qs:[...half.qs,...half.qs]};
  }
  return butterworth(order);
}
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
const field=(label,input,unit)=>{
  const n=el("label"),text=el("span",label),wrap=el("span");
  text.className="hr-hp-label";wrap.className="hr-unit-entry";wrap.append(input);
  if(unit){const u=el("span",unit);u.className="hr-input-unit";wrap.append(u);}
  n.append(text,wrap);return n;
};
const num=(value,min,max,step,label)=>{
  const n=el("input");n.type="number";n.value=Number.isFinite(value)?String(value):"";n.min=String(min);n.max=String(max);n.step="any";n.required=true;
  n.dataset.desktopWheelStep=String(step);n.setAttribute("aria-label",label);return n;
};
export function renderHighpassControls(host,{initial,onChange,label="High-pass filter"}){
  let config=initial?structuredClone(initial):{profile:"butterworth",hz:20,slope:24};
  let enabled=!!initial;
  const root=el("fieldset");root.className="hr-highpass";
  root.append(el("legend",label));
  const checkbox=el("input");checkbox.type="checkbox";checkbox.checked=enabled;
  const checkLabel=el("label");checkLabel.className="hr-signal-mode";checkLabel.append(checkbox,document.createTextNode(" Enable high-pass filter"));
  const controls=el("div");controls.className="hr-highpass-fields";
  root.append(checkLabel,controls);host.append(root);
  const notify=()=>onChange(enabled?structuredClone(config):undefined);
  const resizeQs=()=>{
    if(config.profile==="custom")config.qs=Array.from({length:Math.floor(config.slope/12)},(_,i)=>config.qs?.[i]??.70710678);
    else delete config.qs;
  };
  function render(){
    controls.replaceChildren();controls.hidden=!enabled;
    if(!enabled)return;
    const hz=num(config.hz,1,40000,1,"High-pass frequency");
    hz.addEventListener("input",()=>{config.hz=hz.valueAsNumber;notify();});
    controls.append(field("Frequency",hz,"Hz"));
    const profile=el("select");profile.setAttribute("aria-label","High-pass profile");
    for(const [k,v] of Object.entries(profiles))profile.add(new Option(v,k));
    profile.value=config.profile;
    profile.addEventListener("change",()=>{
      config.profile=profile.value;
      if(!slopesFor(config.profile).includes(config.slope))config.slope=24;
      resizeQs();render();notify();
    });
    controls.append(field("Profile",profile));
    const slope=el("select");slope.setAttribute("aria-label","High-pass slope");
    for(const n of slopesFor(config.profile))slope.add(new Option(String(n),String(n)));
    slope.value=String(config.slope);
    slope.addEventListener("change",()=>{config.slope=Number(slope.value);resizeQs();render();notify();});
    controls.append(field("Slope",slope,"dB/oct"));
    if(config.profile==="custom"){
      resizeQs();
      for(let i=0;i<config.qs.length;i++){
        const q=num(config.qs[i],.05,50,.05,`High-pass stage ${i+1} Q`);
        q.addEventListener("input",()=>{config.qs[i]=q.valueAsNumber;notify();});
        controls.append(field(`Stage ${i+1} Q`,q));
      }
      if(config.slope%12)controls.append(el("p","One first-order section (6 dB/oct) is also included."));
    }else{
      // The Qs are fixed by the chosen alignment, not independently tunable.
      const stages=highpassStages({...config,hz:Number.isFinite(config.hz)&&config.hz>=1&&config.hz<=40000?config.hz:20});
      const summary=el("p",`${stages.first?stages.first+" × first-order; ":""}${stages.qs.length?"Stage Q: "+stages.qs.map(q=>q.toFixed(3)).join(", "):""}`);
      summary.className="hr-highpass-note";controls.append(summary);
      controls.append(el("p",config.profile==="linkwitzRiley"?"−6 dB at the crossover frequency. Select Custom Q to set stage Qs.":"−3 dB at the cutoff. Select Custom Q to set stage Qs."));
    }
  }
  checkbox.addEventListener("change",()=>{enabled=checkbox.checked;render();notify();});
  render();
  return {get:()=>enabled?cleanHighpass(config):undefined,isEnabled:()=>enabled};
}
