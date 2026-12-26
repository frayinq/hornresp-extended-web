import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const desktop=await readFile(new URL('../desktop-file-actions.js',import.meta.url),'utf8');
function fixture(picker){
 const calls=[],input={click(){calls.push(['fallback',this.accept]);}},load=async(...args)=>calls.push(['load',...args]);
 const code=app.slice(app.indexOf('function pickFile(action,onReturn'),app.indexOf('async function loadSelectedFile(file,action,tabId,onReturn'));
 const box={window:{showOpenFilePicker:picker},$:()=>input,SUPPORTED_DRIVER_EXTENSIONS:['.txt'],activeTabId:'record',pickerAction:'',pickerTabId:null,pickerDriverReturn:null,loadSelectedFile:load};
 vm.createContext(box);vm.runInContext(code,box);
 return {box,calls,input};
}
test('native chooser cancel returns once without import or apply',async()=>{
 const {box,calls}=fixture(async()=>{throw Object.assign(Error('canceled'),{name:'AbortError'});});
 let returns=0;await box.openImportPicker('import-hr-driver',()=>returns++);
 assert.equal(returns,1);assert.deepEqual(calls,[]);assert.equal(box.pickerAction,'');
});
test('native chooser success carries workspace return into file parser; missing chooser uses fallback callback',async()=>{
 const file={name:'driver.txt'},cb=()=>{};
 const native=fixture(async()=>[{getFile:async()=>file}]);await native.box.openImportPicker('import-hr-driver',cb);
 assert.deepEqual(native.calls,[['load',file,'import-hr-driver','record',cb]]);
 const fallback=fixture(undefined);await fallback.box.openImportPicker('import-hr-driver',cb);
 assert.equal(fallback.box.pickerDriverReturn,cb);assert.deepEqual(fallback.calls,[['fallback','.txt']]);
 const securityFallback=fixture(async()=>{throw Object.assign(Error('blocked'),{name:'SecurityError'});});await securityFallback.box.openImportPicker('import-hr-driver',cb);
 assert.equal(securityFallback.box.pickerDriverReturn,cb);
});
test('library metadata children return only after close and select exact persisted dataset after store succeeds',()=>{
 assert.match(desktop,/let savedKey=null;[\s\S]*?onReturn\(savedKey\)/);
 assert.match(desktop,/storeObject\(storage,STORE.drivers,entries\);\s*savedKey=driverUseKey\(savedEntry\)/);
 assert.match(desktop,/driverDatabaseDialog\(savedKey\|\|priorKey,\{\.\.\.state,reveal:!!savedKey,notice\}\)/);
 assert.match(desktop,/openMetadataChild\(entry.driver,entry.builtIn/);
 assert.match(desktop,/openMetadataChild\(driver,\{sourceFormat:"Clipboard"\}\)/);
 assert.match(desktop,/Save current driver as new",\(\)=>openMetadataChild\(null\)/);
 assert.match(desktop,/Import local driver",\(\)=>\{const onReturn=returnFromChild\(\);s.dismiss\(\)/);
 assert.match(desktop,/onReturn:payload.onReturn/);
 assert.match(desktop,/const saved=revealSaved\?entries.find\(entry=>driverUseKey\(entry\)===key\)/);
 assert.match(desktop,/if\(!matchesSearch\(saved\)\)search.value=""/);
 assert.match(desktop,/if\(!sorting.matches\(saved\)\)sorting.clearBadges\(\)/);
 assert.match(desktop,/selectedVariantKey=key/);
 assert.match(app,/handleSharedAction\(action,\{driver,sourceFormat:driver.sourceFormat,warnings:driver.warnings,onReturn\}\)/);
 assert.match(app,/addEventListener\('cancel',\(\)=>\{const onReturn=pickerDriverReturn;[\s\S]*?onReturn\?\.\(\)/);
});
