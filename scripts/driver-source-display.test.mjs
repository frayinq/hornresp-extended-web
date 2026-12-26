import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeDriverLibraryMetadata,driverPreferredSource} from '../driver-library-metadata.js';
import {parseDriverClipboard,applyDriverToRecord,driverClipboardRecord} from '../desktop-file-actions.js';
const metadata={brand:'Example',model:'Test',evidence:'https://m.example/product',
 preferredSource:'https://m.example/official-spec.pdf',
 specSources:{diameter:{unit:'cm',definition:'Frame outside diameter',evidence:'https://m.example/dimensions.pdf'},depth:{unit:'cm',definition:'Mount depth',evidence:'https://m.example/other-page'}}};
test('one preferred manufacturer document is displayed but all original sources are retained',()=>{
 const before=JSON.stringify(metadata);
 assert.equal(driverPreferredSource(metadata),metadata.preferredSource);
 const {preferredSource,...other}=metadata;
 assert.equal(driverPreferredSource(other),metadata.specSources.diameter.evidence);
 assert.equal(driverPreferredSource({evidence:metadata.evidence}),metadata.evidence);
 assert.equal(driverPreferredSource({model:'Unknown'}),null);
 assert.equal(driverPreferredSource({preferredSource:'javascript:alert(1)',evidence:metadata.evidence}),metadata.evidence);
 assert.deepEqual(normalizeDriverLibraryMetadata(metadata),metadata);
 assert.equal(JSON.stringify(metadata),before);
 const driver={format:'hornresp-driver',version:1,values:{Re:4},hornrespDriver:{name:'Example Test',extra:{},libraryMetadata:metadata}};
 const copied=parseDriverClipboard(JSON.stringify(driver));
 const record=applyDriverToRecord({id:'sealed',values:{},sections:{}},copied);
 assert.deepEqual(driverClipboardRecord(record).hornrespDriver.libraryMetadata,metadata);
});
