// Browser-only transport helper for the private owner panel. This does not save metadata or publish.
const idRe=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const hashRe=/^[0-9a-f]{64}$/;
const mimeByExt={mp3:'audio/mpeg',m4a:'audio/mp4',ogg:'audio/ogg',wav:'audio/wav'};
const categorySet=new Set(['lesson','varied','sermon','lecture','women-lecture']);
export async function uploadReviewedDraft({file,draft,ownerRequest,r2Origin,bucket,physicalPrefix='',onPhase=()=>{},signal,now=Date.now,fetcher=fetch}){
 const {category,draftId,revision,ext,bytes,sha}=draft??{};
 const mime=mimeByExt[ext];
 if(!(physicalPrefix===''||/^fixture-direct-[a-z0-9]{12}\/$/.test(physicalPrefix))||!(file instanceof Blob)||!idRe.test(draftId??'')||!categorySet.has(category)||!hashRe.test(revision??'')||!hashRe.test(sha??'')||!mime||file.size!==bytes||bytes<44||bytes>50_000_000)throw Error('الملف لا يطابق بيانات المسودة.');
 onPhase('authorizing');
 const ticket=await ownerRequest('/owner/upload-ticket',{draftId,category,editRevision:revision,bytes,ext,sha256:sha},{signal});
 let target;try{target=new URL(ticket.url);}catch{throw Error('لم يتأكد رابط الرفع الخاص.');}
 const releaseId=category==='varied'?draftId:ticket.id;
 if(!idRe.test(ticket.id??'')||!Number.isSafeInteger(ticket.expiresAt)||ticket.expiresAt<=now()+5000||ticket.expiresAt>now()+300000||target.protocol!=='https:'||target.origin!==r2Origin||target.pathname!==`/${bucket}/${physicalPrefix}${releaseId}-${sha}.${ext}`||target.hash||target.username||target.password||ticket.headers?.['content-type']!==mime||ticket.headers?.['if-none-match']!=='*')throw Error('لم يتأكد رابط الرفع الخاص.');
 onPhase('uploading');
 const p=await fetcher(target.href,{method:'PUT',body:file,headers:{'content-type':mime,'if-none-match':'*'},mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal});
 // A varied draft keeps its immutable key even after unpublish. A create-only collision is never proof;
 // only the server may independently reread and accept both exact copies before explicit publication.
 if(!p.ok&&!(category==='varied'&&p.status===412)){await p.body?.cancel().catch(()=>{});throw Error('الرفع الخاص لم يكتمل؛ المسودة لم تُنشر.');}
 await p.body?.cancel().catch(()=>{});
 onPhase('verifying');
 const receipt=await ownerRequest('/owner/verify-upload',{id:ticket.id},{signal});
 if(receipt?.id!==ticket.id||receipt?.state!=='verified_draft')throw Error('لم تتأكد مطابقة الصوت بعد الرفع.');
 onPhase('verified_draft');
 return receipt;
}
