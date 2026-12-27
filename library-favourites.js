/** Favourite state is library UI metadata, never acoustic data. Sort only
 * rows already admitted by the active filters, preserving their prior order. */
export const favouritesFirst=(rows,isFavourite=entry=>entry?.favourite===true)=>[
 ...rows.filter(isFavourite),...rows.filter(entry=>!isFavourite(entry))
];
export const DRIVER_FAVOURITES_KEY="hornresp.desktop.driver-favourites.v1";
const fold=value=>String(value??"").normalize("NFC").toLocaleLowerCase("en-US");
// User measurement names are immutable internal dataset identities (identity
// metadata edits do not change them). Distinguish sources and saved copies.
export const driverFavouriteKey=entry=>JSON.stringify([entry?.builtIn===true?"bundled":"local",fold(entry?.name),entry?.builtIn===true?null:entry?.updated??null]);
export const favouriteDriverMembers=row=>row?.variants??[row];
export function readDriverFavourites(storage){
 try{const raw=JSON.parse(storage?.getItem(DRIVER_FAVOURITES_KEY)||"[]");return new Set(Array.isArray(raw)?raw.filter(key=>typeof key==="string"):[]);}
 catch{return new Set();}
}
export const driverRowFavourite=(row,favourites)=>favouriteDriverMembers(row).some(entry=>favourites.has(driverFavouriteKey(entry)));
export function setDriverRowFavourite(storage,row,on){
 const next=readDriverFavourites(storage);
 for(const entry of favouriteDriverMembers(row)){const key=driverFavouriteKey(entry);if(on)next.add(key);else next.delete(key);}
 storage.setItem(DRIVER_FAVOURITES_KEY,JSON.stringify([...next]));return next;
}
export function removeDriverFavourites(storage,rows){
 const next=readDriverFavourites(storage);
 for(const row of rows)next.delete(driverFavouriteKey(row));
 storage.setItem(DRIVER_FAVOURITES_KEY,JSON.stringify([...next]));return next;
}

export function favouriteFocusedKey(list){
 const target=list.ownerDocument?.activeElement;
 return target&&list.contains(target)&&target.classList?.contains("hr-library-favourite")?target.dataset.favouriteKey:null;
}
export function restoreFavouriteFocus(list,key){
 if(key==null)return;
 const button=[...list.querySelectorAll(".hr-library-favourite")].find(n=>n.dataset.favouriteKey===key);
 button?.focus({preventScroll:true});
 button?.scrollIntoView({block:"nearest",inline:"nearest"});
}
export function createLibraryFavouriteButton(doc,{name,key,favourite,onToggle,onError=()=>{}}){
 const button=doc.createElement("button");button.type="button";button.className="hr-library-favourite";
 button.dataset.favouriteKey=key;button.setAttribute("aria-pressed",String(favourite));
 button.title=(favourite?"Remove from favourites: ":"Add to favourites: ")+name;
 button.setAttribute("aria-label",button.title);
 const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");
 const path=doc.createElementNS("http://www.w3.org/2000/svg","path");
 path.setAttribute("d","M12 20.7 3.9 12.7C-1.7 7 6.2.1 12 6.2c5.8-6.1 13.7.8 8.1 6.5Z");
 path.setAttribute("stroke","currentColor");path.setAttribute("stroke-width","1.8");path.setAttribute("stroke-linejoin","round");
 svg.append(path);button.append(svg);
 let busy=false;
 button.addEventListener("click",async event=>{
  event.preventDefault();event.stopPropagation();
  if(busy)return;busy=true;button.setAttribute("aria-busy","true");
  try{await onToggle(!favourite);}catch(error){onError(error?.message||"Could not save favourite.");}
  finally{busy=false;button.removeAttribute("aria-busy");}
 });
 // Enter/Space activate the button instead of the surrounding listbox action.
 button.addEventListener("keydown",event=>{if(event.key!=="Tab"&&event.key!=="Escape")event.stopPropagation();});
 button.addEventListener("keyup",event=>{if(event.key==="Enter"||event.key===" ")event.stopPropagation();});
 button.addEventListener("dblclick",event=>{event.preventDefault();event.stopPropagation();});
 return button;
}
