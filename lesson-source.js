/* Staged owner integration. The established upload handler still owns file mode. */
'use strict';
window.SawtiyatLessonSources=(function(){
 const g=id=>document.getElementById(id), node=(type,text)=>{const e=document.createElement(type);if(text)e.textContent=text;return e;};
 const idok=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
 const messages={direct_https_required:'أدخل عنوان HTTPS مباشرًا لملف صوتي.',public_hostname_required:'هذا العنوان غير متاح للاتصال من التطبيق.',audio_or_pdf_required:'هذا العنوان ليس لملف صوتي مدعوم.',audio_required:'اختر ملفًا صوتيًا، لا ملف PDF.',range_validator_required:'المصدر لا يوفّر معرفًا ثابتًا لاستئناف التنزيل.',range_requests_required:'المصدر لا يدعم استئناف تنزيل الملف.',file_type_mismatch:'المصدر لم يرجع ملفًا صوتيًا.',file_size_or_range_mismatch:'لم نتمكن من التحقق من حجم الملف أو تنزيل جزء منه.',unknown_audio_duration:'لم نتمكن من تحديد مدة الصوت.',source_changed:'تغيّر الملف عند المصدر. احفظ المسودة من جديد قبل النشر.',owner_only:'أعد تسجيل الدخول للوحة.',review_changed:'تغيّر الدرس. حدّث القائمة وراجعه مرة أخرى.'};
 const problem=e=>messages[e?.code]||'لم يُحفظ التغيير. جرّب مرة أخرى.';
 function action(s,fn){let b=node('button',s);b.className='secondary';b.type='button';b.onclick=fn;return b;}
 function start(api){
  const upload=g('lesson-mode-upload'), mode=g('lesson-mode-url'), form=g('lesson-draft-form'), file=g('lesson-recording'), url=g('lesson-source-url'), status=g('lesson-source-status'), dialog=g('lesson-source-review');
  if(!upload||!mode||!form||!file||!url||!status||!dialog)return;
  let editing=null, review=null, loading=false, saving=false, epoch=0;
  function note(x){status.textContent=x;}
  function sync(){const linked=mode.checked;
   file.disabled=linked;file.required=!linked;g('lesson-source-upload').hidden=linked;
   url.disabled=!linked;url.required=linked;g('lesson-source-link').hidden=!linked;
   g('lesson-source-edit-cancel').hidden=!editing||!linked;
   if(linked){g('lesson-preview').pause();g('lesson-preview').hidden=true;}
  }
  function reset(){editing=null;url.value='';sync();}
  function edit(row){
   if(!api.ownerActive()||saving)return;
   editing=row;
   g('lesson-title').value=row.title;g('lesson-category').value=row.group_id;url.value=row.media_url;mode.checked=true;sync();
   note('تعديل مسودة الدرس');form.scrollIntoView({block:'center'});url.focus({preventScroll:true});
  }
  function rowOf(row){
   const li=node('li');li.className='draft-item';li.append(node('strong',row.title),node('p',row.group_title||''));
   const a=node('div');a.className='draft-actions';
   if(row.published_at)a.append(action('إلغاء النشر',()=>openReview(row,'unpublish')));
   else a.append(action('تعديل',()=>edit(row)),action('مراجعة ونشر',()=>openReview(row,'publish')),action('حذف المسودة',()=>openReview(row,'delete')));
   li.append(a);return li;
  }
  async function refresh(){
   if(!api.ownerActive()||g('lesson-pane').hidden||loading)return;
   const current=++epoch;loading=true;
   try{
    const payload=await api.post('list',{});
    if(current!==epoch||!api.ownerActive()||!Array.isArray(payload?.items))return;
    const draft=g('lesson-linked-drafts'), linked=[];draft.replaceChildren();
    for(const row of payload.items){if(row.category!=='lesson'||!idok(row.id)||!idok(row.rev))continue;const entry=rowOf(row);if(row.published_at)linked.push({id:row.group_id,node:entry});else draft.append(entry);}
    window.SawtiyatPanelGroups.setLinked(linked);
   }catch{if(current===epoch&&api.ownerActive())note('تعذّر تحميل المسودات الإضافية. إضافة الملفات ما زالت متاحة.');}
   finally{loading=false;}
  }
  function openReview(row,kind){
   if(!api.ownerActive()||saving||dialog.open)return;
   review={row,kind};g('lesson-source-review-title').textContent=kind==='publish'?'مراجعة الدرس':kind==='unpublish'?'إلغاء نشر الدرس؟':'حذف المسودة؟';
   g('lesson-source-review-item').textContent=row.title+' · '+(row.group_title||'');
   g('lesson-source-review-confirmation').hidden=kind!=='publish';g('lesson-source-review-check').checked=false;
   const btn=g('lesson-source-review-commit');btn.disabled=kind==='publish';btn.textContent=kind==='publish'?'تأكيد النشر':kind==='unpublish'?'تأكيد إلغاء النشر':'حذف المسودة';
   dialog.showModal();
  }
  g('lesson-source-review-check').addEventListener('change',e=>{g('lesson-source-review-commit').disabled=!e.target.checked;});
  g('lesson-source-review-back').onclick=()=>{if(!saving)dialog.close();};
  g('lesson-source-review-commit').onclick=async()=>{
   if(!api.ownerActive()||saving||!review||(review.kind==='publish'&&!g('lesson-source-review-check').checked))return;
   const {row,kind}=review; saving=true;g('lesson-source-review-commit').disabled=true;
   try{await api.post('change',{action:kind,id:row.id,rev:row.rev,sha256:row.sha256,groupTitle:row.group_title,confirmed:true});dialog.close();note(kind==='publish'?'نُشر الدرس.':kind==='unpublish'?'أُلغي نشر الدرس.':'حُذفت المسودة.');await refresh();}
   catch(e){note(problem(e));dialog.close();}finally{saving=false;review=null;}
  };
  form.addEventListener('submit',async e=>{
   if(!mode.checked)return;
   e.preventDefault();e.stopImmediatePropagation();
   if(saving||!api.ownerActive())return;
   const title=g('lesson-title').value.trim(), groupId=g('lesson-category').value, address=url.value.trim();
   if(!title||title.length>180||!idok(groupId)||!address.startsWith('https://')){note('تحقق من التبويب والعنوان وعنوان الصوت.');return;}
   saving=true;const btn=form.querySelector('button[type=submit]');btn.disabled=true;note('جارٍ فحص الصوت وحفظ المسودة…');
   try {await api.post('save',{category:'lesson',groupId,title,url:address,...(editing?{id:editing.id,rev:editing.rev}:{})});reset();g('lesson-title').value='';note('حُفظ الدرس كمسودة خاصة.');await refresh();}
   catch(e){note(problem(e));}finally{btn.disabled=false;saving=false;}
  },true);
  for(const option of [upload,mode])option.addEventListener('change',()=>{if(upload.checked)reset();sync();});
  g('lesson-source-edit-cancel').onclick=()=>{reset();g('lesson-title').value='';note('');};
  g('lesson-source-pick').onclick=()=>file.click();file.addEventListener('change',()=>{g('lesson-source-file-name').textContent=file.files?.[0]?.name||'لم يُختر ملف';});
  const observer=new MutationObserver(()=>{
   if(!api.ownerActive()){++epoch;reset();note('');g('lesson-linked-drafts').replaceChildren();window.SawtiyatPanelGroups.setLinked([]);if(dialog.open)dialog.close();}
   else if(!g('lesson-pane').hidden)void refresh();
  });
  for(const watched of ['lesson-pane','editor','logout']){const el=g(watched);if(el)observer.observe(el,{attributes:true,attributeFilter:['hidden']});}
  sync();void refresh();
 }
 return Object.freeze({start});
})();
