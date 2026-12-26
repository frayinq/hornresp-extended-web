// Orthographic side elevation of the complete driver, not a cross-section.
// x=0 is the exact mounting plane, x=1 is the entered mounting depth,
// y=-1..1 is the entered frame radius. Every mark is exterior artwork.
const symmetric=(commands,sign)=>commands.map(([cmd,...coords])=>[cmd,...coords.map((v,i)=>i%2?v*sign:v)]);
const P=(points)=>[['M',...points[0]],...points.slice(1).map(p=>['L',...p]),['Z']];
// The diaphragm is seen through the basket windows as a solid dark exterior
// surface, with only the outside profile visible. No dome/coil cutaway.
const cone=[['M',.095,-.79],['Q',.18,-.72,.29,-.55],['L',.59,-.22],['L',.59,.22],['L',.29,.55],['Q',.18,.72,.095,.79],['Z']];
// Two side ribs define the outer cast basket silhouette. A near-side central
// spoke crosses in front of the diaphragm and the windows stay open.
const basket=[['M',.055,.965],['L',.145,.965],['Q',.22,.90,.28,.83],['L',.64,.45],['L',.73,.41],['L',.73,.32],['L',.62,.35],['L',.21,.78],['Q',.145,.865,.055,.86],['Z']];
const centerSpoke=P([[.07,-.105],[.21,-.10],[.65,-.065],[.73,-.065],[.73,.065],[.65,.065],[.21,.10],[.07,.105]]);
// Continuous frame flange and the subtle shallow surround band behind it.
const flange=P([[0,-1],[.06,-1],[.06,1],[0,1]]);
const rim=[['M',0,-1],['L',0,1]];
const surround=[['M',.06,-.87],['Q',.115,-.82,.115,-.70],['L',.115,.70],['Q',.115,.82,.06,.87],['Z']];
// The existing motor dimensions remain intact; no internal voice coil/cutaway.
const magnet=P([[.74,-.40],[.93,-.40],[.93,.40],[.74,.40]]);
const topPlate=P([[.69,-.43],[.755,-.43],[.755,.43],[.69,.43]]);
const backPlate=P([[.925,-.43],[1,-.43],[1,.43],[.925,.43]]);
export const driverProfileParts=Object.freeze([
  {part:'cone',cls:'hr-direct-cone hr-driver-cone-silhouette',commands:cone},
  ...[-1,1].map(sign=>({part:'basket',cls:'hr-direct-driver-basket',commands:symmetric(basket,sign)})),
  {part:'basket-spoke',cls:'hr-direct-driver-basket hr-driver-basket-spoke',commands:centerSpoke},
  {part:'magnet',cls:'hr-direct-motor hr-driver-magnet',commands:magnet},
  {part:'front-plate',cls:'hr-direct-motor hr-driver-plate',commands:topPlate},
  {part:'back-plate',cls:'hr-direct-motor hr-driver-plate',commands:backPlate},
  {part:'surround',cls:'hr-driver-surround',commands:surround},
  {part:'mounting-flange',cls:'hr-driver-flange',commands:flange},
  {part:'mounting-rim',cls:'hr-direct-driver-rim',commands:rim}
].map(Object.freeze));
export function driverProfilePaths(project){
  return driverProfileParts.map(({part,cls,commands})=>{
    const d=commands.map(([op,...coords])=>{
      if(op==='Z')return 'Z';
      const points=[];
      for(let i=0;i<coords.length;i+=2){
        const p=project(coords[i],coords[i+1]);points.push(Number(p[0]).toFixed(3)+','+Number(p[1]).toFixed(3));
      }
      return op+points.join(' ');
    }).join(' ');
    return {d,class:cls,'data-driver-detail':part};
  });
}
export function drawDriverProfile(host,project,svg){
  const g=svg('g',{class:'hr-driver-profile','data-driver-art':'side-elevation'});
  for(const path of driverProfilePaths(project))g.append(svg('path',path));
  host.append(g);return g;
}
