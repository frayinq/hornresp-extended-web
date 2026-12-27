// Validate the limited fields before passing them to an explicitly configured
// submission adapter. The backend must independently enforce these rules.
export const DRIVER_SUGGESTION_FIELDS=Object.freeze([
 Object.freeze({key:'brand',label:'Brand',maxLength:80,required:true}),
 Object.freeze({key:'model',label:'Model',maxLength:120,required:true}),
 Object.freeze({key:'version',label:'Version (optional)',maxLength:80,required:false})
]);
export const DRIVER_PARAMETER_SOURCES=Object.freeze([
 Object.freeze({value:'unknown',label:'Unknown'}),
 Object.freeze({value:'speakerbench',label:'Speakerbench'}),
 Object.freeze({value:'manufacturer',label:'Manufacturer'}),
 Object.freeze({value:'self_measured',label:'Self-measured'}),
 Object.freeze({value:'other_database',label:'Other database'})
]);
export const SOURCE_URL_MAX_LENGTH=512;
export function validateDriverSuggestion(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(key=>!['brand','model','version','parameterSource','sourceUrl'].includes(key)))throw new Error('Invalid suggestion fields.');
 const value={};
 for(const {key,label,maxLength,required} of DRIVER_SUGGESTION_FIELDS){
  const raw=input?.[key];
  if(typeof raw!=='string'&&raw!=null)throw new Error(`Enter ${label.toLowerCase()} as text.`);
  const text=(raw??'').trim();
  if(required&&!text)throw new Error(`${label} is required.`);
  if(text.length>maxLength)throw new Error(`${label} must be ${maxLength} characters or fewer.`);
  if(/[\x00-\x1f\x7f-\x9f\u2028\u2029<>@`*_~]/u.test(raw??'')||/https?:\/\//i.test(text))throw new Error(`${label} must be plain text, without links or mentions.`);
  value[key]=text;
 }
 const source=input?.parameterSource??'unknown';
 if(!DRIVER_PARAMETER_SOURCES.some(item=>item.value===source))throw new Error('Choose a valid parameter source.');
 value.parameterSource=source;
 const rawUrl=input?.sourceUrl??'';
 if(typeof rawUrl!=='string')throw new Error('Enter a source link as text.');
 const sourceUrl=rawUrl.trim();
 if(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/u.test(rawUrl))throw new Error('Enter a valid single-line source URL.');
 if(sourceUrl.length>SOURCE_URL_MAX_LENGTH)throw new Error('Source URL is too long.');
 if(sourceUrl){
  let url;
  try{if(!/^https?:\/\//i.test(sourceUrl)||/[\x00-\x20\x7f<>]/u.test(sourceUrl))throw Error();url=new URL(sourceUrl);}catch{throw new Error('Enter a valid HTTP or HTTPS source URL.');}
  if(!['https:','http:'].includes(url.protocol)||!url.hostname||url.username||url.password)throw new Error('Source links must use HTTP or HTTPS and cannot contain credentials.');
 }
 value.sourceUrl=sourceUrl;
 return value;
}
// Only an adapter returning an explicit confirmation may report success.
export async function sendDriverSuggestion(input,submit){
 const payload=validateDriverSuggestion(input);
 if(typeof submit!=='function')throw new Error('Driver suggestion submission is unavailable.');
 const result=await submit(payload);
 if(result?.confirmed!==true||typeof result.duplicate!=='boolean')throw new Error('Submission was not confirmed. Please try again later.');
 return result;
}

export const DRIVER_SUGGESTION_ENDPOINT='https://hornresp-repo-bot.hornresp-repo-slack-bot.workers.dev/driver-suggestion';
export const CONTRIBUTOR_ID_STORAGE_KEY='hornresp.driver-suggestion.contributor-id.v1';
const UUID_V4=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Lazy and scoped exclusively to a validated submission. Never use a
// transient ID if storage is disabled; only send a stored UUIDv4.
function storedContributorId(getStorage,randomUUID){
 try{
  const storage=getStorage();if(!storage)return undefined;
  const existing=storage.getItem(CONTRIBUTOR_ID_STORAGE_KEY);
  if(typeof existing==='string'&&UUID_V4.test(existing))return existing.toLowerCase();
  const id=randomUUID();if(typeof id!=='string'||!UUID_V4.test(id))return undefined;
  const normalized=id.toLowerCase();storage.setItem(CONTRIBUTOR_ID_STORAGE_KEY,normalized);
  return storage.getItem(CONTRIBUTOR_ID_STORAGE_KEY)===normalized?normalized:undefined;
 }catch{return undefined;}
}
export function createDriverSuggestionSubmitter(fetchImpl=globalThis.fetch,{
 getStorage=()=>globalThis.localStorage,randomUUID=()=>globalThis.crypto?.randomUUID?.()
}={}){
 return async input=>{
  const payload=validateDriverSuggestion(input);
  const contributorId=storedContributorId(getStorage,randomUUID);
  if(contributorId)payload.contributorId=contributorId;
  let response;
  try{response=await fetchImpl(DRIVER_SUGGESTION_ENDPOINT,{
   method:'POST',mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
   headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),
   signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined
  });}catch{throw new Error('Could not confirm submission. Check your connection and try again.');}
  if(response.status===409)throw new Error('This suggestion is being processed. Please wait a moment before trying again.');
  if(response.status===429){
   const retry=response.headers?.get('Retry-After');const seconds=retry&&/^\d+$/.test(retry)?Number(retry):null;
   const wait=seconds>0&&seconds<=3600?` Please wait about ${Math.ceil(seconds/60)} minute${seconds>60?'s':''} before retrying.`:' Please try again later.';
   throw new Error('Too many suggestions.'+wait);
  }
  if(response.status===503)throw new Error('Suggestions are temporarily unavailable. Please try again later.');
  if(response.status===403)throw new Error('Submission is unavailable from this page. Your entries are kept.');
  if(response.status===400||response.status===422)throw new Error('The suggestion could not be accepted. Check the fields and try again.');
  if(response.status!==200)throw new Error('Submission was not confirmed. Please try again later.');
  let body;try{body=await response.json();}catch{throw new Error('Submission was not confirmed. Please try again later.');}
  if(body?.ok!==true||typeof body.duplicate!=='boolean')throw new Error('Submission was not confirmed. Please try again later.');
  return {confirmed:true,duplicate:body.duplicate};
 };
}
