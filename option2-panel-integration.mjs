// Additive owner-panel visual integration, for gated local preview only.
// The existing navigation and tab source remain canonical. No live API is registered here.
const panelOrigin='https://aslam19980.github.io',panelPath='/sawtiyat-panel/';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const catNames={sermon:'الخطب',lecture:'المحاضرات','women-lecture':'محاضرات النساء',lesson:'الدروس',varied:'صوتيات متنوعة'};
const visibleText=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n&&s===s.trim()&&!/[\u0000-\u001f\u007f]/.test(s);
const keyFor=c=>c==='lesson'?'lesson':c==='varied'?'varied':'recording';
const groupRequired=c=>c==='lesson'||c==='varied';
const validCount=x=>Number.isSafeInteger(x)&&x>=0&&x<=100_000;
function makeElement(document,tag,style,value){const n=document.createElement(tag);if(style)n.className=style;if(value)n.textContent=value;return n;}
function isPublishedGroups(entry){return entry&&uuid.test(entry.id)&&visibleText(entry.name,90)&&groupRequired(entry.category);}
export function mountLocalOwnerPanel({document,stage='locked',runtime,location,fixtures}){
 if(stage!=='isolated-no-dispatch'||fixtures!==true)return null;
 return mountOwnerPanel({document,runtime,location,production:false});
}
export function mountProductionOwnerPanel({document,runtime,location,productionProvider='dual'}){
 return mountOwnerPanel({document,runtime,location,production:true,productionProvider});
}
function mountOwnerPanel({document,runtime,location,production,productionProvider='dual'}){
 if(!document||!location||location.origin!==panelOrigin||location.pathname!==panelPath||
    [runtime?.snapshot,runtime?.savePrivateDraft,runtime?.reviewSavedDraft,runtime?.openExactItem].some(x=>typeof x!=='function'))return null;
 const id=x=>document.getElementById(x),host=id('compact-main'),menu=id('compact-menu'),root=id('option2-layout'),sidebar=id('option2-nav');
 if(!host||!menu||!root||!sidebar||!id('overview')?.contains(root))return null;
 const el=(t,c,v)=>makeElement(document,t,c,v);
 const actions=[...menu.querySelectorAll('button[data-panel-target]')];
 const identity=actions.map(b=>b.dataset.panelTarget);
 const want=['overview','before-publish','publish-center','manage-published','catalog-settings','clip-stats','owner-account'];
 if(identity.length!==want.length||want.some((k,i)=>k!==identity[i]))return null;
 const navEntries=new Map();
 for(const source of actions){
  const lead=source.querySelector('strong')?.textContent?.trim();if(!lead)return null;
  const item=el('button','o2-nav-entry');item.type='button';
  const svg=source.querySelector('svg');if(svg){const g=svg.cloneNode(true);g.setAttribute('aria-hidden','true');item.append(g);}
  item.append(el('span','',lead));
  item.addEventListener('click',()=>{if(document.body.classList.contains('compact-owner')&&source.isConnected&&!source.disabled)source.click();});
  sidebar.querySelector('nav').append(item);navEntries.set(source.dataset.panelTarget,item);
 }
 const openNative=(target,mode)=>{
  if(!document.body.classList.contains('compact-owner'))return;
  const source=mode?host.querySelector(`#catalog-settings button[data-panel-target="${target}"][data-panel-mode="${mode}"]`):actions.find(b=>b.dataset.panelTarget===target);
  if(source?.isConnected&&!source.disabled)source.click();
 };
 const groupsBox=id('o2-native-groups');
 const snap={epoch:0,ready:false,writes:false,summary:null,busy:false,file:null,startup:null,exhausted:false};
 const formControls=new Map([...id('o2-form').querySelectorAll('button,input,select,textarea')].map(c=>[c,c.disabled]));
 function writeControls(enabled){for(const [c,disabled] of formControls)c.disabled=!enabled||disabled;}
 const renderText=(node,value)=>{if(node)node.textContent=String(value);};
 const setNote=msg=>renderText(id('o2-progress'),msg);
 function startupFailed(failed){
  if(!production)return;
  const startup=id('option2-startup');
  renderText(startup?.querySelector('[role=status]'),failed?'تعذر تحميل لوحة التحكم بعد عدة محاولات. تحقق من اتصالك بالإنترنت ثم افتح الصفحة من جديد.':'جاري تحميل لوحة التحكم…');
 }
 function startupPause(ms,signal){
  signal.throwIfAborted();
  return new Promise((resolve,reject)=>{
   const stop=()=>{clearTimeout(timer);reject(signal.reason);};
   const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve();},ms);
   signal.addEventListener('abort',stop,{once:true});
  });
 }
 async function startupSnapshot(signal,initial){
  if(!production)return runtime.snapshot();
  // The ordinary owner startup is read-only. No writes, page reloads or duplicate retry loops.
  const deadlines=initial?[8000,6000,6000]:[8000], waits=[0,450,950];
  for(let i=0;i<deadlines.length;i++){
   signal.throwIfAborted();
   if(waits[i])await startupPause(waits[i],signal);
   const attempt=new AbortController(),combined=AbortSignal.any([signal,attempt.signal]);
   try{
    return await Promise.race([runtime.snapshot({signal:combined}),startupPause(deadlines[i],combined).then(()=>{throw Error('Owner startup timed out');})]);
   }catch(error){
    if(signal.aborted||i===deadlines.length-1)throw error;
   }finally{attempt.abort();}
  }
 }
 function current(t){return navEntries.get(t)?.setAttribute('aria-current','page');}
 function reset(){
  snap.startup?.abort();snap.startup=null;snap.exhausted=false;
  snap.epoch++;snap.ready=false;snap.writes=false;snap.summary=null;snap.busy=false;snap.file=null;writeControls(false);
  root.hidden=true; sidebar.hidden=true;groupsBox.hidden=true;if(production)delete document.body.dataset.option2Production;id('o2-rows').replaceChildren();id('o2-native-groups').replaceChildren();id('o2-form').reset();
  renderText(id('o2-file-name'),'اسحب ملف MP3 هنا أو اضغط للاختيار');setNote('');startupFailed(false);
  for(const k of ['total','bundled','online'])renderText(id('o2-'+k),'…');
 }
 function renderSummary(s){
  if(!s||!['legacy','r2','dual'].includes(s.mode)||!Array.isArray(s.recent)||!Array.isArray(s.groups)||s.recent.length>12||s.groups.length>100)throw Error('Invalid summary');
  const groups=s.groups.filter(isPublishedGroups);if(groups.length!==s.groups.length||new Set(groups.map(x=>x.id)).size!==groups.length)throw Error('Invalid groups');
  const counts=s.counts,overlap=counts?.overlap??0;
  if(counts!==null&&(!counts||!['total','online','bundled'].every(k=>validCount(counts[k]))||!validCount(overlap)||overlap>Math.min(counts.online,counts.bundled)||counts.total!==counts.online+counts.bundled-overlap))throw Error('Invalid counts');
  id('o2-total').title=overlap?'يُحسب التسجيل المدمج والمرفوع مرة واحدة في الإجمالي.':'';
  if(s.recent.some(r=>!r||!uuid.test(r.id)||!visibleText(r.title,180)||!Object.hasOwn(catNames,r.category)||!['draft','published'].includes(r.state))||new Set(s.recent.map(r=>r.id)).size!==s.recent.length)throw Error('Invalid items');
  snap.summary=s;
  for(const k of ['total','bundled','online'])renderText(id('o2-'+k),counts?.[k]??'غير متاح');
  const recent=s.recent.map(x=>{
   const row=el('tr','');row.append(el('td','',x.title),el('td','o2-category',catNames[x.category]));
   const status=el('td','');status.append(el('span','o2-state '+x.state,x.state==='draft'?'مسودة':'منشور'));row.append(status);
   const action=el('td',''),open=el('button','o2-mini',x.state==='published'?'عرض':'مراجعة');open.type='button';
   open.disabled=production&&!snap.writes;open.addEventListener('click',()=>{if(snap.ready&&(!production||snap.writes)&&document.body.classList.contains('compact-owner'))void runtime.openExactItem(x.id,x.category,x.state);});action.append(open);row.append(action);return row;
  });
  id('o2-rows').replaceChildren(...recent);
  renderText(id('o2-recent-empty'),recent.length?'':'لا توجد مواد حديثة في هذا العرض.');
  const notice=id('o2-notice');notice.disabled=s.mode==='legacy';if(notice.disabled)notice.checked=true;
  renderText(id('o2-notice-help'),notice.disabled?'المسار السابق يطبّق سياسة الإشعار المعتادة عند أول نشر.':'عند أول نشر فقط، للمستمعين اللي فعّلوا الإشعارات.');
  groupsBox.replaceChildren(...['lesson','varied'].map(category=>{
   const box=el('section','o2-panel-card');box.append(el('h3','',category==='lesson'?'تبويبات الدروس':'أقسام الصوتيات المتنوعة'));
   const rows=groups.filter(g=>g.category===category);
   for(const g of rows){const button=el('button','o2-group',g.name);button.type='button';
    button.addEventListener('click',async()=>{
     openNative('manage-published');
     const b=host.querySelector(`button[data-manage-filter="${keyFor(category)}"]`);b?.click();
     await new Promise(r=>document.defaultView.requestAnimationFrame(r));
     const exact=[...host.querySelectorAll('button[data-stage-section]')].find(y=>y.dataset.stageSection===g.id);
     // Current empty categories can still be managed by the original native link; do not create an invented tab.
     if(exact)exact.click();else{openNative('catalog-settings');setNote('التبويب بلا مواد منشورة أو لا يمكن فتحه الآن.');}
    });box.append(button);}
   const native=el('button','o2-mini','إدارة الأقسام');native.type='button';
   native.addEventListener('click',()=>openNative(category==='lesson'?'lesson-pane':'varied-owner','catalog'));box.append(native);
   return box;
  }));
 }
 function configureGroups(){
  const category=id('o2-category').value,wrapper=id('o2-group-wrap'),picker=id('o2-group'),active=groupRequired(category);wrapper.hidden=!active;picker.required=active;
  const bits=[el('option','','اختر التبويب أو القسم الفرعي')];bits[0].value='';
  if(active&&snap.summary)for(const g of snap.summary.groups.filter(x=>x.category===category)){const item=el('option','',g.name);item.value=g.id;bits.push(item);}
  picker.replaceChildren(...bits);
 }
 const refresh=async panel=>{
  for(const b of navEntries.values())b.removeAttribute('aria-current');current(panel);
  if(!document.body.classList.contains('compact-owner')){reset();return;}
  if(!production||snap.ready){sidebar.hidden=false;root.hidden=panel!=='overview';groupsBox.hidden=panel!=='catalog-settings';}
  if(!snap.summary&&!snap.busy&&!snap.exhausted){
   const initial=!snap.ready, epoch=++snap.epoch, startup=new AbortController();snap.startup=startup;
   snap.ready=false;snap.busy=true;id('o2-save').disabled=true;startupFailed(false);
   try{const data=await startupSnapshot(startup.signal,initial);if(epoch!==snap.epoch||!document.body.classList.contains('compact-owner'))return;
    const canWrite=!production||(data?.mode===productionProvider&&data?.writesEnabled===true);
    const closedPreview=production&&productionProvider==='r2'&&data?.mode==='legacy'&&data.writesEnabled===false;
    if(!canWrite&&!closedPreview)throw Error('Owner writer mode unavailable');
    snap.writes=canWrite;
    renderSummary(data);configureGroups();snap.ready=true;writeControls(canWrite);id('o2-save').disabled=!canWrite;
    if(productionProvider==='r2'){
     const notice=id('o2-notice');notice.disabled=!canWrite||data.noticeEnabled!==true;notice.checked=false;
     renderText(id('o2-notice-help'),notice.disabled?'الإشعارات غير مفعّلة لهذا المسار.':'اختر الإرسال عند أول نشر فقط.');
    }
    if(closedPreview)setNote('التصميم الجديد متاح للعرض. رفع الصوت والنشر عبر المسار الجديد غير مفعّلين بعد.');
    if(production){document.body.dataset.option2Production='ready';sidebar.hidden=false;const tab=host.dataset.panel||panel;root.hidden=tab!=='overview';groupsBox.hidden=tab!=='catalog-settings';}
   }catch{if(epoch===snap.epoch){reset();snap.exhausted=true;startupFailed(true);}}
   finally{if(epoch===snap.epoch){snap.startup=null;snap.busy=false;}}
  }
 };
 document.addEventListener('sawtiyat:panel',e=>{if(e.detail===null)reset();else queueMicrotask(()=>refresh(e.detail));});
 if(production)document.addEventListener('sawtiyat:option2-committed',()=>{snap.summary=null;snap.file=null;id('o2-form').reset();renderText(id('o2-file-name'),'اسحب ملف MP3 هنا أو اضغط للاختيار');});
 id('o2-category').addEventListener('change',configureGroups);
 const drop=id('o2-drop'),file=id('o2-file');
 const load=f=>{if(production&&!snap.writes)return;if(f&&f.size>=44&&f.size<=50_000_000&&/\.mp3$/i.test(f.name)){snap.file=f;renderText(id('o2-file-name'),f.name);setNote('');}
  else{snap.file=null;renderText(id('o2-file-name'),'اسحب ملف MP3 هنا أو اضغط للاختيار');if(f)setNote('اختر ملف MP3 لا يتجاوز 50 ميغابايت.');}};
 file.addEventListener('change',()=>load(file.files?.[0]));drop.addEventListener('dragover',event=>event.preventDefault());
 drop.addEventListener('drop',event=>{event.preventDefault();load(event.dataTransfer.files?.[0]);});
 id('o2-notice').addEventListener('change',e=>renderText(id('o2-notice-help'),e.target.checked?'عند أول نشر فقط، للمستمعين اللي فعّلوا الإشعارات.':'بدون إشعار لهذا التسجيل فقط.'));
 id('o2-all').addEventListener('click',()=>openNative('manage-published'));
 id('o2-catalog').addEventListener('click',()=>openNative('catalog-settings'));
 id('o2-form').addEventListener('submit',async e=>{
  e.preventDefault();if(!snap.ready||(production&&!snap.writes)||snap.busy||!document.body.classList.contains('compact-owner'))return;
  const category=id('o2-category').value,title=id('o2-title').value.trim(),speaker=id('o2-speaker').value.trim(),groupId=groupRequired(category)?id('o2-group').value:null;
  if(!snap.file||!Object.hasOwn(catNames,category)||!visibleText(title,180)||(speaker&&!visibleText(speaker,120))||
     (groupRequired(category)&&!snap.summary.groups.some(x=>x.id===groupId&&x.category===category))){setNote('تحقق من الملف والعنوان والقسم.');return;}
  const epoch=snap.epoch;id('o2-save').disabled=true;snap.busy=true;setNote('جارٍ حفظ المسودة الخاصة…');
  try{
   const saved=await runtime.savePrivateDraft({category,title,speaker:speaker||null,groupId,file:snap.file});
   if(snap.epoch!==epoch)return;
   if(!saved||!uuid.test(saved.id)||saved.category!==category||saved.title!==title||saved.groupId!==groupId||saved.speaker!==(speaker||null)||saved.state!=='draft')throw Error('Exact draft was not confirmed');
   setNote('تم حفظ المسودة فقط. راجعها قبل النشر.');
   await runtime.reviewSavedDraft(saved,{sendOnFirst:snap.summary.mode==='legacy'?null:id('o2-notice').checked});
  }catch{if(snap.epoch===epoch)setNote('تعذر تأكيد حفظ المسودة. تحقق من قائمة المسودات قبل المحاولة مرة أخرى.');}
  finally{if(snap.epoch===epoch){snap.busy=false;id('o2-save').disabled=production&&!snap.writes;}}
 });
 return {reset,previewRefresh:()=>refresh(host.dataset.panel||'overview')};
}
