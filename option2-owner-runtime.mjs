// Browser bridge for the exact production panel. No credentials are exposed to the DOM or to R2.
import {mountProductionOwnerPanel} from './option2-panel-integration.mjs?v=startup-auto-retry-20261226';
const root='/functions/v1/sawtiyat-r2-option2/owner/';
const fixedOrigin='https://aslam19980.github.io',fixedPath='/sawtiyat-panel/';
const cats=new Set(['sermon','lecture','women-lecture','lesson','varied']);
const id=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const isText=(v,n)=>typeof v==='string'&&v===v.trim()&&v.length>=1&&v.length<=n&&!/[\u0000-\u001f\u007f]/.test(v);
const unavailable=()=>Error('Private draft could not be confirmed');
let lessonDraftAdapter=null;
export function installOption2LessonAdapter(adapter){
 if(globalThis.location?.origin!==fixedOrigin||globalThis.location.pathname!==fixedPath||typeof adapter!=='function'||lessonDraftAdapter)throw unavailable();
 lessonDraftAdapter=adapter;
}
export async function measureMp3(file){
 if(!(file instanceof File)||!(/\.mp3$/i.test(file.name))||file.size<44||file.size>50_000_000)throw unavailable();
 const audio=document.createElement('audio'),url=URL.createObjectURL(file);let timer;
 try {
  const ms=await new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(unavailable()),9000);audio.onloadedmetadata=()=>resolve(Math.round(audio.duration*1000));audio.onerror=()=>reject(unavailable());audio.preload='metadata';audio.src=url;});
  if(!Number.isSafeInteger(ms)||ms<1||ms>86_400_000)throw unavailable();return ms;
 } finally {clearTimeout(timer);audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url);}
}
function findNative(document,category,entry,state){
 const type=category==='lesson'||category==='varied'?category:'recording';
 if(type==='varied')return [...document.querySelectorAll('#varied-collection button[data-varied-clip]')].find(b=>b.dataset.variedClip===entry&&(state==='draft'?b.dataset.unifiedReview==='varied':b.dataset.stageManage==='varied'));
 if(state==='published')return [...document.querySelectorAll(`[data-stage-manage="${type}"][data-option2-draft-id]`)].find(b=>b.dataset.option2DraftId===entry);
 const scope=type==='lesson'?'#lesson-drafts [data-stage-draft-id], #lesson-linked-drafts [data-stage-draft-id]':'#drafts [data-stage-draft-id]';
 const row=[...document.querySelectorAll(scope)].find(r=>r.dataset.stageDraftId===entry);
 return row?.querySelector(`[data-unified-review="${type}"]`)??row?.querySelector('[data-unified-review]');
}
export async function saveOption2R2Audio({input,ownerRequest,ownerActive}){
 const {file,title,category,groupId,durationMs}=input;
 if(!ownerActive()||!cats.has(category)||!isText(title,180)||((category==='lesson'||category==='varied')?!id.test(groupId):groupId!==null)||!(file instanceof Blob)||file.size<44||file.size>50_000_000||!Number.isSafeInteger(durationMs)||durationMs<1||durationMs>86_400_000)throw unavailable();
 const m=await ownerRequest(root+'status');if(!ownerActive())throw unavailable();
 if(m?.provider==='legacy'&&m?.writesEnabled===false)return null;
 if(m?.provider!=='r2'||m.writesEnabled!==true||!Number.isSafeInteger(m.generation)||m.generation<2)throw unavailable();
 const ext=file.name?.split('.').at(-1)?.toLowerCase();if(!['mp3','m4a','ogg','wav'].includes(ext))throw unavailable();
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
 if(!ownerActive())throw unavailable();
 const wanted=crypto.randomUUID();
 const result=await ownerRequest(root+'r2-draft',{method:'POST',data:{id:wanted,category,groupId,title,sha,ext,bytes:file.size,durationMs,generation:m.generation}});
 if(!ownerActive()||result?.id!==wanted||result.state!=='draft')throw unavailable();
 return wanted;
}
export function connectProductionOwnerPanel({document,location,ownerRequest,ownerActive,regularSave,variedSave,dialogs,productionProvider='dual'}){
 if(location.origin!==fixedOrigin||location.pathname!==fixedPath)throw unavailable();
 let generation=0;
 document.addEventListener('sawtiyat:panel',e=>{if(e.detail===null)generation++;});
 const check=(g=generation)=>{if(g!==generation||!ownerActive())throw unavailable();};
 const req=(p,o)=>ownerRequest(root+p,o);
 const review=(entry,cat)=>req('review?'+new URLSearchParams({draft:entry,category:cat}));
 async function openExactItem(entry,category,state){
  const g=generation;check(g);if(!id.test(entry)||!cats.has(category)||!['draft','published'].includes(state))throw unavailable();
  let b=findNative(document,category,entry,state);
  if(!b){
   const origin=category==='varied'?'varied-owner':state==='draft'?'before-publish':'manage-published';
   const native=[...document.querySelectorAll('button[data-panel-target]')].find(x=>x.dataset.panelTarget===origin&&!x.disabled);
   native?.click();
   for(let i=0;i<16&&!b;i++){await new Promise(r=>setTimeout(r,160));check(g);b=findNative(document,category,entry,state);}
  }
  if(!b?.isConnected||b.disabled)throw unavailable();b.click();
 }
 const runtime={
  async snapshot({signal}={}){
   const g=generation;check(g);const [s,m]=await Promise.all([req('summary',{signal}),req('status',{signal})]);check(g);
   if(s?.mode!==m?.provider||!Number.isSafeInteger(m?.generation)||m.generation<1||s.generation!==m.generation)throw unavailable();
   return {...s,writesEnabled:m.provider===productionProvider&&m.writesEnabled===true,speakerEnabled:m.speakerEnabled===true,...productionProvider==='r2'?{noticeEnabled:m.noticeEnabled===true}:{} };
  },
  async savePrivateDraft({file,title,category,groupId,speaker}){
   const g=generation;check(g);
   if(!cats.has(category)||!isText(title,180)||(speaker!==null&&!isText(speaker,120))||((category==='lesson'||category==='varied')?!id.test(groupId):groupId!==null))throw unavailable();
   const mode=await runtime.snapshot();check(g);if(mode.mode!==productionProvider||mode.writesEnabled!==true||(speaker!==null&&mode.speakerEnabled!==true))throw unavailable();
   const durationMs=await measureMp3(file);check(g);
   const save=category==='lesson'?lessonDraftAdapter:category==='varied'?variedSave:regularSave;
   if(typeof save!=='function')throw unavailable();
   const current=await req('status');check(g);if(current.provider!==mode.mode||current.generation!==mode.generation||current.writesEnabled!==true||(speaker!==null&&current.speakerEnabled!==true))throw unavailable();
   const saved=await save({file,title,category,groupId,durationMs});check(g);if(!id.test(saved))throw unavailable();
   const [lookup,after]=await Promise.all([review(saved,category),req('status')]);check(g);const d=lookup?.review;
   if(after?.provider!==mode.mode||after.generation!==mode.generation||after.writesEnabled!==true||d?.draftId!==saved||d.category!==category||d.title!==title||d.groupId!==groupId||lookup.mode?.provider!==mode.mode||lookup.mode.generation!==mode.generation)throw unavailable();
   if(speaker!==null){const wrote=await req('speaker',{method:'POST',data:{category,draftId:saved,revision:d.revision,speaker}});check(g);if(wrote?.speaker!==speaker)throw unavailable();}
   dialogs.rememberDraftFile(saved,file);
   return {id:saved,category,title,groupId,speaker,state:'draft'};
  },
  async reviewSavedDraft(d,decision){if(typeof decision?.sendOnFirst==='boolean')dialogs.useDraftNotice(d.id,decision.sendOnFirst);return openExactItem(d.id,d.category,'draft');},
  openExactItem,
 };
 const controller=mountProductionOwnerPanel({document,location,runtime,productionProvider});
 if(controller&&ownerActive())void controller.previewRefresh();
 return controller;
}
