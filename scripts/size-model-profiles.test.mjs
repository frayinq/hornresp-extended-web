import test from 'node:test';
import assert from 'node:assert/strict';
import {profileRadius} from '../visuals.js';
const a=100,b=900,r1=Math.sqrt(a/Math.PI),r2=Math.sqrt(b/Math.PI);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);
test('size model honors solver flare equations and parameters',()=>{
  const radius=(profile,param,t)=>profileRadius({a,b,l:50,profile,param},t);
  for(const t of [0,.25,.5,.75,1]){
    for(const profile of ['Con','Exp','Par','Bes','Hyp']){
      close(radius(profile,1,0),r1);close(radius(profile,1,1),r2);
    }
    close(radius('Bes',1,t),radius('Par',0,t));
    close(radius('Bes',2,t),radius('Con',0,t));
    close(radius('Bes',0,t),r1);
    close(radius('Hyp',1,t),radius('Exp',0,t));
    close(radius('Bes',-2,t),r1*(1+t*((b/a)**(-.5)-1))**(-1));
    const T=.5,ratio=r2/r1,rate=Math.log((ratio+Math.sqrt(ratio**2-1+T*T))/(1+T));
    close(radius('Hyp',T,t),r1/2*((1+T)*Math.exp(t*rate)+(1-T)*Math.exp(-t*rate)));
  }
  assert.notEqual(radius('Hyp',.5,.5),radius('Hyp',1,.5));
  assert.notEqual(radius('Bes',-2,.5),radius('Bes',1,.5));
  assert.ok(Number.isFinite(profileRadius({a:100,b:20,profile:'Hyp',param:0},.5)));
});
