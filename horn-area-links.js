/** UI-only area-link policy. Native solver always receives explicit a/b areas.
 * The catalog splits PH paths into groups for control of the native junctions.
 * Consult hornresp_topologies.py::paraflex_horn_load before changing these:
 * PH1/2 concatenate loopMiddle+loopExit; PH3/4 solve them separately.
 * Main vs loop, compound front vs rear, and stub tee vs stub are NEVER linked.
 */
const PH_MAIN=[["mainClosed","mainBetween"],["mainBetween","mainMouth"]];
const PH_LOOP=[["loopClosed","loopMiddle"]];
const ref=(group,index,side)=>({group,index,side});
export const endpointKey=({group,index,side})=>JSON.stringify([group,index,side]);
const rows=(state,group)=>state.sections?.[group]??[];
const acceptsLinks=path=>path.continuous!==false&&path.linkAreas!==false;
export function supportsSteppedSegments(model){
  return model?.family==="horn"&&(model.sections||[]).some(path=>acceptsLinks(path)&&((path.max??path.items?.length??0)>1||model.mode==="paraflex"));
}
export function serialAreaPairs(model,state){
  if(!supportsSteppedSegments(model))return [];
  const paths=model.sections||[],pairs=[];
  for(const path of paths){
    const list=rows(state,path.group);
    if(!acceptsLinks(path))continue;
    for(let i=1;i<list.length;i++)pairs.push([ref(path.group,i-1,"b"),ref(path.group,i,"a")]);
  }
  if(model.mode==="paraflex"){
    const topology=String(model.topology||model.id).toUpperCase();
    const joins=[...PH_MAIN,...PH_LOOP,...(["PH1","PH2"].includes(topology)?[["loopMiddle","loopExit"]]:[])];
    for(const [left,right] of joins){
      const a=paths.find(p=>p.group===left),b=paths.find(p=>p.group===right);
      const n=rows(state,left).length;
      if(a&&b&&acceptsLinks(a)&&acceptsLinks(b)&&n&&rows(state,right).length)pairs.push([ref(left,n-1,"b"),ref(right,0,"a")]);
    }
  }
  return pairs;
}
function area(state,r){return rows(state,r.group)[r.index]?.[r.side];}
export function unequalSerialAreas(model,state){
  return serialAreaPairs(model,state).some(([a,b])=>area(state,a)!==area(state,b));
}
export function allowSteppedSegments(model,state){
  return supportsSteppedSegments(model)&&(state.allowSteppedSegments===true||unequalSerialAreas(model,state));
}
/** Normalize only the UI preference, not any area, length or profile. */
export function normalizeSteppedSegments(model,state){
  if(allowSteppedSegments(model,state))state.allowSteppedSegments=true;
  else delete state.allowSteppedSegments;
  return state;
}
export function setAllowSteppedSegments(model,state,enabled){
  if(!supportsSteppedSegments(model))return false;
  if(enabled){state.allowSteppedSegments=true;return true;}
  // Smooth only actual discontinuities. Use the nearest native station on
  // either side of the joint (the two neighboring segment endpoints), and
  // interpolate equivalent radius over their actual acoustic lengths.
  // sqrt(area) is proportional to equivalent radius; pi cancels.
  // Calculate every target from the original record before writing any area.
  const pairs=serialAreaPairs(model,state),groups=new Map(),endpoints=new Map();
  function add(r){const k=endpointKey(r);if(!groups.has(k)){groups.set(k,k);endpoints.set(k,r);}return k;}
  function root(k){let r=k;while(groups.get(r)!==r)r=groups.get(r);while(groups.get(k)!==k){const next=groups.get(k);groups.set(k,r);k=next;}return r;}
  function join(a,b){const x=root(add(a)),y=root(add(b));if(x!==y)groups.set(y,x);}
  for(const [a,b] of pairs)join(a,b);
  // A real cylindrical section has one area throughout; a shared joint
  // adjustment propagates only within this genuine physical constraint.
  for(const p of model.sections||[])for(const [i,segment] of rows(state,p.group).entries())
    if(segment.profile==="Cyl")join(ref(p.group,i,"a"),ref(p.group,i,"b"));
  const positive=n=>Number.isFinite(n)&&n>0;
  const targets=new Map();
  for(const [a,b] of pairs){
    const oldA=area(state,a),oldB=area(state,b);
    if(oldA===oldB)continue;
    // Native areas should be positive. Preserve the usable side if legacy
    // data has one invalid side; never invent a positive area if both fail.
    const valid=[oldA,oldB].filter(positive);
    if(!valid.length)continue;
    const low=Math.min(...valid),high=Math.max(...valid);
    const left=rows(state,a.group)[a.index],right=rows(state,b.group)[b.index];
    const ra=Math.sqrt(left.a),rb=Math.sqrt(right.b);
    const local=positive(left.a)&&positive(right.b)&&positive(left.l)&&positive(right.l)?
      (ra*right.l+rb*left.l)/(left.l+right.l):null;
    const radius=local??(Math.sqrt(low)+Math.sqrt(high))/2;
    const value=Math.min(high,Math.max(low,radius**2));
    const key=root(add(a));if(!targets.has(key))targets.set(key,[]);
    targets.get(key).push({value,low,high});
  }
  const plan=new Map();
  for(const [key,list] of targets){
    // Ordinarily each component has exactly one stepped joint. Multiple
    // targets can share a cylinder chain: all must use one physical area.
    // Fit one radius to the precomputed targets and honor the intersection
    // of their step intervals. If disjoint, the least-squares compromise
    // (mean of local radii) preserves the cylinders and the mode.
    const low=Math.max(...list.map(t=>t.low)),high=Math.min(...list.map(t=>t.high));
    const radius=list.reduce((n,t)=>n+Math.sqrt(t.value),0)/list.length;
    const value=list.length===1?list[0].value:low<=high?
      Math.min(high,Math.max(low,radius**2)):radius**2;
    plan.set(key,value);
  }
  for(const [key,r] of endpoints){const value=plan.get(root(key));if(value!==undefined)rows(state,r.group)[r.index][r.side]=value;}
  delete state.allowSteppedSegments;return true;
}
/** One control node per serial equal-area joint when steps off. In step mode,
 * each endpoint stays distinct even when its current area happens to match.
 * Cylinders remain genuinely constrained during edits, regardless of step mode.
 */
export function createHornAreaModel(model,state){
  const byEndpoint=new Map(),pairs=serialAreaPairs(model,state),steps=allowSteppedSegments(model,state);
  const partnerByRef=new Map(pairs.flatMap(([a,b])=>[[endpointKey(a),b],[endpointKey(b),a]]));
  for(const path of model.sections||[])for(const [i] of rows(state,path.group).entries())for(const side of ["a","b"]){
    const r=ref(path.group,i,side),key=endpointKey(r),n={refs:[r]};byEndpoint.set(key,n);
  }
  if(!steps){
    for(const [a,b] of pairs){
      const k1=endpointKey(a),k2=endpointKey(b),n=byEndpoint.get(k1),m=byEndpoint.get(k2);
      if(n===m||!n||!m)continue;
      n.refs.push(...m.refs);
      for(const r of m.refs)byEndpoint.set(endpointKey(r),n);
    }
  }
  const get=(group,index,side)=>byEndpoint.get(endpointKey(ref(group,index,side)));
  function set(node,value){
    if(!node||!Number.isFinite(value)||value<=0)return [];
    const seen=new Set(),todo=[node];
    while(todo.length){
      const n=todo.pop();if(!n||seen.has(n))continue;seen.add(n);
      for(const r of n.refs){
        const segment=rows(state,r.group)[r.index];
        segment[r.side]=value;
        if(segment.profile==="Cyl")todo.push(get(r.group,r.index,r.side==="a"?"b":"a"));
      }
      n.sync?.(value);
    }
    return [...seen];
  }
  const partnerFor=node=>partnerByRef.get(endpointKey(node.refs[0]));
  // Same visible upstream row in both modes. In step mode attach the exact
  // downstream node as a second compact control, never another station row.
  function rowsFor(group){
    const displayed=new Set(),out=[];
    for(const [i] of rows(state,group).entries())for(const side of ["a","b"]){
      const n=get(group,i,side),r=n.refs[0],partner=partnerFor(n);
      if(displayed.has(n)||r.group!==group||steps&&r.side==="a"&&partner)continue;
      displayed.add(n);
      out.push({node:n,partner,step:steps&&r.side==="b"&&partner?get(partner.group,partner.index,partner.side):null});
    }
    return out;
  }
  return {get,set,area:n=>area(state,n?.refs[0]),steps,rowsFor,partnerFor};
}
