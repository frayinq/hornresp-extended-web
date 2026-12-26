import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const credits=html.match(/<dialog id="web-credits"[\s\S]*?<\/dialog>/)?.[0];
test('Credits keeps source first and the experimental research disclosure collapsed by default',()=>{
 assert.ok(credits);
 const labels=['View source on GitHub','Hornresp for Windows','Robin Christ’s Python Hornresp reconstruction','Experimental port-compression research','Pyodide 0.27.7','NumPy'];
 const positions=labels.map(s=>credits.indexOf(s));
 assert.ok(positions.every((p,i)=>p>=0&&(!i||positions[i-1]<p)),positions);
 assert.match(credits,/<details>\s*<summary>Experimental port-compression research<\/summary>/);
 assert.ok(!/<details[^>]*\bopen\b/.test(credits));
 assert.match(credits,/View source on GitHub<\/a>/);
 assert.match(credits,/href="https:\/\/github\.com\/frayinq\/hornresp-extended-web"/);
});
test('research credits use specific original links, recognize STV/Augerpro, and do not claim gradual loss implementation',()=>{
 for(const url of ['https://www.diyaudio.com/community/threads/investigating-port-resonance-absorbers-and-port-geometries.388264/page-49','https://freespeakertools.com/port-optimizer/','https://www.diyaudio.com/community/threads/investigating-port-resonance-absorbers-and-port-geometries.388264/page-37','https://numpy.org/'])assert.ok(credits.includes('href="'+url+'"'));
 assert.match(credits,/STV and Augerpro/);
 assert.match(credits,/gradual loss model is not implemented here/);
 assert.match(credits,/not a claim that its loss models are implemented/);
 // Preserve previous underlying solver/license credits.
 assert.match(credits,/original web release’s bundled Python snapshot/);
 assert.match(credits,/vendor\/LICENSE/);
});
