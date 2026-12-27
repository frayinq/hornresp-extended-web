import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GRAPH_IMAGE_VIEWBOX,graphImageDimensions,graphImageFilename,graphImagePlotBox,graphImageWrapText,legendLayout,selectedGraphTraceIds} from '../graph-image-export.js';

test('1080p and 4K use one 16:9 composition with exactly doubled pixel dimensions',()=>{
 const hd=graphImageDimensions('1080p'),uhd=graphImageDimensions('4K');
 assert.deepEqual(hd,{width:1920,height:1080});
 assert.deepEqual(uhd,{width:3840,height:2160});
 assert.equal(uhd.width/hd.width,2);
 assert.equal(uhd.height/hd.height,2);
 assert.equal(hd.width/hd.height,GRAPH_IMAGE_VIEWBOX.width/GRAPH_IMAGE_VIEWBOX.height);
 assert.throws(()=>graphImageDimensions('720p'),/Choose/);
});
test('plot fills the canonical area independently of a source graph aspect ratio',()=>{
 const boxes=[[640,340],[1400,220],[330,600]].map(([w,h])=>graphImagePlotBox({sourceWidth:w,sourceHeight:h,headerHeight:85,legendHeight:60}));
 assert.deepEqual(boxes,[{x:12,y:93,width:936,height:365},{x:12,y:93,width:936,height:365},{x:12,y:93,width:936,height:365}]);
 assert.ok(boxes[0].width/GRAPH_IMAGE_VIEWBOX.width>.97);
 assert.ok(graphImagePlotBox({headerHeight:160,legendHeight:146}).height>180);
});
test('titles, notes, and long legends wrap into their own bounded space',()=>{
 const measure=(t,size)=>t.length*size*.5;
 assert.deepEqual(graphImageWrapText('Record notes here',200,16,measure,3),['Record notes here']);
 assert.equal(graphImageWrapText('long '.repeat(1000),884,16,measure,3).length,3);
 for(const count of [1,8,30,250]){
  const labels=Array.from({length:count},(_,i)=>({label:'Long comparison record '+i+' · Acoustic station resistance',color:'#999'}));
  const data=legendLayout(labels,measure);
  assert.ok(data.height<=146);
  for(const row of data.rows)for(const item of row)assert.ok(item.x+item.width<=916.0001);
  if(count===250)assert.match(data.rows.at(-1).at(-1).label,/additional curves/);
 }
});
test('image export requests a fresh paint with unchanged live vertical axes and no cursor mutation',()=>{
 const source=readFileSync(new URL('../visuals.js',import.meta.url),'utf8');
 const exporter=readFileSync(new URL('../graph-image-export.js',import.meta.url),'utf8');
 const rew=readFileSync(new URL('../rew-room-gain.js',import.meta.url),'utf8');
 assert.match(source,/exporting&&chart\.paintedAxes\?chart\.paintedAxes\.axis/);
 assert.match(source,/if\(!exporting\)\{\s*chart\.xScale=xScale/);
 assert.match(source,/if\(exporting\)return draw;/);
 assert.match(exporter,/graph\.renderForImage\(plot\.width,plot\.height\)/);
 assert.match(rew,/if\(exporting\)return svg;/);
});
test('PNG names identify the graph and resolution without filesystem separators',()=>{
 assert.equal(graphImageFilename({label:'Maximum SPL / 4Ω'},'4K'),'Maximum SPL _ 4Ω - 4K.png');
 assert.equal(graphImageFilename({label:''},'1080p'),'Graph - 1080p.png');
});
test('the graph context menu exposes both PNG sizes through the same painted-plot exporter',()=>{
 const s=readFileSync(new URL('../web-context-menu.js',import.meta.url),'utf8');
 assert.match(s,/graph&&canDownloadGraphImage\(panel,graph\)/);
 assert.match(s,/\['1080p','4K'\]\.map\(resolution=>make\('Download PNG/);
 assert.match(s,/downloadGraphImage\(panel,live,resolution\)/);
 assert.match(s,/downloadCurrentGraph\(panel,button.dataset.graphImageResolution\)/);
});

test('export includes only currently checked, visible, enabled, and painted trace IDs',()=>{
 const traces=['real','efficiency','acoustic','disabled','no-data','phase-hidden','context-missing'].map(id=>({id}));
 const rows=[
  {id:'real',checked:true},{id:'efficiency',checked:false},{id:'acoustic',checked:true},
  {id:'disabled',checked:true,disabled:true},{id:'no-data',checked:true},
  {id:'phase-hidden',checked:true,hidden:true},{id:'not-current-context',checked:true}
 ];
 const marks=['real','efficiency','acoustic','disabled','phase-hidden','not-current-context'];
 assert.deepEqual([...selectedGraphTraceIds(traces,rows,marks)],['real','acoustic']);
 assert.equal(selectedGraphTraceIds(traces,rows.map(r=>({...r,checked:false})),marks).size,0);
 const exporter=readFileSync(new URL('../graph-image-export.js',import.meta.url),'utf8');
 assert.match(exporter,/if\(!selected.has\(traceKey\(mark\)\)\)mark.remove\(\)/);
 assert.match(exporter,/traceKeysAndColors\(source,graph,win,selected\)/);
});
