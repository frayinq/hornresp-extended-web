import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDriverSuggestion,sendDriverSuggestion,createDriverSuggestionSubmitter,DRIVER_SUGGESTION_ENDPOINT,CONTRIBUTOR_ID_STORAGE_KEY} from '../driver-suggestion.js';
test('required brand and model, optional version, trimmed and bounded',()=>{
 assert.deepEqual(validateDriverSuggestion({brand:' Sundown ',model:' Xv3 15 ',version:' D2 '}),{brand:'Sundown',model:'Xv3 15',version:'D2',parameterSource:'unknown',sourceUrl:''});
 assert.deepEqual(validateDriverSuggestion({brand:'Dayton Audio',model:'MX15-22'}),{brand:'Dayton Audio',model:'MX15-22',version:'',parameterSource:'unknown',sourceUrl:''});
 assert.throws(()=>validateDriverSuggestion({brand:'',model:'X'}),/Brand is required/);
 assert.throws(()=>validateDriverSuggestion({brand:'X',model:' '}),/Model is required/);
 assert.throws(()=>validateDriverSuggestion({brand:'X'.repeat(81),model:'X'}),/80 characters/);
});
test('no Slack mention, link, markup or multiline input',()=>{
 for(const invalid of ['<@U123>','@channel','*hi*','https://example.org','A\nB','`hi`'])assert.throws(()=>validateDriverSuggestion({brand:'Example',model:invalid}),/plain text/);
});
test('explicit backend confirmation is required, no submission on invalid input',async()=>{
 let count=0;const submit=async data=>{count++;assert.equal(data.model,'Example');return {confirmed:true,duplicate:false};};
 await assert.rejects(sendDriverSuggestion({brand:'A'},submit),/Model is required/);assert.equal(count,0);
 assert.equal((await sendDriverSuggestion({brand:'A',model:'Example'},submit)).confirmed,true);assert.equal(count,1);
 await assert.rejects(sendDriverSuggestion({brand:'A',model:'Example'},async()=>({ok:true})),/not confirmed/);
 await assert.rejects(sendDriverSuggestion({brand:'A',model:'Example'}),/unavailable/);
});

test('parameter source enum and HTTP(S) optional source URL are bounded and validated',()=>{
 const base={brand:'Dayton',model:'MX15'};
 for(const parameterSource of ['speakerbench','manufacturer','self_measured','other_database','unknown'])assert.equal(validateDriverSuggestion({...base,parameterSource}).parameterSource,parameterSource);
 assert.throws(()=>validateDriverSuggestion({...base,parameterSource:'other'}),/valid parameter source/);
 for(const sourceUrl of ['https://example.org/spec.pdf','http://example.org/driver?id=1'])assert.equal(validateDriverSuggestion({...base,sourceUrl}).sourceUrl,sourceUrl);
 for(const sourceUrl of ['ftp://example.org','javascript:alert(1)','https://user:pass@example.org','https://example.org/\npath','https://example.org/<x>','https://example.org/'+ 'x'.repeat(2048)])assert.throws(()=>validateDriverSuggestion({...base,sourceUrl}),/URL|credentials/);
});

const sample={brand:' Example ',model:' M1 ',version:' V2 ',parameterSource:'manufacturer',sourceUrl:'https://example.org/spec.pdf'};
test('exact POST contract, no auth, no credentials, no redirects; success and duplicates are distinct',async()=>{
 for(const duplicate of [false,true]){
  let calls=0;const submit=createDriverSuggestionSubmitter(async(url,options)=>{
    calls++;assert.equal(url,DRIVER_SUGGESTION_ENDPOINT);assert.equal(options.method,'POST');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');assert.deepEqual(options.headers,{'Content-Type':'application/json'});assert.deepEqual(JSON.parse(options.body),{brand:'Example',model:'M1',version:'V2',parameterSource:'manufacturer',sourceUrl:'https://example.org/spec.pdf'});return new Response(JSON.stringify({ok:true,duplicate}),{status:200});
  });assert.deepEqual(await sendDriverSuggestion(sample,submit),{confirmed:true,duplicate});assert.equal(calls,1);
 }
});
test('network, malformed success, non-200, rate and origin errors never confirm',async()=>{
 for(const [status,body,pattern] of [[200,'bad',/not confirmed/],[200,'{"ok":true}',/not confirmed/],[200,'{"ok":false,"duplicate":false}',/not confirmed/],[201,'{"ok":true,"duplicate":false}',/not confirmed/],[409,'{}',/being processed/],[429,'{}',/Too many.*2 minutes/],[503,'{}',/temporarily unavailable/],[403,'{}',/unavailable from this page/],[422,'{}',/not be accepted/]]){
   const submit=createDriverSuggestionSubmitter(async()=>new Response(body,{status,headers:{'Retry-After':'120'}}));await assert.rejects(sendDriverSuggestion(sample,submit),pattern);
 }
 await assert.rejects(sendDriverSuggestion(sample,createDriverSuggestionSubmitter(async()=>{throw Error('network')})),/Could not confirm/);
});
test('strict bounds, exact allowed keys and raw control characters',()=>{
 for(const extra of [{extra:'x'},{version:'x'.repeat(81)},{sourceUrl:'https://example.org/'+ 'x'.repeat(512)},{brand:'A\n'},{model:'\tB'},{sourceUrl:'https://example.org\n'}])assert.throws(()=>validateDriverSuggestion({...sample,...extra}));
});

const uuid1='42f9f5a6-a254-4f46-a9d1-1d32974a5610';
const uuid2='ffab2e81-370d-4d2b-8b66-9ae6ebcbd991';
function fakeStorage(initial){const values=new Map(initial===undefined?[]:[[CONTRIBUTOR_ID_STORAGE_KEY,initial]]);return {getItem:key=>values.get(key)??null,setItem:(key,val)=>values.set(key,val),values};}
function mockDelivery(payloads){return async(_url,options)=>{payloads.push(JSON.parse(options.body));return new Response('{"ok":true,"duplicate":false}',{status:200});};}
test('identifier created only on first valid submit, stored and reused across adapter instances',async()=>{
 const storage=fakeStorage(),payloads=[];let generated=0,reads=0;
 const create=()=>createDriverSuggestionSubmitter(mockDelivery(payloads),{getStorage:()=>{reads++;return storage;},randomUUID:()=>{generated++;return uuid1;}});
 const submit=create();assert.equal(reads,0);assert.equal(generated,0);assert.equal(storage.values.size,0);
 await assert.rejects(submit({brand:'Example'}),/Model is required/);assert.equal(reads,0);assert.equal(payloads.length,0);
 await submit(sample);assert.equal(generated,1);assert.equal(storage.getItem(CONTRIBUTOR_ID_STORAGE_KEY),uuid1);assert.equal(payloads[0].contributorId,uuid1);
 await create()(sample);assert.equal(generated,1);assert.equal(payloads[1].contributorId,uuid1);
});
test('invalid persisted ID replaced; unavailable crypto/storage or failed persistence omits field',async()=>{
 const payloads=[],invalid=fakeStorage('not-a-uuid');
 await createDriverSuggestionSubmitter(mockDelivery(payloads),{getStorage:()=>invalid,randomUUID:()=>uuid2})(sample);
 assert.equal(payloads.at(-1).contributorId,uuid2);assert.equal(invalid.getItem(CONTRIBUTOR_ID_STORAGE_KEY),uuid2);
 for(const options of [
  {getStorage:()=>{throw Error('denied');},randomUUID:()=>uuid1},
  {getStorage:()=>null,randomUUID:()=>uuid1},
  {getStorage:()=>fakeStorage(),randomUUID:()=>undefined},
  {getStorage:()=>fakeStorage(),randomUUID:()=>{throw Error('unavailable');}},
  {getStorage:()=>fakeStorage(),randomUUID:()=> 'invalid'},
  {getStorage:()=>({getItem:()=>null,setItem:()=>{throw Error('quota');}}),randomUUID:()=>uuid1},
  {getStorage:()=>({getItem:()=>null,setItem:()=>{}}),randomUUID:()=>uuid1}
 ]){await createDriverSuggestionSubmitter(mockDelivery(payloads),options)(sample);assert.equal(Object.hasOwn(payloads.at(-1),'contributorId'),false);}
});
test('caller supplied contributor ID is rejected rather than trusted',async()=>{
 const payloads=[];const submit=createDriverSuggestionSubmitter(mockDelivery(payloads),{getStorage:()=>fakeStorage(),randomUUID:()=>uuid1});
 await assert.rejects(submit({...sample,contributorId:uuid2}),/Invalid suggestion fields/);assert.equal(payloads.length,0);
});
