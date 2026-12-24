const ns = 'http://www.w3.org/2000/svg';
const width = 552;
const labels = {
  driver:'Driver', passive:'Passive radiator', chamber:'Chamber', junction:'Junction', station:'Station',
  closed:'Closed end', mouth:'Mouth', port:'Port', air:'Open air'
};
const edgeLabels = {duct:'Duct',port:'Port',wire:'Baffle annotation',driver:'Driver connection',
  diaphragm:'Passive radiator connection',connection:'Acoustic connection',coupling:'Acoustic coupling'};
const nodeKinds = new Set(Object.keys(labels));
const edgeKinds = new Set(Object.keys(edgeLabels));
const directions = {right:0,down:90,left:180,up:-90};
let count=0;

function svg(name, attrs={}, content) {
  const el=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  if(content!=null) el.textContent=content;
  return el;
}
function html(name, cls, content) {
  const el=document.createElement(name);
  if(cls) el.className=cls;
  if(content!=null) el.textContent=content;
  return el;
}
const validNumber = n => typeof n==='number' && Number.isFinite(n);
const digits = n => +n.toFixed(2);
const bounded = (n,lo,hi,fallback) => validNumber(n)?Math.max(lo,Math.min(n,hi)):fallback;
const keyOf = point => digits(point.x)+','+digits(point.y);
const vx = (a,b) => ({x:b.x-a.x,y:b.y-a.y});
const mag = v => Math.hypot(v.x,v.y);
const unit = v => {const m=mag(v)||1; return {x:v.x/m,y:v.y/m};};
const norm = v => ({x:-v.y,y:v.x});
const shift = (p,n,d) => ({x:p.x+n.x*d,y:p.y+n.y*d});
const dot = (a,b) => a.x*b.x+a.y*b.y;
const pathOf = points => points.length?'M'+points.map(keyOf).join(' L'):'';
const readable = n => n.label || (n.kind==='station'?n.id:labels[n.kind]) || n.id;

// Keep taper widths continuous around topology elbows and cap acute mitres.
function ductBand(points,startWidth,endWidth) {
  const cumLength=[0];
  for(let i=1;i<points.length;i++) cumLength.push(cumLength.at(-1)+mag(vx(points[i-1],points[i])));
  const total=cumLength.at(-1)||1;
  const sides=points.map((p,i)=>{
    const before=norm(unit(vx(points[Math.max(0,i-1)],points[i||1])));
    const after=i===points.length-1?before:norm(unit(vx(p,points[i+1])));
    let bisector=unit({x:before.x+after.x,y:before.y+after.y});
    if(!mag(bisector)) bisector=after;
    const halfWidth=(startWidth+(endWidth-startWidth)*cumLength[i]/total)/2;
    const span=halfWidth/Math.max(.5,Math.abs(dot(bisector,after)));
    return [shift(p,bisector,span),shift(p,bisector,-span)];
  });
  return pathOf([...sides.map(side=>side[0]),...sides.map(side=>side[1]).reverse()])+' Z';
}

function chamberEdge(node,next) {
  if(node.kind!=='chamber') return node;
  const v=unit(vx(node,next));
  if(!mag(v)) return node;
  const dx=(node.boxW/2)/Math.max(.001,Math.abs(v.x));
  const dy=(node.boxH/2)/Math.max(.001,Math.abs(v.y));
  return shift(node,v,Math.min(dx,dy));
}

function textParts(label, wrap) {
  if(!wrap || label.length<=18 || !label.includes(' ')) return [label];
  const parts=label.split(' · ');
  if(parts.length===2) return parts;
  const words=label.split(/\s+/);
  let split=1,error=Infinity;
  for(let i=1;i<words.length;i++){
    const difference=Math.abs(words.slice(0,i).join(' ').length-words.slice(i).join(' ').length);
    if(difference<error){split=i;error=difference;}
  }
  return [words.slice(0,split).join(' '),words.slice(split).join(' ')];
}
function labelWidth(parts, style, ruler) {
  const size=style==='edge'?14:15;
  if(ruler) ruler.font=`${style==='edge'?550:600} ${size}px system-ui, sans-serif`;
  return Math.max(...parts.map(part=>ruler?ruler.measureText(part).width+2:
    [...part].reduce((w,c)=>w+(/[il1 .·]/.test(c)?4:/[MW]/.test(c)?12:7.7),0)))+2;
}
function labelBox(item,x,y) {
  const left=x-(item.anchor==='end'?item.w:item.anchor==='middle'?item.w/2:0);
  return {left,right:left+item.w,top:y-12,bottom:y+3+(item.parts.length-1)*16};
}
function intersects(a,b,xPad=0,yPad=0) {
  return a.right+xPad>b.left && b.right+xPad>a.left && a.bottom+yPad>b.top && b.bottom+yPad>a.top;
}
// Test the connection itself rather than the bounding rectangle of a diagonal.
function segmentHits(a,b,box,pad) {
  const v=vx(a,b);
  let lo=0,hi=1;
  for(const [start,delta,min,max] of [[a.x,v.x,box.left-pad,box.right+pad],[a.y,v.y,box.top-pad,box.bottom+pad]]){
    if(Math.abs(delta)<.001){if(start<min || start>max)return false;continue;}
    const t1=(min-start)/delta,t2=(max-start)/delta;
    lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
    if(lo>hi)return false;
  }
  return true;
}
function preferredAnchor(item, boxWidth, height) {
  const left=item.anchor==='end'?item.w:item.anchor==='middle'?item.w/2:0;
  const x=Math.max(4+left,Math.min(boxWidth-4-item.w+left,item.x));
  const y=Math.max(15,Math.min(item.y,height-7-(item.parts.length-1)*16));
  return {x,y};
}

function placeLabels(list, obstacles, paths, boxWidth, height) {
  const ruler=document.createElement('canvas').getContext?.('2d');
  const placed=[];
  let bottom=height;
  for(const label of list){
    label.parts=textParts(label.label,label.wrap);
    label.w=labelWidth(label.parts,label.style,ruler);
  }
  // Fix text inside chambers first. Keep station labels closer to their symbols
  // than length labels, which have more leeway to slide along the same duct.
  for(const label of list.sort((a,b)=>a.priority-b.priority||a.x-b.x||a.y-b.y)){
    const origin=preferredAnchor(label,boxWidth,height);
    let winner=null;
    const vertical=label.alignment==='above'?-1:label.alignment==='below'?1:
      label.y < label.feature.y?-1:1;
    const shiftsX=[0,-8,8,-15,15,-24,24,-36,36,-50,50];
    const shiftsY=[0,8,-8,15,-15,22,-22,31,-31,42,-42,56,-56,72,-72];
    if(label.alignment==='inside'){
      const box=labelBox(label,origin.x,origin.y);
      winner={...origin,box,cost:0};
    } else for(const sx of shiftsX) for(const sy of shiftsY){
      const point=preferredAnchor({...label,x:origin.x+sx,y:origin.y+vertical*sy},boxWidth,height);
      const box=labelBox(label,point.x,point.y);
      if(placed.some(item=>intersects(box,item.box,8,6))) continue;
      const penalty=obstacles.reduce((cost,item)=>cost+(intersects(box,item.box,2,2)?item.cost:0),0)
        + paths.reduce((cost,part)=>cost+(segmentHits(part.a,part.b,box,part.pad)?65:0),0);
      const dx=point.x-origin.x,dy=point.y-origin.y;
      const cost=Math.abs(dx)*1.16+Math.abs(dy)+(sy<0&&label.priority===1?6:0)+penalty;
      if(!winner||cost<winner.cost) winner={...point,box,cost};
    }
    if(!winner) {
      const y=bottom+18;
      const x=origin.x;
      const box=labelBox(label,x,y);
      bottom=box.bottom+8;
      winner={x,y,box,cost:Infinity};
    }
    placed.push({...label,...winner,origin});
  }
  return {placed,height:bottom};
}

function drawLabels(placed, leaders, layer) {
  for(const item of placed){
    const {x,y,anchor,style,origin,box}=item;
    const movement=Math.hypot(x-origin.x,y-origin.y);
    if(movement>=20 && item.alignment!=='inside'){
      const midpoint={x:(box.left+box.right)/2,y:(box.top+box.bottom)/2};
      const size=item.priority===1?10:3;
      const start=shift(item.feature,unit(vx(item.feature,midpoint)),size);
      const end={x:Math.min(box.right+2,Math.max(box.left-2,start.x)),
        y:Math.min(box.bottom+2,Math.max(box.top-2,start.y))};
      if(mag(vx(start,end))>=8) leaders.append(svg('path',{d:pathOf([start,end]),class:'hr-topo-leader','aria-hidden':'true'}));
    }
    const el=svg('text',{x,y,class:'hr-topo-label hr-topo-'+style+'-label','text-anchor':anchor,
      'data-label-box':[box.left,box.top,box.right,box.bottom].map(digits).join(' ')});
    for(const [i,part] of item.parts.entries()) el.append(svg('tspan',{x,dy:i?16:0},part));
    layer.append(el);
  }
}

function drawNode(parent,node,adjacent,queue,classic=false) {
  const {x,y,kind}=node;
  const block=node.kind==='chamber';
  const angle=validNumber(directions[node.direction])?directions[node.direction]:adjacent
    ? Math.atan2((y-adjacent.y)*(kind==='driver'?-1:1),(x-adjacent.x)*(kind==='driver'?-1:1))*180/Math.PI
    : 0;
  const group=svg('g',{class:'hr-topo-node hr-topo-node-'+kind,'data-node':node.id,
    ...(classic&&node.tapStation?{'data-classic-tap-station':String(node.tapStation)}:{})});
  group.append(svg('title',{},readable(node)));
  const shape=svg('g',{transform:`translate(${x} ${y}) rotate(${block?0:angle})`});
  switch(kind){
    case 'driver':
      if(classic)shape.append(svg('circle',{r:9,class:'hr-topo-classic-driver','data-classic-driver':'true'}),svg('circle',{r:2.2,class:'hr-topo-classic-driver-centre'}));
      else shape.append(svg('path',{d:'M-12 -7 H-5 L8 -13 V13 L-5 7 H-12 Z',class:'hr-topo-driver-cone'}),
        svg('path',{d:'M8 -15 V15 M-5 -7 V7',class:'hr-topo-node-mark'}));
      break;
    case 'passive':
      shape.append(svg('path',{d:'M0 -14 V14 M-4 -11 Q8 0 -4 11',class:'hr-topo-passive-mark'}));
      break;
    case 'chamber':
      shape.append(svg('rect',{x:-node.boxW/2,y:-node.boxH/2,width:node.boxW,height:node.boxH,rx:1.5,class:'hr-topo-chamber'}));
      break;
    case 'mouth':
      shape.append(svg('path',{d:'M-8 -7 L2 -13 M-8 7 L2 13 M7 -6 Q12 0 7 6',class:'hr-topo-mouth-mark'}));
      break;
    case 'air':
      shape.append(svg('path',{d:'M-4 -5 Q0 0 -4 5 M2 -9 Q10 0 2 9 M9 -12 Q20 0 9 12',class:'hr-topo-air-mark'}));
      break;
    case 'port':
      // The gold duct band already identifies the port; keep the label only.
      break;
    case 'closed':
      shape.append(svg('path',{d:'M0 -11 V11 M0 -9 L7 -14 M0 -3 L8 -8 M0 3 L8 -2 M0 9 L7 4',class:'hr-topo-cap'}));
      break;
    case 'junction':
      shape.append(svg('circle',{r:classic&&node.tapStation?5:3.3,class:classic&&node.tapStation?'hr-topo-classic-tap-dot':'hr-topo-junction'}));
      break;
    case 'station':
      shape.append(svg('circle',{r:2.6,class:'hr-topo-station'}));
      break;
  }
  group.append(shape);
  parent.append(group);
  if(!node.label && ['junction','station','port'].includes(kind)) return;
  const label=readable(node);
  const alignment=node.align || (block?'inside':kind==='mouth'||kind==='air'?'above':'below');
  let lx=x, ly=y, anchor='middle';
  const vr=block?node.boxH/2:kind==='station'||kind==='junction'?3:12;
  const hr=block?node.boxW/2:kind==='station'||kind==='junction'?3:13;
  const wrap=alignment==='above'||alignment==='below';
  if(alignment==='above') ly-=vr+10+(textParts(label,wrap).length-1)*16;
  else if(alignment==='left'){lx-=hr+8;ly+=4;anchor='end';}
  else if(alignment==='right'){lx+=hr+8;ly+=4;anchor='start';}
  else if(alignment==='below') ly+=vr+18;
  else if(alignment==='inside') ly+=4;
  queue.push({label,x:lx,y:ly,feature:{x,y},anchor,wrap,alignment,
    priority:alignment==='inside'?0:1,style:alignment==='inside'?'chamber':'node'});

}

/**
 * Return an SVG figure from topology data, without touching any caller state.
 * x/y and via points are normalized 0–100; node box dimensions and duct widths
 * are diagram units. Coordinates convey connection and order, not cabinet size.
 */
export function renderTopologyDiagram(topology,{classic=false}={}) {
  const fig=html('figure','hr-topology-diagram'+(classic?' hr-topology-classic':''));
  if(!topology || !Array.isArray(topology.nodes) || !topology.nodes.length){
    fig.append(html('figcaption','hr-topology-caption','No verified connection diagram for this layout.'));
    return fig;
  }
  const title=String(topology.label||'Acoustic topology');
  const desc=String(topology.description||'Acoustic connections, not a cabinet drawing.');
  const figureNo=++count;
  const id=`hr-topo-${figureNo}`;
  const stage=html('div','hr-topology-stage');
  const allNodes=topology.nodes.filter(n=>typeof n?.id==='string' && validNumber(n.x) && validNumber(n.y));
  const allEdges=Array.isArray(topology.edges)?topology.edges.filter(e=>e&&typeof e==='object'):[];
  const yValues=[...allNodes.map(n=>n.y),...allEdges.flatMap(e=>Array.isArray(e.via)?e.via:[])
    .map(p=>Array.isArray(p)?p[1]:p?.y).filter(validNumber)];
  const loY=Math.min(100,...yValues), hiY=Math.max(0,...yValues);
  const dense=allNodes.length>=7;
  if(dense) fig.className+=' hr-topology-dense';
  const yScale=dense?2.23:1.8, top=dense?57:45, foot=dense?52:42;
  const height=top+foot+Math.max(0,hiY-loY)*yScale;
  const project=(x,y)=>({x:30+bounded(x,0,100,50)*(width-60)/100,y:top+(y-loY)*yScale});
  const nodeById=new Map();
  for(const node of allNodes){
    if(nodeById.has(node.id)) continue;
    const kind=nodeKinds.has(node.kind)?node.kind:'station';
    const label=typeof node.label==='string'?node.label:'';
    nodeById.set(node.id,{id:node.id,kind,label,...project(node.x,node.y),
      direction:node.direction,align:node.align,
      tapStation:classic&&topology.group==='tapped'&&/^s\d+$/.test(node.id)&&(node.classicTaps?.length||/tap \d/.test(label))?Number(node.id.slice(1)):null,
      boxW:bounded(node.width,38,width*.38,Math.max(54,Math.min(104,label.length*7+17))),
      boxH:bounded(node.height,18,52,29)
    });
  }
  const root=svg('svg',{viewBox:`0 0 ${width} ${digits(height)}`,class:'hr-topology-svg',role:'img',
    'aria-labelledby':id+'-title','aria-describedby':id+'-desc',preserveAspectRatio:'xMidYMid meet',...(classic?{'data-model-style':'classic'}:{})});
  root.append(svg('title',{id:id+'-title'},title+' connection diagram'),svg('desc',{id:id+'-desc'},desc));
  const adjacent=new Map(), preferred=new Map();
  const connectionLabels=[], queue=[], paths=[];
  const obstacles=[...nodeById.values()].map(node=>{
    const halfW=node.kind==='chamber'?node.boxW/2:['station','junction'].includes(node.kind)?3:11;
    const halfH=node.kind==='chamber'?node.boxH/2:['station','junction'].includes(node.kind)?3:11;
    return {cost:115,box:{left:node.x-halfW,right:node.x+halfW,top:node.y-halfH,bottom:node.y+halfH}};
  });
  const base=svg('g',{class:'hr-topo-edges'});
  const textLayer=svg('g',{class:'hr-topo-labels'});
  const leaders=svg('g',{class:'hr-topo-leaders','aria-hidden':'true'});
  for(const edge of allEdges){
    const from=nodeById.get(edge.from),to=nodeById.get(edge.to);
    if(!from||!to) continue;
    const kind=edgeKinds.has(edge.kind)?edge.kind:'duct';
    const waypoints=(Array.isArray(edge.via)?edge.via:[]).map(p=>Array.isArray(p)?{x:p[0],y:p[1]}:p)
      .filter(p=>validNumber(p?.x)&&validNumber(p?.y)).map(p=>project(p.x,p.y));
    let points=[from,...waypoints,to].filter((p,i,list)=>!i || mag(vx(list[i-1],p))>.05);
    if(points.length<2) continue;
    points=[chamberEdge(from,points[1]),...points.slice(1,-1),chamberEdge(to,points.at(-2))];
    if(!adjacent.has(from.id)) adjacent.set(from.id,points[1]);
    if(!adjacent.has(to.id)) adjacent.set(to.id,points.at(-2));
    if(kind!=='wire'&&!preferred.has(from.id)) preferred.set(from.id,points[1]);
    if(kind!=='wire'&&!preferred.has(to.id)) preferred.set(to.id,points.at(-2));
    const line=svg('g',{class:'hr-topo-edge hr-topo-edge-'+kind,'data-from':from.id,'data-to':to.id});
    line.append(svg('title',{},[`${readable(from)} to ${readable(to)}`,edge.label||edgeLabels[kind]].join(': ')));
    const band=kind==='duct'||kind==='port'||kind==='coupling';
    const start=bounded(edge.startWidth,2,35,kind==='port'?6:7);
    const end=bounded(edge.endWidth,2,35,start);
    for(let i=1;i<points.length;i++)paths.push({a:points[i-1],b:points[i],pad:band?Math.max(start,end)/2+2:3});
    if(band){
      line.append(svg('path',{d:ductBand(points,start,end),class:'hr-topo-duct-band'}));
    }
    if(kind!=='port')line.append(svg('path',{d:pathOf(points),class:'hr-topo-centreline'}));
    base.append(line);
    if(typeof edge.label==='string'&&edge.label){
      const spans=points.slice(1).map((p,i)=>({i,length:mag(vx(points[i],p))}));
      const longest=spans.reduce((max,span)=>span.length>max.length?span:max);
      const a=points[longest.i],b=points[longest.i+1];
      const v=vx(a,b);
      const offset=bounded(edge.labelOffset,-40,40,band?11:8);
      let x=(a.x+b.x)/2, y=(a.y+b.y)/2, anchor='middle';
      if(Math.abs(v.x)>=Math.abs(v.y)) y-=offset+4;
      else {x+=offset; y+=4;anchor='start';}
      if(edge.labelAt && validNumber(edge.labelAt.x) && validNumber(edge.labelAt.y)){
        ({x,y}=project(edge.labelAt.x,edge.labelAt.y));anchor='middle';
      }
      const feature={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      if(edge.labelAt && validNumber(edge.labelAt.x) && validNumber(edge.labelAt.y)){
        // Connect the annotation to the nearest actual part of the edge.
        let nearest=Infinity;
        for(let i=1;i<points.length;i++){
          const v=vx(points[i-1],points[i]);
          const t=Math.max(0,Math.min(1,dot(vx(points[i-1],{x,y}),v)/(dot(v,v)||1)));
          const p=shift(points[i-1],v,t),dist=mag(vx(p,{x,y}));
          if(dist<nearest){nearest=dist;Object.assign(feature,p);}
        }
      }
      queue.push({label:edge.label,x,y,feature,anchor,priority:2,style:'edge',wrap:true});
    }
    connectionLabels.push(`${readable(from)} to ${readable(to)}: ${edge.label||edgeLabels[kind]}.`);
  }
  root.append(base);
  const nodes=svg('g',{class:'hr-topo-nodes'});
  for(const node of nodeById.values()) drawNode(nodes,node,preferred.get(node.id)||adjacent.get(node.id),queue,classic);
  const placed=placeLabels(queue,obstacles,paths,width,height);
  drawLabels(placed.placed,leaders,textLayer);
  root.setAttribute('viewBox',`0 0 ${width} ${digits(placed.height)}`);
  root.append(nodes,leaders,textLayer);
  stage.append(root);
  fig.append(stage);
  const caption=html('figcaption','hr-topology-caption'+(classic?' hr-schematic-readouts':''));
  caption.append(html('p','hr-topology-description',desc));
  if(classic&&!topology.note)caption.append(html('p','hr-topology-note','Classic acoustic schematic · connections only, not cabinet dimensions.'));
  if(topology.note) caption.append(html('p','hr-topology-note',String(topology.note)));
  if(connectionLabels.length){
    const details=html('details','hr-topology-connections');
    details.append(html('summary','','Connections as text'));
    const list=html('ul','');
    for(const text of connectionLabels) list.append(html('li','',text));
    details.append(list);
    caption.append(details);
  }
  fig.append(caption);
  return fig;
}
