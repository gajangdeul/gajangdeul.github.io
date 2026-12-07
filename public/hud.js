const stage = document.querySelector('#stage');
const menu = [...document.querySelectorAll('[data-hud-view]')];
const caps = [...document.querySelectorAll('[data-control-keys]')];
const held = new Set();
const pages = new Set(['explore', 'works', 'about']);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const status = document.querySelector('#spatial-status');
const animations = new WeakMap();
const nearby = document.querySelector('#nearby-destination');
const nearbyButton = document.querySelector('#nearby-open');
const returnButton = document.querySelector('#scene-return');
let nearbyPage = null;
let zoneEntryDetail = null;

function updateNearbyCaption() {
  const caption = document.querySelector('#nearby-caption');
  if (!caption || !nearbyPage) return;
  const normal = nearbyPage === 'works' ? '작업을 만나보세요.' : '함께 만드는 네 사람.';
  if (zoneEntryDetail?.page !== nearbyPage || zoneEntryDetail.phase === 'cooldown') { caption.textContent = normal; return; }
  if (zoneEntryDetail.phase === 'feedback') caption.textContent = '네 사람 도착 · 화면 전환 중';
  else if (zoneEntryDetail.phase === 'settling') caption.textContent = '네 사람 도착';
  else caption.textContent = `${zoneEntryDetail.inside}/${zoneEntryDetail.total}명 도착 · 모두 들어오면 자동 전환`;
}

function showNearby(detail = {}) {
  nearbyPage = pages.has(detail.page) && detail.page !== 'explore' ? detail.page : null;
  if (!nearby) return;
  nearby.hidden = !nearbyPage || stage?.dataset.hudView !== 'explore';
  document.querySelector('#nearby-label').textContent = detail.label || nearbyPage?.toUpperCase() || '';
  document.querySelector('#nearby-action').textContent = nearbyPage === 'works' ? '작업 보기' : '팀 소개 보기';
  updateNearbyCaption();
}
window.addEventListener('yours012:nearby', event => showNearby(event.detail));
window.addEventListener('yours012:zoneentry', event => { zoneEntryDetail = event.detail; updateNearbyCaption(); });
nearbyButton?.addEventListener('click', () => { if (nearbyPage) navigate(nearbyPage); });

function active(page) {
  if (!pages.has(page)) return;
  const previousPage = stage?.dataset.hudView;
  menu.forEach(button => {
    const on = button.dataset.hudView === page;
    button.classList.toggle('is-active', on);
    button.setAttribute('aria-pressed', String(on));
    if (on) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  for (const name of ['works', 'about']) {
    const content = document.querySelector('#' + name + '-content');
    if (content) content.hidden = page !== name;
  }
  stage?.setAttribute('data-hud-view', page);
  stage?.classList.toggle('about-view', page === 'about');
  stage?.classList.toggle('works-view', page === 'works');
  if (returnButton) returnButton.hidden = page === 'explore';
  if (page !== 'explore' && nearby) nearby.hidden = true;
  if (page === 'about' && previousPage !== page) {
    const editorial = document.querySelector('#about-content');
    if (editorial) { editorial.scrollTop = 0; editorial.focus({ preventScroll: true }); }
  }
}
function release() {
  held.clear();
  caps.forEach(cap => cap.classList.remove('is-pressed'));
}
function visualKeys() {
  caps.forEach(cap => cap.classList.toggle('is-pressed', cap.dataset.controlKeys.split(' ').some(code => held.has(code))));
}
function navigate(page) {
  if (!pages.has(page)) return;
  release();
  active(page);
  if (status) status.textContent = page === 'explore' ? '네 사람이 있는 광장으로 돌아갑니다.' : page === 'works' ? '작업 소개 전광판으로 이동합니다.' : '가장들 팀 소개를 펼칩니다.';
  window.dispatchEvent(new CustomEvent('yours012:navigate', { detail: { page } }));
}
function returnToPlaza() {
  navigate('explore');
  document.querySelector('#hud-explore')?.focus({ preventScroll: true });
}
returnButton?.addEventListener('click', returnToPlaza);
function scramble(button) {
  const label = button.dataset.label;
  const visual = button.querySelector('[data-menu-label]');
  if (!visual || reduced.matches) return;
  cancelAnimationFrame(animations.get(button));
  const started = performance.now(), glyphs = '가나다라마바사아자차카타파하0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_/';
  const frame = now => {
    const progress = Math.min(1, (now - started) / 180);
    const resolved = Math.floor(progress * label.length);
    visual.textContent = [...label].map((letter, i) => i < resolved || letter === ' ' ? letter : glyphs[Math.floor(Math.random() * glyphs.length)]).join('');
    if (progress < 1) animations.set(button, requestAnimationFrame(frame));
    else { visual.textContent = label; animations.delete(button); }
  };
  animations.set(button, requestAnimationFrame(frame));
}
menu.forEach(button => {
  const label = button.textContent.trim();
  button.dataset.label = label;
  button.setAttribute('aria-label', label);
  const visual = document.createElement('span');
  visual.dataset.menuLabel = '';
  visual.setAttribute('aria-hidden', 'true');
  visual.textContent = label;
  button.replaceChildren(visual);
  button.addEventListener('click', () => navigate(button.dataset.hudView));
  button.addEventListener('pointerenter', () => scramble(button));
  button.addEventListener('focus', () => scramble(button));
});
document.querySelector('#hud-home')?.addEventListener('click', event => { event.preventDefault(); navigate('explore'); });
window.addEventListener('yours012:navigate', event => active(event.detail?.page));
window.addEventListener('yours012:pagechange', event => { release(); active(event.detail?.page); });
window.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]') || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.altKey || event.metaKey || event.target?.isContentEditable) return;
  if (event.code === 'Escape' && stage?.classList.contains('about-view')) {
    event.preventDefault();
    returnToPlaza();
    return;
  }
  if (/INPUT|SELECT|TEXTAREA/.test(event.target?.tagName || '') || event.isComposing) return;
  if (stage?.dataset.hudView === 'explore' && nearbyPage && !event.repeat && ['KeyE', 'Enter'].includes(event.code) && !event.target?.closest?.('button,a')) {
    event.preventDefault(); event.stopImmediatePropagation(); navigate(nearbyPage); return;
  }
  // Space activates the focused HUD button without also jumping in the scene.
  if (event.code === 'Space' && event.target?.closest?.('button,a')) {
    event.stopImmediatePropagation();
    return;
  }
  held.add(event.code);
  visualKeys();
}, true);
window.addEventListener('keyup', event => { held.delete(event.code); visualKeys(); });
window.addEventListener('blur', release);
window.addEventListener('yours012:overlay', event => { if (event.detail?.open) release(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
active('explore');
