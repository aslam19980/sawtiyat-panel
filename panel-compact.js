const byId = id => document.getElementById(id);
const main = byId('compact-main');
const editor = byId('editor');
const logout = byId('logout');
const welcome = byId('welcome');
const overview = byId('overview');
const menu = byId('compact-menu');
const trigger = byId('compact-menu-open');
const close = byId('compact-menu-close');
const back = byId('compact-return');
const unavailable = byId('compact-unavailable');
const names = ['before-publish','manage-published','catalog-settings','publish-center','overview','editor','library','published-list','lesson-pane','owner-account','clip-stats','varied-owner'];
const targets = [...main.querySelectorAll('[data-panel-target]')];
const customStages = ['before-publish','manage-published','catalog-settings'];
let active = 'overview';
let mode = '';
let ready = false;
let focusDestination = null;
function updateAvailability() {
  unavailable.hidden = !ready || !byId(active).hidden;
}
function update() {
  main.dataset.panel = active;
  main.dataset.panelMode = mode;
  back.hidden = !ready || active === 'overview';
  back.querySelector('span').textContent = mode==='before'?'رجوع إلى قبل النشر':mode==='published'?'رجوع إلى إدارة المنشور':mode==='catalog'?'رجوع إلى أقسام المكتبة':'رجوع إلى الرئيسية';
  for (const stage of customStages) byId(stage).hidden = !ready || stage !== active;
  document.dispatchEvent(new CustomEvent('sawtiyat:panel', {detail:active}));
  updateAvailability();
  for (const button of targets) {
    if (menu.contains(button)) {
      if (button.dataset.panelTarget === active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  }
}
function go(name, view = '') {
  if (!ready || !names.includes(name)) return;
  active = name;
  mode = view;
  update();
  const heading = byId(name).querySelector('h2');
  focusDestination = menu.open ? heading : null;
  if (menu.open) menu.close();
  window.scrollTo(0, 0);
  if (!focusDestination && heading) heading.focus({preventScroll: true});
}
function sync() {
  if (!ready && !editor.hidden && !logout.hidden && welcome.hidden) {
    active = 'overview';
    mode = '';
    ready = true;
    overview.hidden = false;
    update();
    document.body.classList.add('compact-owner');
    trigger.hidden = false;
  } else if (ready && (editor.hidden || logout.hidden || !welcome.hidden)) {
    ready = false;
    focusDestination = null;
    if (menu.open) menu.close();
    overview.hidden = true;
    for (const stage of customStages) byId(stage).hidden = true;
    trigger.hidden = true;
    back.hidden = true;
    document.body.classList.remove('compact-owner');
    document.dispatchEvent(new CustomEvent('sawtiyat:panel', {detail:null}));
  }
  updateAvailability();
}
if (typeof menu.showModal === 'function' && getComputedStyle(main).getPropertyValue('--compact-ready').trim() === 'yes') {
  for (const name of names) byId(name).querySelector('h2').setAttribute('tabindex', '-1');
  for (const button of targets) button.addEventListener('click', () => {
    const m = byId('unified-add');
    if (m?.open && m.contains(button)) m.close();
    go(button.dataset.panelTarget, button.dataset.panelMode);
  });
  trigger.addEventListener('click', () => { if (ready && !menu.open) menu.showModal(); });
  close.addEventListener('click', () => menu.close());
  back.addEventListener('click', () => go(mode==='before'?'before-publish':mode==='published'?'manage-published':mode==='catalog'?'catalog-settings':'overview'));
  menu.addEventListener('click', e => {
    if (e.target !== menu) return;
    const r = menu.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) menu.close();
  });
  menu.addEventListener('close', () => {
    if (ready) (focusDestination ?? trigger).focus({preventScroll: true});
    focusDestination = null;
  });
  const observer = new MutationObserver(sync);
  for (const el of [logout, welcome, ...names.map(byId)]) observer.observe(el, {attributes:true, attributeFilter:['hidden']});
  sync();
}
