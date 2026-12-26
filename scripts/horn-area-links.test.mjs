import test from 'node:test';
import assert from 'node:assert/strict';
import {allowSteppedSegments,normalizeSteppedSegments,supportsSteppedSegments,setAllowSteppedSegments,createHornAreaModel,serialAreaPairs} from '../horn-area-links.js';
import {newEditorRecord,wizardSetAllProfiles,wizardSetProfile} from '../editor.js';
import {createDesktopFileActions} from '../desktop-file-actions.js';
const row=(a,b,profile='Con',l=20)=>({a,b,l,profile});
const smooth=(a,b,l1,l2,old1,old2)=>Math.max(Math.min(old1,old2),Math.min(Math.max(old1,old2),((Math.sqrt(a)*l2+Math.sqrt(b)*l1)/(l1+l2))**2));
const path=(group,items)=>({group,items,min:1,max:256,profiles:['Con','Cyl','Exp']});
function ph(n=1){return {id:'ph'+n,topology:'PH'+n,family:'horn',mode:'paraflex',params:[],sections:[
 path('mainClosed',[row(100,200),row(200,300)]),
 path('mainBetween',[row(300,500),row(500,700)]),
 path('mainMouth',[row(700,1000),row(1000,1500)]),
 path('loopClosed',[row(110,210),row(210,310)]),
 path('loopMiddle',[row(310,510),row(510,710)]),
 path('loopExit',[row(710,810),row(810,910)])
]}}
function serial(id,mode,groups){return {id,mode,family:'horn',params:[],sections:groups.map(g=>path(g,[row(100,200),row(200,300)]))}}
test('PH1/2 physically serial return shares H6 end and H7 start; PH3/4 do not',()=>{
 for(let i=1;i<=4;i++){
  const model=ph(i),s=newEditorRecord(model),g=createHornAreaModel(model,s);
  assert.equal(allowSteppedSegments(model,s),false);
  assert.equal(g.get('mainClosed',1,'b'),g.get('mainBetween',0,'a'));
  assert.equal(g.get('mainBetween',1,'b'),g.get('mainMouth',0,'a'));
  assert.equal(g.get('loopClosed',1,'b'),g.get('loopMiddle',0,'a'));
  assert.equal(g.get('loopMiddle',1,'b')===g.get('loopExit',0,'a'),i<=2);
  assert.notEqual(g.get('mainClosed',1,'b'),g.get('loopClosed',1,'b'));
  g.set(g.get('loopClosed',1,'b'),425);
  assert.equal(s.sections.loopClosed[1].b,425);assert.equal(s.sections.loopMiddle[0].a,425);
  assert.equal(s.sections.mainClosed[1].b,300);
  g.set(g.get('loopMiddle',1,'b'),650);
  assert.equal(s.sections.loopExit[0].a,i<=2?650:710);
 }
});
test('serial, tapped, offset, stubbed, compound link within true path only',()=>{
 for(const [id,mode,groups] of [['front-loaded','serial',['main']],['rear-loaded','serial-rear',['main']],['th','tapped',['main']],['od','offset',['main']],['sh1','stubbed',['main','stub']],['ch','compound',['front','rear']]]){
  const model=serial(id,mode,groups),s=newEditorRecord(model),g=createHornAreaModel(model,s);
  for(const group of groups){assert.equal(g.get(group,0,'b'),g.get(group,1,'a'));g.set(g.get(group,0,'b'),777);assert.equal(s.sections[group][1].a,777);}
  if(groups.length>1)assert.notEqual(g.get(groups[0],1,'b'),g.get(groups[1],0,'a'));
 }
});
test('legacy unequal values enable step preference without mutating geometry',()=>{
 const model=ph(),s=newEditorRecord(model);s.sections.loopMiddle[0].a=999;
 const exact=JSON.stringify(s.sections);
 normalizeSteppedSegments(model,s);assert.equal(s.allowSteppedSegments,true);
 assert.equal(JSON.stringify(s.sections),exact);
 const restored=JSON.parse(JSON.stringify(s));
 assert.equal(allowSteppedSegments(model,restored),true);
 const g=createHornAreaModel(model,s),a=g.get('loopClosed',1,'b'),b=g.get('loopMiddle',0,'a');
 assert.notEqual(a,b);g.set(a,314);assert.equal(s.sections.loopMiddle[0].a,999);
 assert.equal(setAllowSteppedSegments(model,s,false),true);
 const expected=smooth(210,510,20,20,314,999);
 assert.equal(s.sections.loopClosed[1].b,expected);
 assert.equal(s.sections.loopMiddle[0].a,expected);
 assert.equal(s.sections.loopMiddle[0].b,510);
 assert.equal(allowSteppedSegments(model,s),false);assert.equal(s.allowSteppedSegments,undefined);
});
test('explicit stepping splits matching endpoints and keeps whole native areas, lengths and profiles unchanged until edit',()=>{
 const model=ph(),s=newEditorRecord(model),exact=JSON.stringify(s.sections);
 assert.equal(setAllowSteppedSegments(model,s,true),true);assert.equal(JSON.stringify(s.sections),exact);
 const g=createHornAreaModel(model,s);
 assert.notEqual(g.get('loopMiddle',1,'b'),g.get('loopExit',0,'a'));
 g.set(g.get('loopExit',0,'a'),222);assert.equal(s.sections.loopMiddle[1].b,710);
 assert.equal(s.sections.loopExit[0].a,222);assert.equal(s.sections.loopExit[0].l,20);
});
test('cylinder equality propagates over actual shared path only; stepping isolates next endpoints',()=>{
 const model=ph(),s=newEditorRecord(model);s.sections.loopMiddle[0].profile='Cyl';s.sections.loopMiddle[0].b=310;s.sections.loopMiddle[1].a=310;
 let g=createHornAreaModel(model,s);g.set(g.get('loopClosed',1,'b'),600);
 assert.equal(s.sections.loopMiddle[0].a,600);assert.equal(s.sections.loopMiddle[0].b,600);assert.equal(s.sections.loopMiddle[1].a,600);
 assert.ok(setAllowSteppedSegments(model,s,true));g=createHornAreaModel(model,s);
 g.set(g.get('loopMiddle',0,'a'),650);
 assert.equal(s.sections.loopMiddle[0].b,650);assert.equal(s.sections.loopMiddle[1].a,600);assert.equal(s.sections.loopClosed[1].b,600);
});
test('wizard changes profile on smooth PH paths consistently; direct/unsupported unaffected',()=>{
 const model=ph(),s=newEditorRecord(model);
 assert.ok(wizardSetProfile(model.sections[3],s.sections.loopClosed,1,'Cyl',model,s));
 assert.equal(s.sections.loopClosed[1].b,s.sections.loopMiddle[0].a);
 assert.equal(allowSteppedSegments(model,s),false);
 assert.ok(wizardSetAllProfiles(model,s,'Cyl'));assert.equal(allowSteppedSegments(model,s),false);
 for(const [a,b] of serialAreaPairs(model,s))assert.equal(s.sections[a.group][a.index][a.side],s.sections[b.group][b.index][b.side]);
 assert.equal(supportsSteppedSegments({family:'direct',sections:[]}),false);
 assert.equal(supportsSteppedSegments({family:'horn',sections:[{...path('main',[row(100,200)]),linkAreas:false}]}),false);
});
test('changing segment count retains exact previous geometry rather than forcing equality',()=>{
 const model=ph(),s=newEditorRecord(model);s.sections.loopClosed.pop();
 normalizeSteppedSegments(model,s);
 assert.equal(s.allowSteppedSegments,true);assert.equal(s.sections.loopClosed[0].b,210);assert.equal(s.sections.loopMiddle[0].a,310);
});

test('same upstream station row count and identities when enabling steps; downstream values appear only alongside that station',()=>{
 const model=ph(),s=newEditorRecord(model);
 const smooth=createHornAreaModel(model,s);
 const rowKeys=g=>model.sections.map(p=>g.rowsFor(p.group).map(x=>x.node.refs[0]));
 const expected=rowKeys(smooth);
 const h6=smooth.rowsFor('loopMiddle'),h7=smooth.rowsFor('loopExit');
 assert.equal(h6.at(-1).node.refs[0].index,1);
 assert.equal(h6.at(-1).node.refs[0].side,'b');
 assert.equal(h7[0].node.refs[0].side,'b'); // no duplicate H7:S1 row
 assert.equal(h6.at(-1).step,null);
 setAllowSteppedSegments(model,s,true);
 const stepped=createHornAreaModel(model,s);
 assert.deepEqual(rowKeys(stepped),expected);
 const station=stepped.rowsFor('loopMiddle').at(-1);
 assert.deepEqual(station.step.refs,[{group:'loopExit',index:0,side:'a'}]);
 assert.equal(stepped.area(station.step),710);
 stepped.set(station.step,712);assert.equal(stepped.area(station.node),710);
 assert.equal(s.sections.loopExit[0].a,712);
 assert.equal(stepped.rowsFor('loopExit')[0].node.refs[0].side,'b');
});

test('disabling steps computes each local target simultaneously from original serial neighbors and leaves independent branches intact',()=>{
 for(let n=1;n<=4;n++){
  const model=ph(n),s=newEditorRecord(model);
  const pairs=serialAreaPairs(model,s);
  for(const [,b] of pairs)s.sections[b.group][b.index][b.side]+=31;
  const before=structuredClone(s),expected=structuredClone(s.sections);
  for(const [a,b] of pairs){
    const l=before.sections[a.group][a.index],r=before.sections[b.group][b.index];
    const value=smooth(l.a,r.b,l.l,r.l,l.b,r.a);
    expected[a.group][a.index][a.side]=value;
    expected[b.group][b.index][b.side]=value;
  }
  assert.equal(setAllowSteppedSegments(model,s,false),true);
  assert.deepEqual(s.sections,expected);
  if(n>=3)assert.equal(s.sections.loopExit[0].a,before.sections.loopExit[0].a);
  assert.equal(allowSteppedSegments(model,s),false);
 }
});
test('local radius respects actual nonuniform lengths, expanding and contracting flares, clamps extrapolation, and midpoint fallback',()=>{
 const cases=[
  {rows:[row(100,300,'Con',10),row(700,900,'Con',30)],expected:smooth(100,900,10,30,300,700)}, // expanding
  {rows:[row(900,700,'Con',30),row(200,100,'Con',10)],expected:smooth(900,100,30,10,700,200)}, // contracting
  {rows:[row(10,300,'Con',20),row(700,15,'Con',20)],expected:300}, // low clamp
  {rows:[row(2000,300,'Con',20),row(700,3000,'Con',20)],expected:700}, // high clamp
  {rows:[row(0,100),row(900,900)],expected:400}, // invalid neighbor radius midpoint
  {rows:[row(100,100,'Con',0),row(900,900)],expected:400}, // invalid length radius midpoint
 ];
 for(const {rows:segments,expected} of cases){
  const model=serial('horn','serial',['main']),s={id:'horn',values:{},sections:{main:structuredClone(segments)},allowSteppedSegments:true};
  assert.ok(setAllowSteppedSegments(model,s,false));
  assert.equal(s.sections.main[0].b,expected);assert.equal(s.sections.main[1].a,expected);
  assert.equal(s.sections.main[0].a,segments[0].a);assert.equal(s.sections.main[1].b,segments[1].b);
 }
});
test('cylinder chain with shared targets picks one valid area and propagates only physically related endpoints',()=>{
 const model=ph(),s=newEditorRecord(model);
 setAllowSteppedSegments(model,s,true);
 s.sections.loopClosed[1].b=315;
 s.sections.loopMiddle=[row(444,444,'Cyl'),row(555,555,'Cyl')];
 s.sections.loopExit[0]=row(888,810);
 const unrelated=structuredClone(s.sections.mainClosed);
 const values=[
   smooth(210,444,20,20,315,444),
   smooth(444,555,20,20,444,555),
   smooth(555,810,20,20,555,888)
 ];
 const expected=(values.reduce((n,a)=>n+Math.sqrt(a),0)/values.length)**2;
 setAllowSteppedSegments(model,s,false);
 assert.deepEqual(s.sections.loopMiddle.map(x=>[x.a,x.b]),[[expected,expected],[expected,expected]]);
 assert.deepEqual([s.sections.loopExit[0].a,s.sections.loopExit[0].b],[expected,810]);
 assert.deepEqual(s.sections.mainClosed,unrelated);
 assert.equal(allowSteppedSegments(model,s),false);
});
test('cylinder chain with intersecting step intervals clamps common radius to their intersection',()=>{
 const model=serial('horn','serial',['main']),s={id:'horn',values:{},sections:{main:[row(100,100),row(200,200,'Cyl'),row(300,300)]},allowSteppedSegments:true};
 setAllowSteppedSegments(model,s,false);
 assert.deepEqual(s.sections.main.map(x=>[x.a,x.b]),[[100,200],[200,200],[200,300]]);
});
test('disabling steps plus native area changes is one undo even immediately after editing the same Step field',async()=>{
 const model=ph();let s=newEditorRecord(model);
 const history=createDesktopFileActions({getState:()=>s,loadState:x=>{s=x;history.noteState(x);},now:()=>100,storage:{getItem:()=>null,setItem(){}}});
 history.resetHistory(s);
 setAllowSteppedSegments(model,s,true);history.noteState(s);
 s.sections.loopMiddle[0].a=999;history.noteState(s);
 const before=structuredClone(s);
 setAllowSteppedSegments(model,s,false);history.noteState(s);
 const after=structuredClone(s);
 assert.equal(s.sections.loopMiddle[0].a,s.sections.loopClosed[1].b);
 await history.handle('undo');assert.deepEqual(s,before);
 await history.handle('redo');assert.deepEqual(s,after);
});
