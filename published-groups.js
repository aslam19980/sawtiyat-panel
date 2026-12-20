(() => {
 'use strict';
 const g=id=>document.getElementById(id);
 const WUDU='a2498e19-16b9-45c0-9110-f27ff91af2b8';
 const validId=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
 const kinds=[['women-lecture','محاضرات النساء'],['sermon','الخطب'],['lecture','المحاضرات']];
 const fmt=new Intl.NumberFormat('ar-SA-u-nu-arab',{useGrouping:false});
 const ui=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
 const key=(kind,id)=>`${kind}:${id}`;
 const open=new Map();
 let books=[],uploads=[],linked=[],hasLessons=false;
 const count=(n,lesson)=>n===0?(lesson?'لا توجد دروس منشورة':'لا توجد تسجيلات منشورة'):
  n===1?(lesson?'درس واحد منشور':'تسجيل واحد منشور'):
  n===2?(lesson?'درسان منشوران':'تسجيلان منشوران'):
  `${fmt.format(n)} ${n<=10?(lesson?'دروس منشورة':'تسجيلات منشورة'):(lesson?'درسًا منشورًا':'تسجيلًا منشورًا')}`;
 function section(host,kind,id,title,rows){
  const details=ui('details','publication-group');details.dataset.key=key(kind,id);details.open=open.get(details.dataset.key)??false;
  const head=ui('summary','publication-group-head');
  const icon=ui('span',`publication-icon ${kind==='lesson'?'book':'audio'}`);icon.setAttribute('aria-hidden','true');
  const copy=ui('span','publication-group-text');copy.append(ui('strong','',title),ui('small','',count(rows.length,kind==='lesson')));
  const arrow=ui('span','publication-chevron');arrow.setAttribute('aria-hidden','true');head.append(icon,copy,arrow);details.append(head);
  const content=ui('div','publication-group-content');
  if(kind==='lesson'&&id===WUDU){const order=g('lesson-order-open');if(order){order.classList.add('publication-order');content.append(order);}}
  if(rows.length){const ul=ui('ul','publication-group-rows');for(const row of rows)ul.append(row.node);content.append(ul);}
  else content.append(ui('p','publication-group-empty',kind==='lesson'?'لا توجد دروس منشورة في هذا التبويب.':'لا توجد تسجيلات منشورة في هذا النوع.'));
  details.append(content);details.addEventListener('toggle',()=>{if(details.isConnected)open.set(details.dataset.key,details.open);});host.append(details);
 }
 function snapshot(host){for(const el of host.querySelectorAll('details[data-key]'))open.set(el.dataset.key,el.open);return host.contains(document.activeElement)?document.activeElement:null;}
 function restore(host,focus){if(focus?.isConnected)focus.focus({preventScroll:true});else if(focus?.closest('details')?.dataset.key){const prev=focus.closest('details').dataset.key;for(const el of host.querySelectorAll('details'))if(el.dataset.key===prev)el.querySelector('summary')?.focus({preventScroll:true});}}
 function lessonRender(){
  const host=g('lesson-grouped-published');if(!host)return;
  const previous=snapshot(host),order=g('lesson-order-open');if(order)g('lesson-order-parking').append(order);
  host.replaceChildren();if(!hasLessons){host.hidden=true;return;}host.hidden=false;
  const active=new Map(),unknown=[];for(const group of books)if(validId(group.id)&&typeof group.title==='string'&&group.title.trim())active.set(group.id,{title:group.title,rows:[]});
  for(const row of [...uploads,...linked]){const group=active.get(row.id);if(group)group.rows.push(row);else unknown.push(row);}
  for(const [id,group] of active){if(!group.rows.length)continue;
   group.rows.sort((a,b)=>(a.rank||Infinity)-(b.rank||Infinity)||(a.number||Infinity)-(b.number||Infinity));
   section(host,'lesson',id,group.title,group.rows);
  }
  if(unknown.length)section(host,'lesson','unverified','دروس لم يتأكد تبويبها',unknown);
  if(!host.childElementCount)host.append(ui('p','publication-group-empty','لا توجد دروس منشورة.'));
  restore(host,previous);
 }
 function setUploaded(groups,rows){books=groups;uploads=rows;hasLessons=true;lessonRender();}
 function setLinked(rows){linked=rows;lessonRender();}
 function clearLessons(){books=[];uploads=[];linked=[];hasLessons=false;open.clear();lessonRender();}
 function setRecordings(rows){
  const host=g('published-rows');if(!host)return;
  const previous=snapshot(host);host.replaceChildren();const grouped=new Map(kinds.map(([id])=>[id,[]]));const unknown=[];
  for(const row of rows)(grouped.get(row.id)||unknown).push(row);
  for(const [id,title] of kinds)section(host,'recording',id,title,grouped.get(id));
  if(unknown.length)section(host,'recording','unverified','تسجيلات لم يتأكد نوعها',unknown);
  restore(host,previous);
 }
 window.SawtiyatPanelGroups=Object.freeze({setUploaded,setLinked,clearLessons,setRecordings});
})();
