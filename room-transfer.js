export function roomOverlay(result,roomGain) {
  if(!roomGain||roomGain.enabled===false)return;
  const dry = result.charts.power.find(x=>x.unit==='dB' && x.id==='spl') || result.charts.power.find(x=>x.unit==='dB');
  if(!dry) return;
  const samples=roomGain.records?.length ? roomGain.records :
    roomGain.freq.map((f,i)=>[f,roomGain.gainDb[i]]).filter(([,v])=>Number.isFinite(v));
  function gainAt(f) {
    if(!samples.length||f<samples[0][0]||f>samples.at(-1)[0])return null;
    let lo=0,hi=samples.length-1;
    while(lo<hi){const mid=(lo+hi)>>1; if(samples[mid][0]<f)lo=mid+1;else hi=mid;}
    if(samples[lo][0]===f||lo===0)return samples[lo][1];
    const [x,a]=samples[lo-1], [y,b]=samples[lo];
    return a+(f-x)*(b-a)/(y-x);
  }
  const gains=result.freq.map(gainAt);
  const values=result.freq.map((f,i)=>{
    const gain=gains[i], source=dry.values[i];
    return Number.isFinite(gain)&&Number.isFinite(source)?source+gain:null;
  });
  if(values.some(Number.isFinite)){
    result.roomTransfer=gains;
    result.charts.power.push({id:'room-gain',label:'SPL + room',unit:'dB',values});
  }
  else (result.warnings ||= []).push('The room-gain profile has no usable overlap with this frequency sweep.');
}

// Estimated rear-cargo to driver response relative to 2π at 1 m, not a measurement.
export const tourX={
  name:"TourX · rear cargo to driver (estimate)",
  freq:[15,20,25,30,35,40,45,50,55,60,65,70,75,80,90,100],
  gainDb:[21,18,15,13,12,12,12,11,9,6,3,3,4,4,3,2]
};

export function renderTransfer(host,profile,setProfile,importFile){
  const node=(tag,text)=>{
    const e=document.createElement(tag);
    if(text)e.textContent=text;
    return e;
  };
  const label=node("label"), toggle=node("input"), actions=node("div");
  toggle.type="checkbox";
  toggle.disabled=!profile;
  toggle.checked=!!profile&&profile.enabled!==false;
  toggle.onchange=()=>setProfile({...profile,enabled:toggle.checked});
  label.append(toggle," Apply to SPL and maximum SPL");
  const button=(caption,action)=>{
    const b=node("button",caption);
    b.type="button";
    b.onclick=action;
    actions.append(b);
  };
  button("Import TXT / FRD",importFile);
  button("Load TourX estimate",()=>setProfile({...tourX,enabled:toggle.checked}));
  if(profile)button("Clear",()=>setProfile(null));
  const summary=node("div",profile?.name||"No profile loaded");
  const help=node("p","Use increasing Hz and relative dB, separated by spaces or tabs. 0 dB leaves the baseline unchanged. Linear in Hz within the profile only. Power and excursion stay unchanged.");
  host.replaceChildren(node("legend","Room & cabin gain"),label,summary,actions,help);
  if(profile){
    const data=profile.records?.length?profile.records:profile.freq.map((f,i)=>[f,profile.gainDb[i]]).filter(r=>Number.isFinite(r[1]));
    const details=node("details");
    details.append(node("summary",data[0]?.[0]+"–"+data.at(-1)?.[0]+" Hz · View profile"),
      node("pre",data.map(([f,g])=>f+" Hz    "+g+" dB").join("\n")));
    if(profile.name===tourX.name)details.prepend(node("p","Estimated for 2π at 1 m with the rear seats up and hatch closed."));
    host.append(details);
  }
}
