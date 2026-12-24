// Exact native dialog integration. The callbacks hold owner authentication; tokens are never returned here.
import {makeOption2NativeRouter} from './option2-native-router.mjs';
import {uploadReviewedDraft} from './option2-direct-panel-upload.mjs';
const PANEL='https://aslam19980.github.io', PATH='/sawtiyat-panel/';
const caps={recording:'publish-review-status',lesson:'lesson-review-status',varied:'varied-review-status'};
const dialogues={recording:'publish-review',lesson:'lesson-review',varied:'varied-confirm'};
const commitIds={recording:'publish-review-confirm',lesson:'lesson-review-commit',varied:'varied-confirm-submit'};
const REL=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const R2='https://30245a5d1ff4581aeeab13ca4e259071.r2.cloudflarestorage.com';
const cats=new Set(['lesson','varied','sermon','lecture','women-lecture']);
const fail=()=>Error('Native publication requires an exact fresh review');
export function createOption2Dialogs({document,location,ownerRequest,ownerActive}){
 if(location?.origin!==PANEL||location.pathname!==PATH)throw fail();
 const router=makeOption2NativeRouter({ownerRequest,ownerActive});
 const rows=new Map(),reminders=new Map();let remembered=null;
 const text=(kind,value)=>{const n=document.getElementById(caps[kind]);if(n)n.textContent=value;};
 function clear(kind){const x=rows.get(kind);x?.abort?.abort();if(x?.localUrl)URL.revokeObjectURL(x.localUrl);x?.control?.remove();if(x?.d){delete x.d.dataset.option2Review;delete x.d.dataset.option2R2Ready;}rows.delete(kind);}
 function syncIdentity(){for(const k of rows.keys())clear(k);reminders.clear();remembered=null;router.reset();}
 function useDraftNotice(id,send){if(ownerActive()&&typeof send==='boolean'&&typeof id==='string')reminders.set(id,send);}
 function rememberDraftFile(id,file){
  if(ownerActive()&&REL.test(id??'')&&file instanceof Blob&&file.size>=44&&file.size<=50_000_000)remembered={id,file};
 }
 function prime(kind,native){
  if(!ownerActive()||!Object.hasOwn(caps,kind))return;
  const d=document.getElementById(dialogues[kind]);if(!d?.open)return;
  const previous=rows.get(kind);if(previous?.native.id===native.id&&previous?.native.digest===native.digest)return;
  clear(kind);
  const x={native,d,control:null,box:null};rows.set(kind,x);
  x.ready=router.inspect(native).then(view=>{
   if(rows.get(kind)!==x||!d.open||!ownerActive())throw fail();
   if(view.route!=='legacy'&&view.route!=='legacy-existing'){
    d.dataset.option2Review=kind;
    const wrap=document.createElement('div'),choice=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.checked=view.route==='r2'?view.noticeEnabled===true&&reminders.get(native.id)===true:reminders.get(native.id)??true;box.disabled=view.route==='r2'&&view.noticeEnabled!==true;
    wrap.className='option2-review-tools';choice.className='option2-notice-choice';choice.append(box,document.createTextNode(box.disabled?'الإشعارات غير مفعّلة لهذا المسار.':'إرسال إشعار لمن فعّل الإشعارات عند أول نشر فقط'));wrap.append(choice);
    const stage=document.createElement('button');stage.type='button';stage.textContent='تحقّق من رفع الصوت قبل النشر';
    const picker=document.createElement('input');picker.type='file';picker.accept='.mp3,.m4a,.wav,.ogg';
    const guard=()=>{if(rows.get(kind)!==x||!d.open||!ownerActive())throw fail();};
    const openFile=remembered?.id===native.id?remembered.file:null;
    if(view.route==='r2'){
     const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.setAttribute('aria-label','معاينة الملف المختار');audio.hidden=true;
     const localPreview=file=>{
      if(x.localUrl)URL.revokeObjectURL(x.localUrl);audio.pause();audio.removeAttribute('src');audio.hidden=!file;x.localUrl=file?URL.createObjectURL(file):null;if(x.localUrl)audio.src=x.localUrl;
     };
     wrap.append(audio);localPreview(openFile);picker.addEventListener('change',()=>localPreview(picker.files?.[0]));
    }
    if(openFile)picker.hidden=true;
    const markR2Ready=ready=>{
     if(view.route!=='r2')return;
     d.dataset.option2R2Ready=String(ready);const button=document.getElementById(commitIds[kind]);if(button)button.disabled=!ready||kind==='lesson'&&!document.getElementById('lesson-confirm')?.checked;
    };
    markR2Ready(router.hasAttestation(view));
    if(router.hasAttestation(view)){picker.hidden=true;stage.hidden=true;}
    stage.addEventListener('click',async()=>{
     const file=openFile??picker.files?.[0];if(!file){text(kind,'اختر ملف الصوت نفسه للتحقق.');return;}
     stage.disabled=true;picker.disabled=true;const abort=new AbortController();x.abort=abort;
     try{
      guard();const fresh=await router.inspect(native);guard();
      if(fresh.review?.revision!==view.review.revision||fresh.generation!==view.generation||fresh.route!==view.route)throw fail();
      const receipt=await uploadReviewedDraft({file,draft:fresh.review,r2Origin:R2,bucket:'sawtiyat-abdulghani-media',signal:abort.signal,
       ownerRequest:(path,data,{signal})=>{guard();return ownerRequest('/functions/v1/sawtiyat-r2-option2'+path,{method:'POST',data,signal});},
       onPhase:phase=>{if(phase==='uploading')text(kind,'جارٍ رفع نسخة خاصة، ولم تُنشر.');if(phase==='verifying')text(kind,'جارٍ التحقق من النسخة.');}});
      guard();const current=await router.inspect(native);guard();
      if(current.review?.revision!==view.review.revision||current.generation!==view.generation||current.route!==view.route)throw fail();
      router.attachAttestation(view,receipt);markR2Ready(true);picker.hidden=true;stage.hidden=true;text(kind,view.route==='dual'?'تم التحقق من النسختين. النشر ينتظر تأكيدك.':'تم التحقق من النسخة الخاصة. النشر ينتظر تأكيدك.');
     }catch{if(rows.get(kind)===x&&d.open)text(kind,'تعذّر تأكيد النسخة الخاصة. تحقق من اختيار الملف نفسه أو أعد فتح المراجعة.');}
     finally{stage.disabled=false;picker.disabled=false;}
    });
    wrap.append(picker,stage);

    const status=document.getElementById(caps[kind]);if(!status?.isConnected)throw fail();
    status.before(wrap);x.control=wrap;x.box=box;
   }
   return view;
  });
  x.ready.catch(()=>{if(rows.get(kind)===x&&d.open)text(kind,'تعذّر تأكيد مسار النشر. أعد فتح المراجعة قبل النشر.');});
 }
 async function useR2Review(kind){const x=rows.get(kind);if(!x)return false;const v=await x.ready;return rows.get(kind)===x&&x.d.open&&v.route==='r2';}
 async function commit(kind,id,legacy){
  const x=rows.get(kind);if(!x||x.native.id!==id||!x.d.open||!ownerActive())throw fail();
  const view=await x.ready;if(rows.get(kind)!==x||!x.d.open||!ownerActive())throw fail();
  if(view.route!=='legacy'&&view.route!=='legacy-existing'&&!x.control?.isConnected)throw fail();
  const result=await router.commit(view,x.box?.checked??true,legacy);
  reminders.delete(id);if(remembered?.id===id)remembered=null;
  if(result.route==='dual'||result.route==='r2')document.dispatchEvent(new CustomEvent('sawtiyat:option2-committed'));
  return result.result;
 }
 async function previewPublished({releaseId,category,title}){
  if(!ownerActive()||!REL.test(releaseId)||!cats.has(category)||typeof title!=='string'||title.length<1||title.length>180)throw fail();
  const q=new URLSearchParams({release:releaseId,category,title});
  const d=await ownerRequest('/functions/v1/sawtiyat-r2-option2/owner/preview?'+q);
  if(!ownerActive()||d?.releaseId!==releaseId||d.category!==category||d.title!==title||d.provider!=='r2'||d.ttl!==90||!/^[0-9a-f]{64}$/.test(d.sha256)||!/^(mp3|m4a|ogg|wav)$/.test(d.ext)||!Number.isSafeInteger(d.bytes)||d.bytes<44||d.bytes>50000000)throw fail();
  const u=new URL(d.url);
  if(u.origin!==R2||u.username||u.password||u.hash||u.pathname!==`/sawtiyat-abdulghani-media/${releaseId}-${d.sha256}.${d.ext}`||u.searchParams.get('X-Amz-Expires')!=='90'||u.searchParams.get('X-Amz-SignedHeaders')!=='host'||!/^[0-9a-f]{64}$/.test(u.searchParams.get('X-Amz-Signature')||''))throw fail();
  return u.href;
 }
 for(const k of Object.keys(caps))document.getElementById(dialogues[k])?.addEventListener('close',()=>clear(k));
 document.addEventListener('sawtiyat:panel',e=>{if(e.detail===null)syncIdentity();});
 return Object.freeze({prime,useR2Review,commit,useDraftNotice,rememberDraftFile,previewPublished,reset:syncIdentity,ownerRequest});
}
