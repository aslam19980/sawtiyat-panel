(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const main = get('compact-main'), hub = get('publish-center'), add = get('unified-add');
  const queue = get('unified-drafts'), state = get('unified-draft-state');
  const variedState = get('unified-varied-state'), retry = get('unified-retry-varied');
  const refs = {recording: get('drafts'), lesson: get('lesson-drafts'), varied: get('varied-collection')};
  const info = {recording: ['التسجيلات','draft'], lesson: ['الدروس','lesson'], varied: ['صوتيات متنوعة','plus']};
  const tabs = [...hub.querySelectorAll('[data-unified-filter]')];
  let filter='all', frame=0;
  function onHub(){ return !hub.hidden && main.dataset.panel==='publish-center' && document.body.classList.contains('compact-owner'); }
  function svg(icon){ const n=document.createElementNS('http://www.w3.org/2000/svg','svg');n.setAttribute('aria-hidden','true'); const use=document.createElementNS(n.namespaceURI,'use');use.setAttribute('href','#'+icon+'Icon');n.append(use);return n; }
  function text(tag,value,className=''){const x=document.createElement(tag);x.textContent=value;if(className)x.className=className;return x;}
  function update(){
    frame=0;
    if(!onHub()){queue.replaceChildren();return;}
    const next = document.createDocumentFragment(); const types=filter==='all'?Object.keys(refs):[filter]; let count=0, waiting=false;
    for(const type of types){
      const scope=refs[type]; const [label,icon]=info[type];
      for(const source of scope.querySelectorAll('button[data-unified-review="'+type+'"]')){
        const row=source.closest(type==='varied'?'.varied-item':'.draft-item');
        const title=row?.querySelector('strong')?.textContent?.trim();
        if(!title)continue;
        const section=type==='varied'?row.closest('details')?.querySelector('summary')?.textContent?.trim():type==='lesson'?row.querySelector('p')?.textContent?.trim():row.querySelector('.detail')?.firstChild?.textContent?.trim().replace(/\s*·\s*$/,'');
        const card=document.createElement('article'); card.className='unified-draft';const mark=text('span','','compact-glyph');mark.append(svg(icon));
        const bits=text('span','','unified-draft-label'); bits.append(text('strong',title),text('small',section?label+' · '+section:label));
        const open=text('button','مراجعة','unified-review-action');open.type='button';open.disabled=source.disabled;open.setAttribute('aria-label','مراجعة '+title);
        open.addEventListener('click',()=>{if(onHub()&&source.isConnected&&!source.disabled) source.click();});
        card.append(mark,bits,open);next.append(card);count++;
      }
    }
    const rawVaried=get('varied-status').textContent.trim();const variedRelevant=types.includes('varied');
    waiting=variedRelevant&&rawVaried.startsWith('جار');
    variedState.textContent=variedRelevant&&rawVaried?rawVaried:'';variedState.hidden=!variedState.textContent;
    retry.hidden=!variedRelevant||get('varied-reload').hidden;
    state.textContent=count||waiting?'':'لا توجد مسودات جاهزة للمراجعة في هذا العرض.';state.hidden=!state.textContent;
    queue.replaceChildren(next);
  }
  function refresh(){if(!frame)frame=requestAnimationFrame(update);}
  for(const tab of tabs){tab.addEventListener('click',()=>{filter=tab.dataset.unifiedFilter;for(const other of tabs)other.setAttribute('aria-pressed',String(other===tab));refresh();});}
  const watcher=new MutationObserver(refresh);
  for(const target of [...Object.values(refs),get('varied-status'),get('varied-reload')])watcher.observe(target,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden']});
  document.addEventListener('sawtiyat:panel',e=>{
    hub.hidden=e.detail!=='publish-center';
    if(e.detail===null&&add.open)add.close();
    if(e.detail==='publish-center')refresh();else queue.replaceChildren();
  });
  document.querySelector('[data-unified-add]').onclick=()=>{if(document.body.classList.contains('compact-owner')&&!add.open)add.showModal();};
  get('unified-add-close').onclick=()=>add.close();
  retry.onclick=()=>{if(onHub()&&!get('varied-reload').hidden)get('varied-reload').click();};
})();
