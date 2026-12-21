(() => {
 'use strict';
 const g=id=>document.getElementById(id);
 const main=g('compact-main'), before=g('before-publish'), manage=g('manage-published');
 const labels={recording:['التسجيلات','draft','library'],lesson:['الدروس','lesson','lesson-pane'],varied:['صوتيات متنوعة','draft','varied-owner']};
 const filters=g('stage-manage-filters');
 let filter='all', raf=0;
 function el(tag,value,cls){const n=document.createElement(tag);if(value)n.textContent=value;if(cls)n.className=cls;return n;}
 function glyph(icon){const n=el('span','','compact-glyph');const s=document.createElementNS('http://www.w3.org/2000/svg','svg');const u=document.createElementNS(s.namespaceURI,'use');s.setAttribute('aria-hidden','true');u.setAttribute('href','#'+icon+'Icon');s.append(u);n.append(s);return n;}
 function active(stage){return document.body.classList.contains('compact-owner') && !stage.hidden && main.dataset.panel===stage.id;}
 function status(id,count,types){const p=g(id), varied=types.includes('varied')?g('varied-status').textContent.trim():'';
   p.textContent=varied || (count?'':'لا توجد مواد في هذا العرض الآن.');p.hidden=!p.textContent;}
 function card(source,row,type,group,txt,stage,open){
   const title=row?.querySelector('strong')?.textContent?.trim();if(!title)return null;
   const [label,icon]=labels[type],node=el('article','','unified-draft'),content=el('span','','unified-draft-label');
   content.append(el('strong',title),el('small',group?label+' · '+group:label));
   const action=el('button',txt,'unified-review-action');action.type='button';action.disabled=Boolean(source?.disabled);action.setAttribute('aria-label',txt+' '+title);
   action.onclick=()=>{if(active(stage)&&row.isConnected&&(!source||source.isConnected&&!source.disabled))open();};
   node.append(glyph(icon),content,action);return node;
 }
 function fallback(type,row){
   const target=before.querySelector(`.stage-extra [data-panel-target="${labels[type][2]}"]`);if(!target)return;
   target.click();const group=row.closest('details');if(group)group.open=true;
   requestAnimationFrame(()=>{if(row.isConnected&&row.getClientRects().length){row.setAttribute('tabindex','-1');row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});}});
 }
 function updateBefore(){
   const q=g('stage-before-list');if(!active(before)){q.replaceChildren();return;}
   const next=document.createDocumentFragment();const combos=[
    ['recording',g('drafts').querySelectorAll('.draft-item')],
    ['lesson',[...g('lesson-drafts').querySelectorAll('.draft-item'),...g('lesson-linked-drafts').querySelectorAll('.draft-item')]],
    ['varied',[...g('varied-collection').querySelectorAll('[data-unified-review="varied"]')].map(b=>b.closest('.varied-item'))]
   ];
   for(const [type,list] of combos)for(const row of list){
    if(!row)continue;const source=row.querySelector('[data-stage-draft-edit]');
    const group=(type==='varied'?row.closest('details')?.querySelector('summary')?.textContent:undefined)?.trim()||'مسودة خاصة';
    const tile=card(source,row,type,group,source?'فتح المسودة':'عرض المسودة',before,()=>source?source.click():fallback(type,row));if(tile)next.append(tile);
   }
   status('stage-before-empty',next.childElementCount,Object.keys(labels));q.replaceChildren(next);
 }
 function updateManage(){
   const q=g('stage-manage-list');if(!active(manage)){q.replaceChildren();return;}
   const next=document.createDocumentFragment(),types=filter==='all'?Object.keys(labels):[filter];
   for(const type of types){
    const host=g({recording:'published-rows',lesson:'lesson-grouped-published',varied:'varied-collection'}[type]);
    for(const source of host.querySelectorAll(`[data-stage-manage="${type}"]`)){
     const row=source.closest('.draft-item,.varied-item');if(!row)continue;
     const summary=row.closest('details')?.querySelector('summary');const group=(summary?.querySelector('strong')?.textContent??summary?.textContent??'').trim();
     const tile=card(source,row,type,group||'منشور','إدارة',manage,()=>source.click());if(tile)next.append(tile);
    }
   }
   status('stage-manage-empty',next.childElementCount,types);q.replaceChildren(next);
 }
 for(const [key,label] of [['all','الكل'],...Object.entries(labels).map(([k,v])=>[k,v[0]])]){
   const b=el('button',label);b.type='button';b.setAttribute('aria-pressed',String(key==='all'));b.dataset.manageFilter=key;
   b.onclick=()=>{filter=key;for(const n of filters.children)n.setAttribute('aria-pressed',String(n===b));refresh();};filters.append(b);
 }
 function refresh(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;updateBefore();updateManage();});}
 const watch=new MutationObserver(refresh);
 for(const id of ['drafts','lesson-drafts','lesson-linked-drafts','varied-collection','varied-status','published-rows','lesson-grouped-published'])watch.observe(g(id),{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled']});
 document.addEventListener('sawtiyat:panel',refresh);
})();
