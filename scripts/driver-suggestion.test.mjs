import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDriverSuggestion,sendDriverSuggestion,createDriverSuggestionSubmitter,DRIVER_SUGGESTION_ENDPOINT} from '../driver-suggestion.js';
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
