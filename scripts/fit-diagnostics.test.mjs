import test from 'node:test';import assert from 'node:assert/strict';import {projectedOpeningArea,schematicFitBadges} from '../fit-diagnostics.js';
const port={type:'port',axis:'x',from:'chamber1',to:'chamber2',portPart:{id:'port2',area:450},apertureFits:false,depthFits:false,routeFits:false};
const layout={chambers:[{part:{id:'chamber1',sectionWidth:12},x:0,y:0,w:22,h:40},{part:{id:'chamber2',sectionWidth:10},x:22,y:20,w:20,h:25}],mounts:[port]};
test('actual shared-wall gross area bound distinguishes size from blocked opening',()=>{
 assert.equal(projectedOpeningArea(layout,port),200);
 assert.deepEqual(schematicFitBadges({layout}),[{label:'P2 opening too large for this section',severity:'error'}]);
 assert.deepEqual(schematicFitBadges({layout:{...layout,mounts:[{...port,portPart:{...port.portPart,area:150}}]}}),[{label:'P2 opening blocked',severity:'warning'}]);
});
test('stale layout never produces size claim and valid geometry never produces routine labels',()=>{
 assert.deepEqual(schematicFitBadges({layout,stale:true,details:['Port 2: no full opening fits the assumed shared wall.']}),[{label:'P2 opening blocked',severity:'warning'}]);
 assert.deepEqual(schematicFitBadges({layout:{...layout,mounts:[{...port,apertureFits:true,depthFits:true,routeFits:true}]}}),[]);
 assert.deepEqual(schematicFitBadges({layout:null,details:['Driver clearance needs half diameter','P2 mouth clearance: too little depth.']}),[{label:'Driver clearance',severity:'warning'},{label:'P2 mouth clearance',severity:'warning'}]);
});

test('failed connectivity alternatives are reported only for a current invalid port',()=>{
 const failed={...port,apertureFits:true,depthFits:true,routeFits:false};
 const l={...layout,mounts:[failed],projectedAirFailures:{port2:{count:2,rooms:['chamber1']}}};
 assert.deepEqual(schematicFitBadges({layout:l}),[{label:'P2 connected route not found',severity:'warning'}]);
 assert.deepEqual(schematicFitBadges({layout:{...l,mounts:[{...failed,routeFits:true}]}}),[]);
 assert.deepEqual(schematicFitBadges({layout:l,stale:true,details:['P2/P1: no connected 2D chamber route found; candidate ducts split the displayed air region.']}),[{label:'P2 connected route not found',severity:'warning'},{label:'P1 connected route not found',severity:'warning'}]);
});
