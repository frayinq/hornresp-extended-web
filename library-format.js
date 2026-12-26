/** Shared read-only library presentation. Does not change library entries or choices. */
export function formatLibraryOverview(detail,{kind='record'}={}){
 const doc=detail.ownerDocument,title=detail.querySelector(':scope > .hr-room-profile-name');
 if(title){
  const heading=doc.createElement('header');heading.className='hr-library-detail-heading';
  title.before(heading);heading.append(title);
  const badges=detail.querySelector(':scope > .hr-room-profile-badges');if(badges)heading.append(badges);
 }
 const metrics=detail.querySelector(kind==='driver'?':scope > .hr-driver-primary-specs':':scope > .hr-room-profile-specs');
 if(!metrics)return;
 metrics.classList.add('hr-library-metrics');
 const cells=[...metrics.children];
 for(let i=0;i+1<cells.length;i+=2){
  const [label,value]=[cells[i],cells[i+1]];
  if(label.tagName!=='DT'||value.tagName!=='DD')continue;
  const item=doc.createElement('div');item.className='hr-library-metric';
  label.before(item);item.append(label,value);
 }
 if(kind==='driver'){
  const heading=doc.createElement('h4');heading.className='hr-format-label hr-library-detail-subheading';heading.textContent='Key parameters';metrics.before(heading);
 }
}
