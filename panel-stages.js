(() => {
 'use strict';
 const g=id=>document.getElementById(id);
 const main=g('compact-main'), before=g('before-publish'), manage=g('manage-published');
 const labels={recording:['التسجيلات','draft','library','تسجيل'],lesson:['الدروس','lesson','lesson-pane','درس'],varied:['صوتيات متنوعة','draft','varied-owner','مقطع صوتي']};
 const draftHosts={recording:g('drafts'),lesson:g('lesson-drafts'),varied:g('varied-collection')};
 const publishedHosts={recording:g('published-rows'),lesson:g('lesson-grouped-published'),varied:g('varied-collection')};
 const origins={recording:'editor',lesson:'lesson-pane',varied:'varied-owner'};
 const headings={recording:'أقسام التسجيلات',lesson:'تبويبات الدروس',varied:'أقسام الصوتيات المتنوعة'};
 const filters=g('stage-manage-filters'), query=g('stage-title-query'), normal=g('stage-before-normal'), savedView=g('stage-saved');
 const fmt=new Intl.NumberFormat('ar-SA-u-nu-arab',{useGrouping:false});
 let filter='recording', selected=null, saved=null, raf=0, lastStage=null;
 function el(tag,value,cls){const n=document.createElement(tag);if(value)n.textContent=value;if(cls)n.className=cls;return n;}
 function glyph(icon){const n=el('span','','compact-glyph');const s=document.createElementNS('http://www.w3.org/2000/svg','svg');const u=document.createElementNS(s.namespaceURI,'use');s.setAttribute('aria-hidden','true');u.setAttribute('href','#'+icon+'Icon');s.append(u);n.append(s);return n;}
 function button(value,cls,run){const b=el('button',value,cls);b.type='button';b.onclick=run;return b;}
 function active(stage){return document.body.classList.contains('compact-owner') && !stage.hidden && main.dataset.panel===stage.id;}
 function status(id,text){const p=g(id);p.textContent=text;p.hidden=!text;}
 function clickNative(source){if(source?.isConnected&&!source.disabled)source.click();}
 function card(source,row,type,group,txt,stage,open){
   const title=row?.querySelector('strong')?.textContent?.trim();if(!title)return null;
   const [label,icon]=labels[type],node=el('article','','unified-draft'),content=el('span','','unified-draft-label');
   content.append(el('strong',title));if(group!==null)content.append(el('small',group?label+' · '+group:label));
   const action=button(txt,'unified-review-action',()=>{if(active(stage)&&row.isConnected&&(!source||source.isConnected&&!source.disabled))open();});
   action.disabled=Boolean(source?.disabled);action.setAttribute('aria-label',txt+' '+title);
   node.append(glyph(icon),content,action);return node;
 }
 function fallback(type,row){
   const target=before.querySelector(`.stage-extra [data-panel-target="${labels[type][2]}"]`);if(!target)return;
   target.click();const group=row.closest('details');if(group)group.open=true;
   requestAnimationFrame(()=>{if(row.isConnected&&row.getClientRects().length){row.setAttribute('tabindex','-1');row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});}});
 }
 function findSaved(){
   if(!saved)return null;
   const host=draftHosts[saved.type];
   if(saved.type==='varied'){
    const source=[...host.querySelectorAll('[data-unified-review="varied"]')].find(e=>e.dataset.variedClip===saved.id);
    return source?.closest('.varied-item')||null;
   }
   return [...host.querySelectorAll('[data-stage-draft-id]'),...(saved.type==='lesson'?[...g('lesson-linked-drafts').querySelectorAll('[data-stage-draft-id]')]:[])].find(e=>e.dataset.stageDraftId===saved.id)||null;
 }
 function clearSaved(){saved=null;savedView.hidden=true;normal.hidden=false;}
 function updateBefore(){
   const q=g('stage-before-list');if(!active(before)){q.replaceChildren();return;}
   if(saved){
    const row=findSaved(), source=row?.querySelector('[data-unified-review]');
    const rowTitle=row?.querySelector('strong')?.textContent?.trim();
    g('stage-saved-title').textContent=rowTitle||saved.title;g('stage-saved-kind').textContent=labels[saved.type][3];
    g('stage-saved-review').disabled=!source||source.disabled;
    g('stage-saved-open').disabled=!row;
    status('stage-saved-status', !row?'قد تحتاج القائمة لحظات حتى تظهر فيها المسودة. يمكنك الرجوع إلى كل المسودات.':!source?'المراجعة للنشر غير متاحة لهذه المسودة الآن.':'');
    savedView.hidden=false;normal.hidden=true;return;
   }
   const next=document.createDocumentFragment();const combos=[
    ['recording',g('drafts').querySelectorAll('.draft-item')],
    ['lesson',[...g('lesson-drafts').querySelectorAll('.draft-item'),...g('lesson-linked-drafts').querySelectorAll('.draft-item')]],
    ['varied',[...g('varied-collection').querySelectorAll('[data-unified-review="varied"]')].map(b=>b.closest('.varied-item'))]
   ];
   for(const [type,list] of combos)for(const row of list){
    if(!row)continue;const source=row.querySelector('[data-stage-draft-edit]');
    const group=(type==='varied'?row.closest('details')?.querySelector('summary')?.textContent:undefined)?.trim()||'مسودة خاصة';
    const tile=card(source,row,type,group,source?'فتح المسودة':'عرض المسودة',before,()=>source?clickNative(source):fallback(type,row));
    const review=row.querySelector('[data-unified-review]');
    if(tile&&review){const visit=button('مراجعة للنشر','secondary stage-card-review',()=>{if(active(before))clickNative(review);});visit.disabled=review.disabled;visit.setAttribute('aria-label','مراجعة للنشر '+(row.querySelector('strong')?.textContent??''));tile.append(visit);}
    if(tile)next.append(tile);
   }
   const note=g('varied-status').textContent.trim();status('stage-before-empty',note||(next.childElementCount?'':'لا توجد مواد في هذا العرض الآن.'));q.replaceChildren(next);
 }
 document.addEventListener('sawtiyat:draft-saved',e=>{
   const data=e.detail;if(!data||!Object.hasOwn(draftHosts,data.type)||!document.body.classList.contains('compact-owner')||main.dataset.panel!==origins[data.type]||typeof data.title!=='string'||!/^[0-9a-f-]{36}$/i.test(data.id))return;
   saved=data;g('stage-saved-heading').textContent='تم حفظ المسودة';g('overview').querySelector('[data-panel-target="before-publish"]').click();updateBefore();g('stage-saved-heading').focus({preventScroll:true});
 });
 document.addEventListener('sawtiyat:draft-edited',e=>{
   const data=e.detail;if(!data||!active(before)||!Object.hasOwn(draftHosts,data.type)||typeof data.title!=='string'||!/^[0-9a-f-]{36}$/i.test(data.id))return;
   saved=data;g('stage-saved-heading').textContent='تم حفظ التعديل';updateBefore();g('stage-saved-heading').focus({preventScroll:true});
 });
 g('stage-saved-list').onclick=()=>{clearSaved();updateBefore();before.querySelector('h2').focus({preventScroll:true});};
 g('stage-saved-review').onclick=()=>{if(active(before))clickNative(findSaved()?.querySelector('[data-unified-review]'));};
 g('stage-saved-open').onclick=()=>{
   if(!active(before)||!saved)return;
   const row=findSaved();if(!row)return;
   const source=row.querySelector('[data-stage-draft-edit]');if(source)clickNative(source);else fallback(saved.type,row);
 };
 function sections(type){
   return [...publishedHosts[type].querySelectorAll(type==='varied'?'details[data-varied-group]':'details[data-key]')].flatMap(details=>{
    const summary=details.querySelector('summary');const title=(summary?.querySelector('strong')?.textContent??summary?.textContent)?.trim();
    const id=type==='varied'?details.dataset.variedGroup:details.dataset.key;
    if(!title||!id)return [];
    const members=[...details.querySelectorAll(`[data-stage-manage="${type}"]`)].map(source=>({source,row:source.closest('.draft-item,.varied-item')})).filter(x=>x.row);
    return [{id,title,members,order:details.querySelector('#lesson-order-open')}];
   });
 }
 const normalize=s=>s.normalize('NFKC').toLocaleLowerCase('ar').replace(/[\u064b-\u065f\u0670\u0640]/gu,'').replace(/[أإآٱ]/gu,'ا').trim();
 function closeSection(reset=false){selected=null;query.value='';if(reset)filter='recording';}
 function updateManage(){
   const q=g('stage-manage-list'), list=g('stage-section-list'), detail=g('stage-section-detail'), sectionsView=g('stage-sections'), order=g('stage-manage-order');
   if(!active(manage)){q.replaceChildren();list.replaceChildren();return;}
   for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.manageFilter===filter));
   const groups=sections(filter);const varied=filter==='varied'?g('varied-status').textContent.trim():'';
   detail.hidden=!selected;sectionsView.hidden=Boolean(selected);
   if(!selected){
    g('stage-section-title').textContent=headings[filter];
    const next=document.createDocumentFragment();
    for(const group of groups){
     const b=button('','compact-row stage-section-row',()=>{selected={id:group.id,title:group.title};query.value='';updateManage();window.scrollTo(0,0);g('stage-current-section').focus({preventScroll:true});});
     b.dataset.stageSection=group.id;
     const copy=el('span','','compact-text');copy.append(el('strong',group.title),el('small','مواد منشورة: '+fmt.format(group.members.length)));
     const chev=el('span','‹','compact-chevron');chev.setAttribute('aria-hidden','true');b.append(glyph(filter==='lesson'?'lesson':'pub'),copy,chev);next.append(b);
    }
    status('stage-manage-empty',varied||(next.childElementCount?'':'لا توجد أقسام منشورة في هذا العرض الآن.'));
    list.replaceChildren(next);q.replaceChildren();return;
   }
   const group=groups.find(x=>x.id===selected.id);if(group)selected.title=group.title;
   g('stage-current-section').textContent=selected.title;
   query.placeholder='ابحث في «'+selected.title+'»';
   query.setAttribute('aria-label','ابحث بعنوان المادة داخل «'+selected.title+'»');
   const search=normalize(query.value), next=document.createDocumentFragment();
   for(const {source,row} of group?.members??[]){
    if(search&&!normalize(row.querySelector('strong')?.textContent??'').includes(search))continue;
    const tile=card(source,row,filter,null,source.textContent.trim()||'إلغاء النشر',manage,()=>clickNative(source));
    if(tile){tile.classList.add('stage-clip');next.append(tile);}
   }
   const total=next.childElementCount;status('stage-section-count',total?'مواد '+(search?'مطابقة':'منشورة')+': '+fmt.format(total):'');
   status('stage-manage-empty',varied||(total?'':search?'لم نجد عنوانًا مطابقًا في هذا القسم.':'لا توجد مواد منشورة في هذا القسم الآن.'));
   order.hidden=!group?.order;order.onclick=()=>{if(active(manage)&&selected?.id===group?.id)clickNative(group.order);};
   q.replaceChildren(next);
 }
 for(const [key,[label]] of Object.entries(labels)){
   const b=button(label,'',()=>{filter=key;closeSection();updateManage();});b.dataset.manageFilter=key;b.setAttribute('aria-pressed',String(key===filter));filters.append(b);
 }
 g('stage-section-back').onclick=()=>{const prev=selected?.id;closeSection();updateManage();[...g('stage-section-list').children].find(b=>b.dataset.stageSection===prev)?.focus({preventScroll:true});window.scrollTo(0,0);};
 query.addEventListener('input',updateManage);
 document.addEventListener('sawtiyat:publication-status',e=>{if(document.body.classList.contains('compact-owner')&&typeof e.detail==='string')status('stage-publication-feedback',e.detail);});
 function refresh(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;updateBefore();updateManage();});}
 const watch=new MutationObserver(refresh);
 for(const id of ['drafts','lesson-drafts','lesson-linked-drafts','varied-collection','varied-status','published-rows','lesson-grouped-published'])watch.observe(g(id),{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled']});
 document.addEventListener('sawtiyat:panel',e=>{
   if(e.detail===null)status('stage-publication-feedback','');
   if(e.detail===null||lastStage==='before-publish'&&e.detail!=='before-publish')clearSaved();
   if(e.detail===null||lastStage==='manage-published'&&e.detail!=='manage-published')closeSection(true);
   lastStage=e.detail;refresh();
 });
})();
