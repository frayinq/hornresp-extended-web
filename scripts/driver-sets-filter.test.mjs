import test from 'node:test';
import assert from 'node:assert/strict';
import {BUNDLED_DRIVERS} from '../bundled-drivers.js';
import {enrichBundledDriver,multiMeasurementFamilyKeys,groupDriverEntries,driverFamilyKey} from '../driver-library-metadata.js';
import {driverPickerMatchesBadges} from '../driver-picker-list.js';
const entries=BUNDLED_DRIVERS.map(e=>({...enrichBundledDriver(e),builtIn:true}));
test('Sets includes each measurement belonging to a real multi-set family, independent of search and other filters',()=>{
 const familySets=multiMeasurementFamilyKeys(entries);
 const members=entries.filter(entry=>driverPickerMatchesBadges(entry,{sets:'sets',familySets}));
 assert.ok(members.length>familySets.size);
 const mx=entries.find(entry=>entry.name==='Dayton MX15-22');
 assert.ok(members.includes(mx));
 const unique=entries.find(entry=>entry.name==='Dayton MX10-22');
 assert.ok(!members.includes(unique));
 // Search may show just one variant. Membership still uses the original library.
 const narrowed=members.filter(entry=>entry.name==='Dayton MX15-22');
 assert.equal(narrowed.length,1);
 assert.equal(groupDriverEntries(narrowed).length,1);
 assert.ok(driverPickerMatchesBadges(narrowed[0],{sets:'sets',familySets}));
 assert.ok(!driverPickerMatchesBadges(mx,{sets:'sets',familySets,sle:'sle'}));
 assert.ok(driverPickerMatchesBadges(entries.find(e=>e.name==='Dayton MX15 D2 (Series)'),{sets:'sets',familySets,sle:'sle',source:'bundled'}));
 assert.ok(!driverPickerMatchesBadges(mx,{sets:'sets',familySets,source:'local'}));
 assert.equal(entries.filter(e=>driverPickerMatchesBadges(e)).length,entries.length);
});
test('a unique local measurement becomes a Sets member only when a distinct same-family measurement exists',()=>{
 const m={brand:'Test',model:'Model',size:'13'};
 const local=name=>({name,builtIn:false,driver:{hornrespDriver:{libraryMetadata:m}}});
 const first=local('first'),second=local('second');
 assert.equal(multiMeasurementFamilyKeys([first]).size,0);
 assert.equal(multiMeasurementFamilyKeys([first,first]).size,0);
 const families=multiMeasurementFamilyKeys([first,second]);
 assert.ok(families.has(driverFamilyKey(first)));
 assert.ok(driverPickerMatchesBadges(first,{source:'local',sets:'sets',familySets:families}));
 assert.ok(!driverPickerMatchesBadges(first,{source:'bundled',sets:'sets',familySets:families}));
});
