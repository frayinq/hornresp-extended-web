self.onmessage=async({data})=>{
 try{
   self.postMessage({stage:"loading"});
   const {findFitRecommendation}=await import(new URL("./fit-recommendation.js"+new URL(import.meta.url).search,import.meta.url));
   self.postMessage({stage:"searching"});
   self.postMessage(findFitRecommendation(data));
 }catch(e){self.postMessage({recommendation:null,attempted:0,error:e?.message||"Worker failed"});}
};
