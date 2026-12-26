// Optional test-only adapter. Supply a local libavoid-js 0.5.0 instance.
export function orthogonal(A){
 const flags=A.ConnDirFlag;
 const endpoint=([x,y],[u,v])=>({x,y,directions:x===u?(v>y?flags.ConnDirDown:flags.ConnDirUp):(u>x?flags.ConnDirRight:flags.ConnDirLeft)});
 return (seed,obstacle)=>{
  const router=new A.Router(A.RouterFlag.OrthogonalRouting);
  try{
   router.addShape(obstacle);
   const edge=router.addConnector(endpoint(seed[0],seed[1]),endpoint(seed.at(-1),seed.at(-2)));
   router.processTransaction();
   return edge.displayRoute().map(({x,y})=>[x,y]);
  }finally{router.delete();}
 };
}

// Discover an escape side for opposite faces. Stubs point away from the
// rooms. Inflate the obstacles by half a bore. A freely routed central
// connector can be too long, too short, or use an unsupported topology.
export function bridgeRouter(A){
 return ({a,b,r,bend,depth,obstacles})=>{
  const j=a.axis==='x'?0:1,k=1-j;
  const stub=m=>m.point.map((v,i)=>v+bend*m.normal[i]);
  const p=stub(a),q=stub(b);
  if(Math.abs(p[j]-q[j])+Math.abs(p[k]-q[k])+2*bend>depth)return [];
  const router=new A.Router(A.RouterFlag.OrthogonalRouting);
  try{
   for(const o of obstacles)router.addShape({x:o.x0-r,y:o.y0-r,width:o.x1-o.x0+2*r,height:o.y1-o.y0+2*r});
   const edge=router.addConnector({x:p[0],y:p[1]},{x:q[0],y:q[1]});
   router.processTransaction();
   const pts=edge.displayRoute().map(({x,y})=>[x,y]);
   if(pts.length!==4||pts[1][j]!==p[j]||pts[2][j]!==q[j]||pts[1][k]!==pts[2][k])return [];
   const sign=Math.sign(pts[1][k]-p[k]);
   if(!sign||sign!==Math.sign(pts[2][k]-q[k]))return [];
   const used=2*bend+pts.slice(1).reduce((sum,v,i)=>sum+Math.hypot(v[0]-pts[i][0],v[1]-pts[i][1]),0);
   if(used>depth)return [];
   pts[1][k]+=sign*(depth-used)/2;
   pts[2][k]=pts[1][k];
   return [[a.point,...pts,b.point]];
  }finally{router.delete();}
 };
}
export function avoidAdapter(A){
 return Object.assign(orthogonal(A),{bridge:bridgeRouter(A)});
}
