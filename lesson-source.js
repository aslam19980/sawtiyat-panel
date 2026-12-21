/* New lessons are file uploads. Older linked rows remain manageable without changing their stored data. */
'use strict';
window.SawtiyatLessonSources=(function(){
 const g=id=>document.getElementById(id),node=(type,text)=>{const e=document.createElement(type);if(text)e.textContent=text;return e;};
 const idok=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
 function action(text,handler){const b=node('button',text);b.className='secondary';b.type='button';b.onclick=handler;return b;}
 function start(api){
  const form=g('lesson-draft-form'),file=g('lesson-recording'),status=g('lesson-source-status'),dialog=g('lesson-source-review');
  if(!form||!file||!status||!dialog)return;
  const draft=g('lesson-linked-drafts'),commit=g('lesson-source-review-commit'),name=g('lesson-source-file-name');
  let review=null,loading=false,saving=false,epoch=0;
  function note(text){status.textContent=text;}
  function renderFileName(){name.textContent=file.files?.[0]?.name||'لم يُختر ملف';}
  g('lesson-source-pick').onclick=()=>file.click();file.addEventListener('change',renderFileName);
  form.addEventListener('reset',()=>{setTimeout(renderFileName,0);});
  function rowOf(row){
   const li=node('li');li.className='draft-item';li.append(node('strong',row.title),node('p',row.group_title||''));
   const actions=node('div');actions.className='draft-actions';
   if(row.published_at){const button=action('إلغاء النشر',()=>openReview(row,'unpublish'));button.dataset.stageManage='lesson';actions.append(button);}
   else actions.append(action('حذف المسودة',()=>openReview(row,'delete')));
   li.append(actions);return li;
  }
  async function refresh(){
   if(!api.ownerActive()||g('lesson-pane').hidden||loading)return;
   const current=++epoch;loading=true;
   try{
    const payload=await api.post('list',{});
    if(current!==epoch||!api.ownerActive()||!Array.isArray(payload?.items))return;
    const linked=[];draft.replaceChildren();
    for(const row of payload.items){if(row.category!=='lesson'||!idok(row.id)||!idok(row.rev))continue;const li=rowOf(row);if(row.published_at)linked.push({id:row.group_id,node:li});else draft.append(li);}
    window.SawtiyatPanelGroups.setLinked(linked);
   }catch{if(current===epoch&&api.ownerActive())note('تعذّر تحميل الدروس المرتبطة القديمة. رفع الملفات ما زال متاحًا.');}
   finally{loading=false;if(current!==epoch&&api.ownerActive())void refresh();}
  }
  function openReview(row,kind){
   if(!api.ownerActive()||saving||dialog.open)return;
   review={row,kind};g('lesson-source-review-title').textContent=kind==='unpublish'?'إلغاء نشر الدرس؟':'حذف المسودة؟';
   g('lesson-source-review-item').textContent=row.title+' · '+(row.group_title||'');
   commit.disabled=false;commit.textContent=kind==='unpublish'?'تأكيد إلغاء النشر':'حذف المسودة';dialog.showModal();
  }
  g('lesson-source-review-back').onclick=()=>{if(!saving)dialog.close();};
  dialog.addEventListener('close',()=>{review=null;});
  commit.onclick=async()=>{
   if(!api.ownerActive()||saving||!review)return;
   const {row,kind}=review;saving=true;commit.disabled=true;
   try{await api.post('change',{action:kind,id:row.id,rev:row.rev,sha256:row.sha256,groupTitle:row.group_title,confirmed:true});dialog.close();note(kind==='unpublish'?'أُلغي نشر الدرس.':'حُذفت المسودة.');await refresh();}
   catch(e){note(e?.code==='review_changed'?'تغيّر الدرس. حدّث القائمة وراجعه مرة أخرى.':'لم يُحفظ التغيير. جرّب مرة أخرى.');dialog.close();}
   finally{saving=false;review=null;}
  };
  const observer=new MutationObserver(()=>{
   if(!api.ownerActive()){++epoch;note('');draft.replaceChildren();window.SawtiyatPanelGroups.setLinked([]);if(dialog.open)dialog.close();}
   else if(!g('lesson-pane').hidden)void refresh();
  });
  for(const watched of ['lesson-pane','editor','logout']){const el=g(watched);if(el)observer.observe(el,{attributes:true,attributeFilter:['hidden']});}
  renderFileName();void refresh();
 }
 return Object.freeze({start});
})();
