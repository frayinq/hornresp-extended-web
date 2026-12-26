import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const files=Object.fromEntries(await Promise.all(['app.js','room-library.js','rew-room-gain.js','ui-spacing.css','record-tabs.css','desktop-file-actions.js'].map(async f=>[f,await readFile(new URL('../'+f,import.meta.url),'utf8')])));
test('all three library studios share fixed frame, scrolling browse area, natural detail panel and small-screen fallback',()=>{
 const css=files['ui-spacing.css'];
 assert.match(css,/\.hr-room-library\.hr-driver-database-dialog\[open\]\{[^}]*grid-template-rows:auto minmax\(0,1fr\) auto/);
 assert.match(css,/\.hr-room-library \.hr-room-library-browse \.hr-room-library-list\{height:auto;max-height:none;min-height:0;flex:1 1 0\}/);
 assert.match(css,/\.hr-room-library:not\(\.hr-driver-library\) \.hr-room-library-selected\{overflow:auto/);
 assert.match(files['desktop-file-actions.js'],/hr-driver-database-dialog","hr-room-library","hr-local-record-library"/);
 assert.match(files['room-library.js'],/hr-room-library hr-driver-database-dialog/);
});
test('transfer studio keeps graph/processing scroll region separate from footer and preserves compact sizing',()=>{
 assert.match(files['rew-room-gain.js'],/sourceCard.append\(feedback\);routePanel.append\(sourceCard,workspace\);form.append\(titleBar,routePanel,footer\)/);
 assert.match(files['rew-room-gain.js'],/footer.append\(error,footerActions\)/);
 assert.match(files['ui-spacing.css'],/\.hr-rew-route-panel\{gap:.45rem;min-height:0;overflow:auto;/);
 assert.match(files['ui-spacing.css'],/\.hr-rew-room-form>\.editor-actions\{position:static/);
});
test('workspaces separate state from actionable switch controls',()=>{
 const code=files['app.js'];
 assert.match(code,/createElement\(row.current\|\|row.active\?'div':'button'\)/);
 assert.match(code,/if\(!row.current&&!row.active\)button.addEventListener\('click'/);
 assert.match(code,/button.setAttribute\('aria-current','true'\)/);assert.match(code,/badge.textContent='Active in another tab'/);
 assert.match(code,/dialog.append\(header,list,footer\)/);
 assert.doesNotMatch(code,/rename.disabled=row.active/);
 assert.match(code,/saved.filter\(row=>row.current\)/);
 assert.match(files['record-tabs.css'],/\.hr-workspace-switch-row\[data-workspace-state=current\]:not\(button\)\{[^}]*box-shadow:inset 4px 0 var\(--accent\)/);
 assert.match(code,/workspaceSession.prepareSwitch\(row.id\)/);assert.match(code,/workspaceSession.rename\(row.id,input.value\)/);
});
test('Room Studio restores prior filters/query and reveals only successful saved measurements',()=>{
 const room=files['room-library.js'],app=files['app.js'];
 assert.match(room,/search.value=returnState\?\.query/);
 assert.match(room,/value:returnState\?\.badges\?\.environment/);
 assert.match(room,/revealId=returnState\?\.reveal\?selectedId:null/);
 assert.match(room,/if\(!badgeMatches\(badges.environment,environment\)\)next.environment='all'/);
 assert.match(app,/open\(importedId\?\?priorSelection,null,notice,\{\.\.\.browseState,reveal:!!importedId\}\)/);
 assert.match(app,/open\(savedId\?\?entry.id,savedId\?null:draft,"",\{\.\.\.browseState,reveal:!!savedId\}\)/);
 assert.match(room,/apply\(snapshotRoomProfile\(e,/);
});
