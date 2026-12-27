/** Wait for the visible response to finish and receive a paint opportunity
 * before doing expensive, non-solver model work. Latest request wins. */
export function createDeferredModelRender({isResponseBusy,requestFrame=globalThis.requestAnimationFrame.bind(globalThis),cancelFrame=globalThis.cancelAnimationFrame.bind(globalThis),queueTask=fn=>setTimeout(fn,0),cancelTask=clearTimeout}){
 let pending=null,frame=null,task=null;
 function clearScheduled(){
  if(frame!==null)cancelFrame(frame);if(task!==null)cancelTask(task);
  frame=task=null;
 }
 function cancel(){clearScheduled();pending=null;}
 function wake(){
  if(!pending||frame!==null||task!==null||isResponseBusy())return;
  // A first frame can paint the response; a second allows the browser to
  // present it before the next task starts expensive synchronous geometry.
  const job=pending;
  frame=requestFrame(()=>{
   frame=null;if(job!==pending||isResponseBusy())return;
   frame=requestFrame(()=>{
    frame=null;if(job!==pending||isResponseBusy())return;
    task=queueTask(()=>{
     task=null;if(job!==pending||isResponseBusy())return;
     pending=null;job();
    });
   });
  });
 }
 function request(render){cancel();pending=render;wake();}
 return {request,wake,cancel};
}
