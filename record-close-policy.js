/** Record-tab close choices do not change active record selection. Only a
 * successful save or explicit discard with recovery may remove dirty work. */
export const hasUnsavedRecords=tabs=>tabs.some(tab=>tab?.kind!=="comparison"&&tab?.dirty===true);
export function saveRecordThenClose(tab,{checkpoint,saveLinked,openFirstSave,closeClean}){
 if(!hasUnsavedRecords([tab]))return closeClean(tab);
 checkpoint(tab);
 if(tab.libraryLink){
   saveLinked(tab);
   if(tab.dirty)throw new Error("The record was not saved. It remains open.");
   return closeClean(tab);
 }
 return openFirstSave(tab,()=>{
   if(!tab.dirty)closeClean(tab);
 });
}
export function discardRecordThenClose(tab,{checkpoint,archive,closeClean,closeArchived}){
 if(!hasUnsavedRecords([tab]))return closeClean(tab);
 checkpoint(tab);
 if(archive(tab)!==true)throw new Error("Could not retain the record in Recover Drafts. It remains open.");
 return closeArchived(tab);
}
/** Closing/navigating the browser is not closing a Workshop record tab.
 * Persist before leaving. Ask the browser to warn only when dirty work
 * cannot be recovered, and attach the listener only while there is dirt. */
export function createWorkspaceLeaveGuard(win,{hasUnsaved,persist}){
 let listening=false;
 function onBeforeUnload(event){
   if(!hasUnsaved())return;
   let recoverable=false;
   try{recoverable=persist()===true;}catch{}
   if(recoverable)return;
   event.preventDefault();event.returnValue="";
 }
 function update(){
   const next=hasUnsaved();
   if(next===listening)return;
   listening=next;
   if(next)win.addEventListener("beforeunload",onBeforeUnload);
   else win.removeEventListener("beforeunload",onBeforeUnload);
 }
 return {update,get listening(){return listening;}};
}
