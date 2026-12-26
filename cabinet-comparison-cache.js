/** Document-local workspace memo. The exact-key history supports undo;
 * pin each recent record's last complete result independently so edits in
 * another record cannot evict it. Record identity is never a geometry key. */
export function createCabinetComparisonCache(historyLimit=30,recordLimit=100){
 const history=new Map(),latest=new Map();
 return {
  get(record,key){
   if(!record||!key)return null;
   const entry=latest.get(record);
   if(entry?.key===key){
    latest.delete(record);latest.set(record,entry);return entry.comparison;
   }
   const comparison=history.get(key);
   if(comparison)this.remember(record,key,comparison);
   return comparison??null;
  },
  remember(record,key,comparison){
   if(!record||!key||!comparison)return;
   latest.delete(record);latest.set(record,{key,comparison});
   if(latest.size>recordLimit)latest.delete(latest.keys().next().value);
   history.delete(key);history.set(key,comparison);
   if(history.size>historyLimit)history.delete(history.keys().next().value);
  }
 };
}
