const {pathLength,pathSamples,projectionDepth,projectionSpan,positive}=await import(new URL('./responsive-horn-profile.js'+new URL(import.meta.url).search,import.meta.url));
const {annotateStations}=await import(new URL('./station-annotations.js'+new URL(import.meta.url).search,import.meta.url));
const {stationControlLabel}=await import(new URL('./model-labels.js'+new URL(import.meta.url).search,import.meta.url));
const {drawDriverProfile}=await import(new URL('./schematic-driver-art.js'+new URL(import.meta.url).search,import.meta.url));
// Acoustically connected projection, not verified enclosure packing. Ground
// geometry in actual lengths and profiles. Optional necks/volumes stay in
// their actual driver-face order and use independent projected dimensions.
export function drawResponsiveConnectedHorn(model,template,state,groups,geometry,svg,{radius,driverDiameter,driverDepth}={}){
  const mode=template.mode;
  if(!['serial','serial-rear','offset','stubbed','compound'].includes(mode))return false;
  const main=groups.find(g=>g.id==='main'),front=groups.find(g=>g.id==='front'),rear=groups.find(g=>g.id==='rear'),stub=groups.find(g=>g.id==='stub');
  if(mode==='compound'?(!front||!rear):!main)return false;
  const V=state.values||{},W=500,H=300;
  const r=Math.max(12,Math.min(32,driverDiameter*.85)),motor=Math.max(16,Math.min(53,driverDepth*1.85));
  const g=svg('g',{'data-connected-horn-example':template.id,'data-illustrative':'true'}),annotations=[],avoid=[],extent=[];
  const line=(a,b,attrs={})=>{extent.push(a,b);g.append(svg('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,class:'hr-fold-wall',...attrs}));};
  const poly=(ps,attrs={})=>{extent.push(...ps);g.append(svg('polygon',{points:ps.map(p=>`${p.x},${p.y}`).join(' '),class:'hr-schematic-horn hr-fold-passage',...attrs}));};
  const path=(ps,attrs={})=>{extent.push(...ps);g.append(svg('polyline',{points:ps.map(p=>`${p.x},${p.y}`).join(' '),class:'hr-fold-wall',fill:'none',...attrs}));};
  const size=a=>projectionDepth(a,{min:13,span:86,reference:700});
  const stationF=(group,station)=>group.parts.slice(0,Math.max(0,station-1)).reduce((s,p)=>s+positive(p.l),0)/(pathLength(group.parts)||1);
  const point=(x,y)=>({x,y});
  const mount=(x,y,angle,index=1)=>{
    const c=Math.cos(angle),s=Math.sin(angle),node=svg('g',{'data-component':'driver','data-illustrative':'true','data-horn-driver':index});
    drawDriverProfile(node,(u,v)=>[x+u*motor*c-v*r*s,y+u*motor*s+v*r*c],svg);g.append(node);
    const corners=[0,motor].flatMap(u=>[-r,r].map(v=>point(x+u*c-v*s,y+u*s+v*c)));
    extent.push(...corners);avoid.push({l:Math.min(...corners.map(p=>p.x))-3,r:Math.max(...corners.map(p=>p.x))+3,t:Math.min(...corners.map(p=>p.y))-3,b:Math.max(...corners.map(p=>p.y))+3});
  };
  const chamber=(x,y,dir,c,label)=>{
    if(!c)return x;
    const len=projectionSpan(c.depth,{min:16,max:65,reference:20}),half=projectionDepth(c.diam*c.diam*Math.PI/4,{min:r,span:32,reference:700}),end=x+dir*len;
    const rightHalf=c.kind==='port'&&c.id==='port1'&&V.throat_flare&&V.throat_flare!=='Cyl'?size(main?.parts?.[0]?.a||c.area)/2:half;
    const a=point(x,y-rightHalf),b=point(end,y-half),d=point(end,y+half),e=point(x,y+rightHalf);
    const section={a:c.area,b:main?.parts?.[0]?.a||c.area,l:c.depth,profile:V.throat_flare||'Cyl'};
    const tapered=c.kind==='port'&&c.id==='port1'&&V.throat_flare&&V.throat_flare!=='Cyl';
    const upper=tapered?Array.from({length:17},(_,i)=>{const f=i/16,area=Math.PI*radius(section,1-f)**2;return point(x+dir*len*f,y-size(area)/2);}):[a,b];
    const lower=tapered?upper.map(p=>point(p.x,2*y-p.y)):[e,d];
    poly([...upper,...lower.slice().reverse()],{'data-acoustic-component':c.id,'data-volume-l':c.volume??0,'data-depth-cm':c.depth,'data-area-cm2':c.area??Math.PI*c.diam*c.diam/4,class:c.kind==='port'?'hr-schematic-port':'hr-schematic-chamber'});
    path(upper);path(lower);
    annotations.push({id:'component:'+c.id,component:c.id,label:c.id==='frontchamber'?'C1':c.id==='rearchamber'?'C2':c.id==='port1'?'P1':'P2',outer:point((x+end)/2,y-(half+rightHalf)/2),inner:point((x+end)/2,y+(half+rightHalf)/2),font:10,priority:1});
    if(c.id==='rearchamber'&&V.rear_kind==='lined'&&positive(V.Tal)>0){const v=Math.min(half*.38,positive(V.Tal)*1.2),w=Math.min(len*.4,v);poly([a,b,point(end,y-half+v),point(x,y-rightHalf+v)],{class:'hr-horn-lining','data-lining-thickness-cm':V.Tal});poly([e,d,point(end,y+half-v),point(x,y+rightHalf-v)],{class:'hr-horn-lining','data-lining-thickness-cm':V.Tal});poly([point(end,y-half+v),point(end-dir*w,y-half+v),point(end-dir*w,y+half-v),point(end,y+half-v)],{class:'hr-horn-lining','data-lining-thickness-cm':V.Tal});}
    return end;
  };
  const chamberOf=id=>geometry.find(p=>p.id===id);
  const cap=(x,y,h)=>line(point(x,y-h),point(x,y+h),{'data-end':'closed'});
  // Generic path mapped between fixed topological junctions, each input
  // segment drawn with its own flare law and actual relative length.
  function drawRun(group,position,normal,{closed=false,open=true,aperture=null}={}){
    const samples=pathSamples(group.parts,radius),rails=[],stations=[];
    const plane=(p)=>{const mid=position(p.f),n=normal(p.f),h=size(p.a)/2;return {p:mid,a:point(mid.x+n.x*h,mid.y+n.y*h),b:point(mid.x-n.x*h,mid.y-n.y*h)};};
    for(const sample of samples){const ps=sample.points.map(plane),a=ps.map(p=>p.a),b=ps.map(p=>p.b);
      poly([...a,...b.slice().reverse()],{'data-path-group-region':group.id,'data-horn-segment':sample.i+1});
      if(V.horn_filling==='all'&&Number(V.fill_tal)){const frac=Math.min(1,Math.abs(Number(V.fill_tal))/100),begin=Number(V.fill_tal)>0?1-frac:0,end=Number(V.fill_tal)>0?1:frac,profile=sample.points.filter((_,i)=>i/12>=begin&&i/12<=end);if(profile.length>1){const band=profile.map(plane);poly([...band.map(p=>p.a),...band.map(p=>p.b).reverse()],{class:'hr-horn-lining','data-fill-fraction':V.fill_tal});}}
      const wall=(pts,side)=>{
        if(!aperture||aperture.side!==side){path(pts,{'data-path-group-wall':group.id});return;}
        // Split the rail at the actual tee or driver opening. Interpolate
        // at the two ends of the cut, including when the opening lies in
        // the middle of a sampled interval.
        let run=[];const flush=()=>{if(run.length>1)path(run,{'data-path-group-wall':group.id});run=[];};
        for(let i=0;i<pts.length-1;i++){const p=pts[i],q=pts[i+1],cuts=[0,1];
          for(const x of [aperture.x-aperture.r,aperture.x+aperture.r]){const f=(x-p.x)/(q.x-p.x);if(f>0&&f<1)cuts.push(f);}
          cuts.sort((a,b)=>a-b);for(let j=1;j<cuts.length;j++){const f=cuts[j-1],h=cuts[j],mid=p.x+(q.x-p.x)*(f+h)/2;
            if(Math.abs(mid-aperture.x)<aperture.r){flush();continue;}const at=t=>point(p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t);
            if(!run.length)run.push(at(f));run.push(at(h));}}
        flush();
      };
      wall(a,'a');wall(b,'b');
      if(rails.length){const q=rails.at(-1);if(Math.hypot(q.a.x-a[0].x,q.a.y-a[0].y)>.001)line(q.a,a[0]);if(Math.hypot(q.b.x-b[0].x,q.b.y-b[0].y)>.001)line(q.b,b[0]);}
      rails.push(ps.at(-1));if(!stations.length)stations.push(ps[0]);stations.push(ps.at(-1));
    }
    stations.forEach((p,i)=>{const id=(group.stationOffset??1)+i;annotations.push({id:group.id+':'+id,label:stationControlLabel(group.scope,id),outer:p.a,inner:p.b,priority:i===0||i===stations.length-1?2:1});
      if(i&&i<stations.length-1)line(p.a,p.b,{class:'hr-fold-station','data-station':id});});
    if(stations.length){if(closed)line(stations[0].a,stations[0].b,{class:'hr-fold-closed','data-end':'closed'});if(open)line(stations.at(-1).a,stations.at(-1).b,{class:'hr-fold-mouth','data-end':'mouth'});}
    return stations;
  }
  const fch=chamberOf('frontchamber'),rch=chamberOf('rearchamber'),rp=chamberOf('rearport'),fp=chamberOf('port1');
  if(mode==='compound'){
    // Shared aperture between the independent front/rear loads. Offset
    // closed legs extend on their own sides and do not add fictitious ports.
    const x=250,y=150,fe=Math.max(1,Number(V.front_entry_station)||1),re=Math.max(1,Number(V.rear_entry_station)||1);
    const f=stationF(front,fe),rr=stationF(rear,re),fLen=projectionSpan(pathLength(front.parts),{min:70,max:205,reference:55}),rLen=projectionSpan(pathLength(rear.parts),{min:70,max:205,reference:55});
    // Separate runs in upper/lower half-plane, sharing one horizontal baffle.
    const run=(group,entry,length,sign)=>{
      const start=x-sign*length*entry,end=x+sign*length*(1-entry),dir=sign>0?1:-1;
      const samples=pathSamples(group.parts,radius);let last=null;const baseline=y;
      for(const sample of samples){const a=[],b=[];for(const p of sample.points){const xx=start+(end-start)*p.f,h=size(p.a);a.push(point(xx,baseline));b.push(point(xx,baseline+dir*h));}
        poly([...a,...b.slice().reverse()],{'data-path-group-region':group.id,'data-horn-segment':sample.i+1});path(b,{'data-path-group-wall':group.id});if(last)line(last,b[0]);last=b.at(-1);
        const st=sample.i+(group.stationOffset??1);annotations.push({id:group.id+':'+st,label:stationControlLabel(group.scope,st),outer:b[0],inner:a[0],priority:2});
        if(sample.i===samples.length-1){annotations.push({id:group.id+':'+(st+1),label:stationControlLabel(group.scope,st+1),outer:b.at(-1),inner:a.at(-1),priority:2});line(a.at(-1),b.at(-1),{class:'hr-fold-mouth','data-end':'mouth'});}
        if(sample.i===0&&entry>0)line(a[0],b[0],{'data-end':'closed'});
      }
      return [Math.min(start,end),Math.max(start,end)];
    };
    const a=run(front,f,fLen,1),b=run(rear,rr,rLen,-1);const low=Math.min(a[0],b[0],x-r),high=Math.max(a[1],b[1],x+r);
    line(point(low,y),point(x-r,y),{class:'hr-fold-shared-baffle'});line(point(x+r,y),point(high,y),{class:'hr-fold-shared-baffle'});
    // Optional chamber projection, included at respective driver faces.
    // These measured inputs are kept in readouts even when no assembly fit
    // exists; emit area/volume driven inline regions rather than ignore them.
    if(fch||rch){const q=(c,sign)=>{if(!c)return;const h=projectionSpan(c.depth,{min:8,max:38,reference:20}),w=size(Math.PI*c.diam*c.diam/4)/2;poly([point(x-w,y),point(x+w,y),point(x+w,y+sign*h),point(x-w,y+sign*h)],{class:'hr-schematic-chamber','data-acoustic-component':c.id});path([point(x-w,y),point(x-w,y+sign*h),point(x+w,y+sign*h),point(x+w,y)]);annotations.push({id:'component:'+c.id,component:c.id,label:c.id==='frontchamber'?'C1':'C2',outer:point(x-w,y+sign*h/2),inner:point(x+w,y+sign*h/2),font:10,priority:1});};q(fch,1);q(rch,-1);}
    mount(x,y,-Math.PI/2);
  }else{
    const length=pathLength(main.parts),span=projectionSpan(length,{min:135,max:330,reference:40}),start=mode==='offset'?58:150,end=start+span,y=mode==='stubbed'?94:mode==='offset'?156:144;
    const entry=mode==='offset'?Math.max(2,Number(V.entry_station)||2):mode==='stubbed'?Math.max(1,Number(V.stub_station)||1):1;
    const f=stationF(main,entry),x=start+span*f,side=mode==='offset'?'b':'a';
    const stationArea=entry>main.parts.length?main.parts.at(-1)?.b??0:main.parts[entry-1]?.a??0;
    const ap=mode==='stubbed'?Math.max(12,Math.min(35,size(stub?.parts?.[0]?.a)/2)):r;
    const position=f=>point(start+span*f,y),normal=()=>point(0,1);
    const stations=drawRun(main,position,normal,{closed:mode==='offset',aperture:mode==='offset'||mode==='stubbed'?{x,r:ap,side}:null});
    if(mode==='stubbed'&&stub){
      const yy=y+size(stationArea)/2,span2=projectionSpan(pathLength(stub.parts),{min:32,max:118,reference:18}),s=drawRun(stub,t=>point(x,yy+t*span2),()=>point(1,0),{open:false});
      if(s.length)line(s.at(-1).a,s.at(-1).b,{class:'hr-fold-closed','data-end':'closed'});
    }
    if(mode==='offset'){
      const yy=y-size(stationArea)/2;
      const delta=fch?projectionSpan(fch.depth,{min:10,max:32,reference:10}):0;
      if(fch){poly([point(x-r,yy),point(x+r,yy),point(x+r,yy-delta),point(x-r,yy-delta)],{class:'hr-schematic-chamber','data-acoustic-component':fch.id});path([point(x-r,yy),point(x-r,yy-delta)]);path([point(x+r,yy),point(x+r,yy-delta)]);annotations.push({id:'component:frontchamber',component:'frontchamber',label:'C1',outer:point(x-r,yy-delta/2),inner:point(x+r,yy-delta/2),font:10,priority:1});}
      if(rch){const h=projectionSpan(rch.depth,{min:30,max:78,reference:24}),ww=size(Math.PI*rch.diam*rch.diam/4)/2+r,a=yy-delta,b=a-h;poly([point(x-ww,a),point(x+ww,a),point(x+ww,b),point(x-ww,b)],{class:'hr-schematic-chamber','data-acoustic-component':rch.id});if(V.rear_kind==='lined'&&positive(V.Tal)>0){const v=Math.min(h*.4,ww*.3,positive(V.Tal)*1.2);poly([point(x-ww,a),point(x-ww,b),point(x+ww,b),point(x+ww,a),point(x+ww-v,a),point(x+ww-v,b+v),point(x-ww+v,b+v),point(x-ww+v,a)],{class:'hr-horn-lining','data-lining-thickness-cm':V.Tal});}path([point(x-ww,a),point(x-ww,b),point(x+ww,b),point(x+ww,a)]);annotations.push({id:'component:rearchamber',component:'rearchamber',label:'C2',outer:point(x-ww,(a+b)/2),inner:point(x+ww,(a+b)/2),font:10,priority:1});}
      mount(x,yy-delta,-Math.PI/2);
    }else{
      let driveX=start;
      if(fp)driveX=chamber(driveX,y,-1,fp);if(fch)driveX=chamber(driveX,y,-1,fch);
      if(rch){const back=chamber(driveX,y,-1,rch);if(rp){const mouth=chamber(back,y,-1,rp);line(point(mouth,y-size(rp.area)/2),point(mouth,y+size(rp.area)/2),{class:'hr-fold-mouth'});}else cap(back,y,size(Math.PI*rch.diam*rch.diam/4)/2);}
      mount(driveX,y,Math.PI);
    }
  }
  annotateStations(g,annotations,svg,{width:W,maxY:H-10,avoid});
  model.replaceChildren(svg('title',{},`${template.label||template.id} · connected illustrative cutaway`),g);
  const l=Math.min(...extent.map(p=>p.x)),r0=Math.max(...extent.map(p=>p.x)),top=Math.min(...extent.map(p=>p.y)),bottom=Math.max(...extent.map(p=>p.y));
  const vw=Math.max(365,r0-l+66),vh=Math.max(205,bottom-top+70);
  model.setAttribute('viewBox',`${(l+r0-vw)/2} ${(top+bottom-vh)/2} ${vw} ${vh}`);model.setAttribute('aria-label',`${template.label||template.id} · connected illustrative cutaway; not to scale`);model.setAttribute('data-illustrative','true');model.setAttribute('data-connected-horn-example',template.id);
  return true;
}
