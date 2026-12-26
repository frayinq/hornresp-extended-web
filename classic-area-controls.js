/** Preserve the pre-Experimental per-path Hornresp editor exactly.
 * Legacy equal endpoints share one local node (or explicit continuous flag);
 * unequal endpoints get the legacy upstream/downstream controls. This is
 * presentation/interaction only; no cross-path merge or step preference. */
export function createClassicAreaModel(model,state){
 const nodes=new Map(),paths=model.sections??[],key=(group,index,side)=>JSON.stringify([group,index,side]);
 const row=(r)=>state.sections[r.group][r.index];
 const get=(group,index,side)=>nodes.get(key(group,index,side));
 for(const p of paths){
  const list=state.sections[p.group]??[],offset=p.stationOffset??1;
  const add=(index,side,label,tip)=>{const node={label,tip,refs:[{group:p.group,index,side}]};nodes.set(key(p.group,index,side),node);return node};
  if(!list.length)continue;
  add(0,"a","S"+offset,"Start area at the entrance to this path.");
  for(let i=1;i<list.length;i++){
   const label="S"+(offset+i);
   const linked=p.continuous!==false&&p.linkAreas!==false&&(p.continuous===true||p.linkAreas===true||list[i-1].b===list[i].a);
   if(linked){const n=add(i-1,"b",label,"Shared cross-sectional area at the junction of the adjoining segments.");n.refs.push({group:p.group,index:i,side:"a"});nodes.set(key(p.group,i,"a"),n);}
   else{add(i-1,"b",label+" (upstream)","Area on the upstream side of this stepped junction.");add(i,"a",label+" (downstream)","Area on the downstream side of this stepped junction.");}
  }
  add(list.length-1,"b","S"+(offset+list.length),"Terminal cross-sectional area at the end of the path.");
 }
 function set(node,value){
  const seen=new Set(),pending=[node];
  while(pending.length){const n=pending.pop();if(!n||seen.has(n))continue;seen.add(n);
   for(const r of n.refs){row(r)[r.side]=value;if(row(r).profile==="Cyl")pending.push(get(r.group,r.index,r.side==="a"?"b":"a"));}
   n.sync?.(value);
  }
 }
 function rowsFor(group){
  const seen=new Set(),out=[];
  for(const [i] of (state.sections[group]??[]).entries())for(const side of ["a","b"]){
   const n=get(group,i,side);if(seen.has(n))continue;seen.add(n);out.push({node:n,partner:null,step:null});
  }return out;
 }
 return {get,set,rowsFor,area:n=>row(n.refs[0])[n.refs[0].side],partnerFor:()=>null,steps:false};
}
