// A station label belongs in the middle of its actual cross-section.
// Move along that same plane only to avoid an overlap; a restrained leader
// is a last resort, never a decoration. Dense unlabelled controls remain
// identified by metadata and accessible hover titles.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function annotateStations(host,items,svg,{width=500,minY=4,maxY=Infinity,avoid=[]}={}){
  const occupied=[...avoid];
  const sorted=[...items].sort((a,b)=>(b.priority??0)-(a.priority??0));
  for(const st of sorted){
    const {outer:o,inner:i,label}=st;if(!o||!i||!label||dist(o,i)<.001)continue;
    const len=dist(o,i),ux=(o.x-i.x)/len,uy=(o.y-i.y)/len;
    const id=st.id??label;
    const component=st.component,description=st.title??(component?label:label+' cross-section');
    const group=svg('g',{[component?'data-component-annotation':'data-station-annotation']:id,'aria-label':description});
    group.append(svg('title',{},description));
    const font=st.font??12,half=Math.max(7,label.length*font*.30),height=font+1;
    const center={x:(o.x+i.x)/2,y:(o.y+i.y)/2};
    const candidate=(x,y,kind,origin)=>{
      const box={l:x-half-1,r:x+half+1,t:y-height/2-1,b:y+height/2+1};
      if(box.l<1||box.r>width-1||box.t<minY||box.b>maxY)return null;
      if(occupied.some(b=>box.l<b.r&&box.r>b.l&&box.t<b.b&&box.b>b.t))return null;
      return {at:{x,y},box,kind,origin};
    };
    let choice=null;
    // Always try the absolute midpoint before any alternatives.
    for(const f of [.5,.3,.7,.15,.85,.02,.98]){
      const x=i.x+(o.x-i.x)*f,y=i.y+(o.y-i.y)*f;
      choice=candidate(x,y,f===.5?"center":"on-plane");
      if(choice)break;
    }
    // For a motor intrusion or two independent fields sharing a junction,
    // allow a small displaced label with a leader to the exact plane.
    if(!choice)for(const lift of [10,20,30,40]){for(const extra of [0,-15,15,-30,30,-45,45,-60,60]){
      const x=clamp(o.x+ux*lift-uy*extra,half+2,width-half-2),y=o.y+uy*lift+ux*extra;
      choice=candidate(x,y,"leader",o);if(choice)break;
    }if(choice)break;}
    if(choice){const {at,box,kind,origin}=choice;occupied.push(box);
      if(kind==="leader"){
        const delta={x:at.x-origin.x,y:at.y-origin.y},d=Math.max(1,Math.hypot(delta.x,delta.y)),trim=Math.min(d-1,Math.abs(delta.x/d)*half+Math.abs(delta.y/d)*height*.5);
        group.append(svg('line',{x1:origin.x,y1:origin.y,x2:at.x-delta.x/d*trim,y2:at.y-delta.y/d*trim,class:'hr-station-leader','data-station-anchor':id}));
      }
      group.append(svg('text',{x:at.x,y:at.y,class:'hr-schematic-station hr-station-label','dominant-baseline':'central','text-anchor':'middle',
        [component?'data-label-for':'data-station-label']:component??id,'data-label-placement':kind,'data-plane-mid-x':center.x,'data-plane-mid-y':center.y,style:"font-size:"+font+"px",...(st.extra??{})},label));
    }
    host.append(group);
  }
}
