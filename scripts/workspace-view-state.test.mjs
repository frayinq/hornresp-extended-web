import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveWorkspaceView,WORKSPACE_VIEW_IDLE_MS} from '../workspace-view-state.js';
test('fresh reload and recent return resume exact inspector and both scroll surfaces',()=>{
 const value={activeId:'r1',lastActive:1000,inspector:{view:'signal',scroll:{driver:22,enclosure:45,signal:180}},graphs:420,page:5};
 assert.deepEqual(resolveWorkspaceView(value,{activeId:'r1',now:1000+10*60000}),{inspector:value.inspector,graphs:420,page:5});
 assert.equal(resolveWorkspaceView(value,{activeId:'r1',now:1000+WORKSPACE_VIEW_IDLE_MS*5,reload:true}).inspector.view,'signal');
 for(const settings of [{activeId:'r1',now:1000+WORKSPACE_VIEW_IDLE_MS+1},{activeId:'r1',now:1000+WORKSPACE_VIEW_IDLE_MS+1,reload:true,discarded:true},{activeId:'r2',now:1001,reload:true}]){
  const result=resolveWorkspaceView(value,settings);assert.equal(result.inspector.view,'driver');assert.equal(result.graphs,0);
 }
});
