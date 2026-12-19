const $=id=>document.getElementById(id);
const section=$('clips-pane'), form=$('clip-draft-form'), review=$('clip-review');
const service='https://twsjbaxsssqdwbvujjrc.supabase.co/functions/v1/sawtiyat-extra/owner';
let edit=null, pending=null, generation=0, busy=false;
function status(text){$('clip-panel-status').textContent=text;}
function say(text){$('clip-review-status').textContent=text;}
function token(){try{const row=JSON.parse(localStorage.getItem('sawtiyat-panel-v1')||'null');return typeof row?.access_token==='string'?row.access_token:null;}catch{return null;}}
async function call(data){
 const access=token();if(!access)throw Error('owner_required');
 const r=await fetch(service,{redirect:'error',cache:'no-store',method:data?'POST':'GET',headers:{authorization:'Bearer '+access,...(data?{'content-type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(11000)});
 const payload=await r.json().catch(()=>({}));if(!r.ok)throw Error(payload.error||'temporarily_unavailable');return payload;
}
const words={invalid_draft:'اكتب عنوانًا ورابط فيديو صحيحًا من يوتيوب.',duplicate:'هذا المقطع موجود بالفعل.',draft_changed:'تغيّر المقتطف. حدّث القائمة وراجعه من جديد.',owner_required:'سجّل الدخول بحساب المالك.',video_link_ownership_unverified:'لم يمكن تأكيد أن الرابط من قناة الشيخ. تبقى المسودة خاصة.',video_is_not_public_on_sheikh_channel:'لا يمكن نشر هذا الرابط: يجب أن يكون الفيديو العام من قناة الشيخ.',video_verification_unavailable:'تعذّر التحقق من المقطع الآن.',temporarily_unavailable:'تعذّر الاتصال بخدمة المقتطفات. حاول مرة أخرى.'};
const hint=e=>words[e.message]||words.temporarily_unavailable;
function btn(txt,fn){const b=document.createElement('button');b.type='button';b.textContent=txt;b.onclick=fn;return b;}
function clean(){edit=null;form.reset();$('clip-save').textContent='حفظ مسودة';$('clip-cancel-edit').hidden=true;}
$('clip-cancel-edit').onclick=clean;
function startEdit(row){edit=row;$('clip-title').value=row.title;$('clip-url').value=`https://www.youtube.com/watch?v=${row.video_id}`;$('clip-save').textContent='حفظ التعديل';$('clip-cancel-edit').hidden=false;$('clip-title').focus();}
function close(){if(busy)return;pending=null;say('');review.close();}
$('clip-review-close').onclick=close;
review.addEventListener('cancel',e=>{e.preventDefault();close();});
function view(row,action){
 pending={row,action};say('');$('clip-review-head').textContent=action==='delete'?'حذف المسودة؟':action==='unpublish'?'إلغاء نشر المقتطف؟':'مراجعة المقتطف';
 $('clip-review-text').textContent=action==='delete'?`تحذف مسودة «${row.title}» فقط.`:action==='unpublish'?`سيختفي «${row.title}» من تطبيق المستمعين.`:`«${row.title}» · يشاهده المستمع عبر الإنترنت فقط.`;
 const link=$('clip-review-link');link.hidden=action!=='publish';link.href=`https://www.youtube.com/watch?v=${row.video_id}`;
 $('clip-confirm-wrap').hidden=action!=='publish';$('clip-confirm-public').checked=false;
 const commit=$('clip-review-commit');commit.hidden=false;commit.disabled=action==='publish';commit.textContent=action==='delete'?'تأكيد الحذف':action==='unpublish'?'تأكيد إلغاء النشر':'تأكيد النشر للمستمعين';review.showModal();
}
$('clip-confirm-public').onchange=e=>{$('clip-review-commit').disabled=!e.target.checked||busy;};
$('clip-review-commit').onclick=async()=>{
 if(!pending||busy)return;
 const {row,action}=pending;
 if(action==='publish'&&!$('clip-confirm-public').checked)return;
 busy=true;$('clip-review-commit').disabled=true;
 try{await call({action,id:row.id,rev:row.rev,title:row.title,videoId:row.video_id,confirmPublic:$('clip-confirm-public').checked});busy=false;close();await refresh();status(action==='publish'?'نُشر المقتطف المحدد.':action==='delete'?'حُذفت المسودة.':'أُلغي نشر المقتطف.');}
 catch(e){busy=false;say(hint(e));$('clip-review-commit').disabled=false;}
};
async function verify(row){
 try{const info=await call({action:'verify',id:row.id,rev:row.rev});status(info.embed?'المقطع صالح للمشاهدة داخل التطبيق.':'رابط المقطع من القناة. المشاهدة تتم حاليًا في يوتيوب.');}
 catch(e){status(hint(e));}
}
async function refresh(){
 const step=++generation;
 try{
  const data=await call();if(step!==generation||$('editor').hidden)return;
  const rows=$('clip-panel-rows');rows.replaceChildren();
  for(const row of data.rows||[]){
   const item=document.createElement('li');item.className='draft-item';const title=document.createElement('strong');title.textContent=row.title;
   const detail=document.createElement('p');detail.textContent=row.published_at?'منشور في التطبيق':'مسودة خاصة';item.append(title,detail);
   const actions=document.createElement('div');actions.className='draft-actions';
   if(row.published_at)actions.append(btn('تحقق من المشاهدة',()=>verify(row)),btn('إلغاء النشر',()=>view(row,'unpublish')));
   else actions.append(btn('تعديل',()=>startEdit(row)),btn('معاينة ونشر',()=>view(row,'publish')),btn('حذف المسودة',()=>view(row,'delete')));
   item.append(actions);rows.append(item);
  }
  status(data.verificationConfigured?(rows.children.length?'':'لا توجد مقتطفات بعد.'):'المشاهدة تفتح في يوتيوب حاليًا. تبقى المسودات خاصة حتى تؤكد نشرها.');
 }catch(e){if(step===generation)status(hint(e));}
}
form.onsubmit=async e=>{
 e.preventDefault();const save=$('clip-save');if(save.disabled)return;save.disabled=true;
 try{const action=edit?{action:'edit',id:edit.id,rev:edit.rev}:{action:'new'};await call({...action,title:$('clip-title').value.trim(),url:$('clip-url').value.trim()});clean();await refresh();status('حُفظت المسودة الخاصة. لم يُنشر شيء.');}
 catch(err){status(hint(err));}finally{save.disabled=false;}
};
function session(){
 const visible=!$('editor').hidden&&Boolean(token());
 if(section.hidden===!visible)return;
 section.hidden=!visible;
 if(visible)void refresh();else{++generation;clean();close();$('clip-panel-rows').replaceChildren();status('');}
}
new MutationObserver(session).observe($('editor'),{attributes:true,attributeFilter:['hidden']});session();
