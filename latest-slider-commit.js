// Keep local thumb/number updates immediate; expensive models see only the
// newest quiet value, with the exact final value flushed on pointer release.
export function createLatestSliderCommit(commit,{delay=140,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let timer=null,latest,has=false;
 function flush(){
   if(timer!==null){clearTimer(timer);timer=null;}
   if(!has)return false;
   const value=latest;has=false;commit(value);return true;
 }
 return {schedule(value){
   latest=value;has=true;
   if(timer!==null)clearTimer(timer);
   timer=setTimer(flush,delay);
 },flush,cancel(){
   if(timer!==null)clearTimer(timer);
   timer=null;has=false;
 }};
}
