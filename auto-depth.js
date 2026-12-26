const {directSizeLayout}=await import(new URL('./direct-size-model.js'+new URL(import.meta.url).search,import.meta.url));
const positive=n=>Number.isFinite(n)&&n>0;
const diam=a=>2*Math.sqrt(a/Math.PI);
/** Explicit opt-in. Derive actual model chamber depths from a clear candidate;
 * never mutate record or acoustic inputs on an unsuccessful/invalid search. */
export function proposeAutoDepth(record,template,previousLayout=null,routing,onFailure){
  if(record?.id!=='bp6s')return null;
  const v=record.values||{};
  if(!['Vc1','Vc2','Lc1','Lc2','Ap1','Ap2','Lp1','Lp2','Sd'].every(k=>positive(v[k]))){onFailure?.({reason:'Missing or zero geometry',detail:'Both chambers, ports and the driver require positive dimensions for Auto depth.'});return null;}
  const parts=[],depthBounds={};
  for(const i of [1,2]){
    const id='chamber'+i,volume=v['Vc'+i],depth=v['Lc'+i],p=template?.params?.find(p=>p.key==='Lc'+i),offset=Number(v['Lo'+i]??0);
    if(!Number.isFinite(offset)||offset<0){onFailure?.({reason:`Invalid Lo${i}`,detail:"Driver offset must be a nonnegative finite value."});return null;}
    depthBounds[id]={min:Math.max(Number(p?.min)||.01,offset),max:Number(p?.max)||500};
    parts.push({id,label:'Chamber '+i,kind:'chamber',volume,depth,diam:diam(volume*1000/depth)});
    const area=v['Ap'+i],length=v['Lp'+i];parts.push({id:'port'+i,label:'Port '+i,kind:'port',area,depth:length,diam:diam(area)});
  }
  const layout=directSizeLayout({id:'bp6s',parts,driverArea:v.Sd,driverExcursionCm:positive(v.Xmax)?v.Xmax/10:0,driverDimensions:record.hornrespDriver?.dimensionsCm,autoLayout:true,depthBounds,previousLayout,routing,reportFitFailure:onFailure,acousticOffsets:[1,2].map(i=>({key:'Lo'+i,offset:Number(v['Lo'+i]??0),depth:v['Lc'+i]}))});
  if(!layout?.autoLayout||layout.notes.length||layout.mounts.some(m=>!m.apertureFits||!m.depthFits||!m.routeFits))return null;
  const depths=Object.fromEntries(layout.chambers.map(c=>['Lc'+c.part.id.slice(-1),c.part.depth]));
  if(!positive(depths.Lc1)||!positive(depths.Lc2))return null;
  return {depths,layout};
}
