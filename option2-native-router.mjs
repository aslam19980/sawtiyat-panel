// Uninstalled browser-side action routing. Native auth and preview code are inherited; no token is returned here.
const routeRoot='/functions/v1/sawtiyat-r2-option2/owner/';
const cats=new Set(['sermon','lecture','women-lecture','lesson','varied']);
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const checksum=/^[a-f0-9]{64}$/;
const error=()=>Error('Exact release could not be confirmed; refresh, do not publish again blindly');
export function makeOption2NativeRouter({ownerRequest,ownerActive}){
 if(typeof ownerRequest!=='function'||typeof ownerActive!=='function')throw error();
 const pending=new Map(),attestations=new Map();let epoch=0;
 function authorize(e){if(e!==epoch||!ownerActive())throw error();}
 const status=async(e)=>{authorize(e);const m=await ownerRequest(routeRoot+'status');authorize(e);if(!m||!['legacy','dual','r2'].includes(m.provider)||!Number.isSafeInteger(m.generation)||m.generation<1)throw error();return m;};
 const reset=()=>{pending.clear();attestations.clear();epoch++;};
 async function inspect(native){
  const e=epoch,m=await status(e);
  if(!cats.has(native?.category)||!uuid.test(native.id)||!checksum.test(native.digest)||typeof native.title!=='string'||typeof native.path!=='string')throw error();
  if(m.provider==='legacy'){if(pending.has(native.id))throw error();return {route:'legacy',generation:m.generation,epoch:e,draftId:native.id};}
  const q=new URLSearchParams({draft:native.id,category:native.category}).toString();
  const response=await ownerRequest(routeRoot+'review?'+q);authorize(e);
  const d=response?.review;
  if(!d||m.provider!==response.mode?.provider||m.generation!==response.mode?.generation||d.draftId!==native.id||d.category!==native.category||d.title!==native.title||d.sha!==native.digest||d.path!==native.path||(d.groupId??null)!==(native.groupId??null)||(d.groupTitle??null)!==(native.groupTitle??null)||!checksum.test(d.revision))throw error();
  if(native.category==='varied'&&response.historicallyLegacy===true){if(pending.has(native.id))throw error();return {route:'legacy-existing',provider:m.provider,generation:m.generation,epoch:e,draftId:native.id};}
  if(m.provider==='r2'&&typeof m.noticeEnabled!=='boolean')throw error();
  return {route:m.provider,generation:m.generation,epoch:e,review:d,noticeEnabled:m.provider==='r2'?m.noticeEnabled:true};
 }
 function hasAttestation(view){const a=attestations.get(view?.review?.draftId);return a?.key===JSON.stringify([view?.review?.revision,view?.generation,view?.route]);}
 function attachAttestation(view,receipt){
  authorize(view?.epoch);
  if(!['dual','r2'].includes(view?.route)||!uuid.test(view?.review?.draftId)||!checksum.test(view?.review?.revision)||!uuid.test(receipt?.id)||receipt?.state!=='verified_draft')throw error();
  const id=view.review.draftId,key=JSON.stringify([view.review.revision,view.generation,view.route]);
  if(pending.has(id)||attestations.has(id)&&attestations.get(id).key===key&&attestations.get(id).id!==receipt.id)throw error();
  attestations.set(id,{key,id:receipt.id});
 }
 async function commit(view,sendOnFirst,legacy){
  if(!view||typeof sendOnFirst!=='boolean')throw error();
  const m=await status(view.epoch);
  if((view.route==='legacy-existing'?view.provider:view.route)!==m.provider||view.generation!==m.generation)throw error();
  if(view.route==='legacy'||view.route==='legacy-existing'){
   // Existing native route carries the approved legacy notice policy. Never replay there after R2 work.
   if(!uuid.test(view.draftId)||pending.has(view.draftId)||typeof legacy!=='function'||sendOnFirst!==true)throw error();return {route:view.route,result:await legacy()};
  }
  if(!view.review||!uuid.test(view.review.draftId)||(view.route==='r2'&&sendOnFirst&&m.noticeEnabled!==true))throw error();
  const r=view.review, key=r.draftId;
  const signature=JSON.stringify([r.revision,view.generation,view.route,sendOnFirst]);
  let stored=pending.get(key);
  if(stored&&stored.signature!==signature)throw error();
  if(!stored){
   const att=attestations.get(key);
   if(!att||att.key!==JSON.stringify([r.revision,view.generation,view.route]))throw Error('تحقّق من رفع المسودة قبل النشر.');
   stored={signature,review:{...r,generation:view.generation,provider:view.route,sendOnFirst,requestId:att.id}};pending.set(key,stored);
  }
  if(stored.inFlight)throw error();stored.inFlight=true;
  try{
   const result=await ownerRequest(routeRoot+'publish',{method:'POST',data:stored.review});authorize(view.epoch);
   if(result?.state!=='committed'||result.releaseId!==(r.category==='varied'?r.draftId:stored.review.requestId))throw error();
   pending.delete(key);attestations.delete(key);return {route:view.route,result:{publishedId:result.releaseId}};
  }finally{stored.inFlight=false;}
 }
 return {inspect,attachAttestation,hasAttestation,commit,reset};
}
