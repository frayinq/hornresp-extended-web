import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderDriverLibraryDetail,driverLibraryDetails} from '../driver-library-detail.js';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
class Element{
 constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.children=[];}
 append(...elements){this.children.push(...elements)}
 replaceChildren(...elements){this.children=elements}
 setAttribute(){}
}
test('compact primary area retains each measured/inferred field and optional expanded T/S/SLE controls',()=>{
 const doc={createElement(tag){return new Element(doc,tag)}};
 const host=doc.createElement('div'),entry=BUNDLED_DRIVERS.find(d=>d.name==='Dayton MX15 D2 (Series)');
 const model=driverLibraryDetails(entry);
 renderDriverLibraryDetail(host,entry,'metric');
 const primary=host.children.find(node=>node.className?.includes('hr-driver-primary-specs'));
 assert.ok(primary);
 assert.deepEqual(primary.children.filter(node=>node.tag==='dt').map(node=>node.textContent),model.primary.map(f=>f.label));
 assert.equal(primary.children.filter(node=>node.tag==='dd').length,model.primary.length);
 const disclosures=host.children.filter(node=>node.tag==='details');
 assert.equal(disclosures.length,2);
 assert.match(disclosures[0].children[0].textContent,/All T\/S parameters and dimensions/);
 assert.match(disclosures[1].children[0].textContent,/Advanced driver parameters/);
});
test('driver frame stays fixed while selected-driver card is naturally sized and both panes have a small-screen fallback',async()=>{
 const css=await readFile(new URL('../ui-spacing.css',import.meta.url),'utf8');
 const frame=css.match(/\.hr-room-library\.hr-driver-database-dialog\[open\]\{([^}]+)\}/)?.[1];
 assert.match(frame,/height:min\(39rem,calc\(100dvh - 1.5rem\)\)/);
 assert.match(frame,/grid-template-rows:auto minmax\(0,1fr\) auto/);
 const natural=css.match(/\.hr-room-library \.hr-room-library-selected\{([^}]+)\}/)?.[1];
 assert.match(natural,/align-self:start/);
 assert.match(natural,/max-height:100%/);
 assert.doesNotMatch(natural,/(?:^|;)height:/);
 assert.match(css,/\.hr-room-library \.hr-room-library-browse \.hr-room-library-list\{height:auto;max-height:none;min-height:0;flex:1 1 0\}/);
 assert.match(css,/\.hr-driver-library \.hr-driver-library-detail\{flex:0 1 auto;min-height:0;max-height:none;overflow-y:auto/);
 assert.match(css,/@media\(max-width:640px\),\(max-height:520px\)/);
 const code=await readFile(new URL('../desktop-file-actions.js',import.meta.url),'utf8');
 assert.match(code,/\["Nominal size \/ coil",size\+" · "\+coil\]/);
 assert.match(code,/more\.append\(aliasInfo\)/);
 assert.doesNotMatch(code,/summary\.append\(make\("dt",null,"Source label"\)/);
});
