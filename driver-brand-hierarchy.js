/** Brand preferences describe navigation labels/order only. They deliberately
 * have no product names, measurements, revision values or phantom entries. */
const label=(v,fallback,max=36)=>typeof v==="string"&&v.trim()?v.replace(/[\x00-\x1f]/g," ").trim().slice(0,max):fallback;
export const DEFAULT_BRAND_HIERARCHY=Object.freeze({seriesLabel:"Series",revisionLabel:"Revision",sizeLabel:"Size",order:"revision-size"});
export const brandHierarchyKey=brand=>typeof brand==="string"?brand.trim().normalize("NFC").toLocaleLowerCase("en-US"):"";
export function normalizeBrandHierarchy(raw){
  return {
    seriesLabel:label(raw?.seriesLabel,DEFAULT_BRAND_HIERARCHY.seriesLabel),
    revisionLabel:label(raw?.revisionLabel,DEFAULT_BRAND_HIERARCHY.revisionLabel),
    sizeLabel:label(raw?.sizeLabel,DEFAULT_BRAND_HIERARCHY.sizeLabel),
    order:raw?.order==="size-revision"?"size-revision":"revision-size"
  };
}
export function normalizeBrandHierarchyTemplates(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return {};
  return Object.fromEntries(Object.entries(raw).flatMap(([key,value])=>{
    if(!value||typeof value!=="object"||!brandHierarchyKey(key))return [];
    const name=label(value.brand,key,160);
    return [[brandHierarchyKey(key),{brand:name,...normalizeBrandHierarchy(value)}]];
  }));
}
export function brandHierarchyFor(templates,brand){
  const map=normalizeBrandHierarchyTemplates(templates);
  return normalizeBrandHierarchy(Object.hasOwn(map,brandHierarchyKey(brand))?map[brandHierarchyKey(brand)]:null);
}
export function saveBrandHierarchy(templates,brand,pattern){
  const key=brandHierarchyKey(brand);
  if(!key)throw new Error("Enter a brand to save its hierarchy.");
  return {...normalizeBrandHierarchyTemplates(templates),[key]:{brand:label(brand,key,160),...normalizeBrandHierarchy(pattern)}};
}
export function copyBrandHierarchy(templates,fromBrand,toBrand){
  return saveBrandHierarchy(templates,toBrand,brandHierarchyFor(templates,fromBrand));
}
