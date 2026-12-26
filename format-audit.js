// Inspect actual style values, not selector names or screenshots.
const categoryProps=['borderTopColor','borderRightColor','borderBottomColor','borderLeftColor','borderTopWidth','borderRadius','paddingTop','paddingRight','paddingBottom','paddingLeft','backgroundColor'];
const headingProps=['fontFamily','fontSize','fontWeight','color','lineHeight'];
export function compareFormatSamples(samples,properties){
 const differences=[];
 const first=samples[0];if(!first)return differences;
 for(const sample of samples.slice(1))for(const property of properties)if(sample.style[property]!==first.style[property])differences.push({role:sample.role,property,expected:first.style[property],actual:sample.style[property]});
 return differences;
}
export function auditInspectorFormat(root,styleFor=getComputedStyle){
 const panels=[...root.querySelectorAll('.editor-inspector-panel')];
 const categories=[],headings=[],values=[],units=[];
 const get=(node,properties,role)=>({role,style:Object.fromEntries(properties.map(p=>[p,styleFor(node)[p]]))});
 const fieldProps=['fontFamily','fontSize','fontWeight','height','lineHeight'];
 for(const panel of panels){
  for(const category of panel.querySelectorAll(':scope > fieldset,:scope > .editor-geometry')){
   const heading=category.querySelector(':scope > legend,:scope > summary');
   const role=panel.id+' / '+(heading?.textContent??'Category');
   categories.push(get(category,categoryProps,role));if(heading)headings.push(get(heading,headingProps,role));
  }
  for(const input of panel.querySelectorAll('.hr-format-unit > input[type=number]:not([readonly]):not(:disabled),.hr-driver-entry > input[type=number]:not([readonly]):not(:disabled)'))values.push(get(input,fieldProps,panel.id+' / value'));
  for(const unit of panel.querySelectorAll('.hr-format-unit > select.hr-unit-select,.hr-driver-entry > select.hr-unit-select'))units.push(get(unit,fieldProps,panel.id+' / unit'));
 }
 const mismatches=[...compareFormatSamples(categories,categoryProps),...compareFormatSamples(headings,headingProps),...compareFormatSamples(values,fieldProps),...compareFormatSamples(units,fieldProps)];
 return {panels:panels.length,categories:categories.length,values:values.length,units:units.length,mismatches};
}
