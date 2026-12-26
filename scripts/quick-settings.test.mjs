import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('Settings opens directly and advanced markers do not occupy field layout space',async()=>{
 const [app,html,css]=await Promise.all(['app.js','index.html','format-system.css'].map(n=>readFile(new URL('../'+n,import.meta.url),'utf8')));
 assert.match(app,/\$\("open-app-settings"\)\.addEventListener\("click",openAppSettings\)/);
 assert.match(html,/id="open-app-settings"[^>]+aria-haspopup="dialog"/);
 assert.doesNotMatch(app,/bindQuickSettings/);
 assert.match(css,/\[data-advanced-only=true\]::before\{[^}]+position:absolute/);
});
