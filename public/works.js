import { bindWorksSwipe } from './works-gestures.js';
import { openPortfolioOverlay } from './portfolio-overlay.js';

const stage = document.querySelector('#stage');
const gallery = document.querySelector('#works-content');
const title = document.querySelector('#works-title');
const subtitle = document.querySelector('#work-subtitle');
const info = document.querySelector('#work-info');
const infoTitle = document.querySelector('#work-info-title');
const description = document.querySelector('#works-description');
const infoToggle = document.querySelector('#work-info-toggle');
const infoClose = document.querySelector('#work-info-close');
const visit = document.querySelector('#work-visit');
const previous = document.querySelector('#work-prev');
const next = document.querySelector('#work-next');
const counter = document.querySelector('#work-counter');
const current = document.querySelector('#work-current');
const dots = document.querySelector('#work-dots');
const loadStatus = document.querySelector('#work-load-status');
const loadMessage = document.querySelector('#work-load-message');
const retry = document.querySelector('#work-retry');
const manifestURL = '/assets/works/manifest.json';
const forceTouch = new URLSearchParams(location.search).get('touch') === '1';
let items = [], index = 0, loading = null, active = false;
let workSwipes = null;
let overlayOpen = false;

const hasBlockingModal = () => overlayOpen || Boolean(document.querySelector('dialog[open]'));
const canUseWorkControls = () => stage.dataset.hudView === 'works' && !gallery.hidden && !hasBlockingModal();
function selectFromControl(event, value) {
  // A navigation button owns its click, including a phone's compatibility click.
  // Never leave a half-finished swipe behind when selecting another artwork.
  event.preventDefault();
  event.stopPropagation();
  workSwipes?.cancel();
  if (canUseWorkControls()) select(value);
}

// The fixed pill width keeps the Korean scramble from moving nearby controls.
const actionMotion=matchMedia('(prefers-reduced-motion: reduce)');
for(const control of [infoToggle,visit]){
  const visual=control.querySelector('.work-action-label');
  if(!visual)continue;
  const label=visual.textContent;let frameId=0;
  const restore=()=>{cancelAnimationFrame(frameId);visual.textContent=label;};
  control.setAttribute('aria-label',control===infoToggle?'작품 정보 보기':'포트폴리오 상세 보기');
  const animate=()=>{restore();if(actionMotion.matches)return;const start=performance.now(),glyphs='가나다라마바사아자차카타파하';const tick=now=>{const t=Math.min(1,(now-start)/180);visual.textContent=[...label].map((c,i)=>i<Math.floor(t*label.length)?c:glyphs[Math.floor(Math.random()*glyphs.length)]).join('');if(t<1)frameId=requestAnimationFrame(tick);else restore();};frameId=requestAnimationFrame(tick);};
  control.addEventListener('pointerenter',animate);control.addEventListener('focus',animate);
  control.addEventListener('pointerleave',restore);control.addEventListener('blur',restore);
}

function safeMediaURL(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, window.location.href);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}
function normalizeItem(item) {
  if (!item || typeof item.title !== 'string' || !item.title.trim()) return null;
  const pageURL = safeMediaURL(item.pageURL || item.url);
  const videoURL = safeMediaURL(item.videoURL || item.videoUrl || item.localPath);
  const image = safeMediaURL(item.image);
  const type = String(item.type || item.kind || (videoURL ? 'video' : 'iframe')).toLowerCase();
  if (!['video', 'iframe', 'webpage', 'webgl'].includes(type)) return null;
  if (type === 'video' ? !videoURL : !pageURL) return null;
  return { ...item, type, pageURL, videoURL, image, visitURL:safeMediaURL(item.visitURL) };
}
function setInfo(open) {
  const visible = Boolean(open && items.length);
  if (visible) workSwipes?.cancel();
  info.hidden = !visible;
  gallery.dataset.infoOpen = String(visible);
  infoToggle.setAttribute('aria-expanded', String(visible));
  infoToggle.querySelector('span').textContent = visible ? '−' : '+';
}
function emit() {
  if (!items.length) return;
  window.dispatchEvent(new CustomEvent('yours012:workchange', { detail: { index, item: { ...items[index] } } }));
}
function render() {
  const item = items[index];
  title.textContent = item.title;
  subtitle.textContent = item.subtitle || 'WEBGL & MOTION EXPERIENCES';
  infoTitle.textContent = item.title;
  description.textContent = item.description || '빛과 재질, 구조의 대비를 탐색합니다.';
  const company = document.createElement('span');
  company.className = 'work-company';
  company.textContent = item.company || '';
  const separator = document.createElement('span');
  separator.className = 'work-label-separator';
  separator.textContent = ' / ';
  const project = document.createElement('span');
  project.className = 'work-project-name';
  project.textContent = item.projectName || item.title;
  current.replaceChildren(...(item.company ? [company, separator, project] : [project]));
  counter.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
  visit.href = item.visitURL || item.pageURL || item.videoURL;
  visit.setAttribute('aria-label', item.visitURL ? '포트폴리오 상세 보기' : '움직이는 작업 크게 보기');
  visit.hidden = false;
  infoToggle.disabled = false;
  previous.disabled = next.disabled = items.length < 2;
  gallery.dataset.workIndex = String(index);
  gallery.dataset.embeddedTypography = String(item.coverTypography === true);
  [...dots.children].forEach((button, i) => {
    button.classList.toggle('is-current', i === index);
    if (i === index) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
}
function select(value) {
  if (!items.length || !Number.isFinite(value)) return;
  index = ((Math.trunc(value) % items.length) + items.length) % items.length;
  render();
  emit();
}
async function loadManifest() {
  if (loading) return loading;
  loadStatus.hidden = false;
  loadMessage.textContent = '모션 작업을 불러오는 중…';
  retry.hidden = true;
  loading = (async () => {
    try {
      const response = await fetch(manifestURL, { cache: 'no-store' });
      if (!response.ok) throw new Error('Manifest unavailable');
      const manifest = await response.json();
      const entries = Array.isArray(manifest) ? manifest : manifest.items;
      if (!Array.isArray(entries)) throw new Error('Invalid manifest');
      items = entries.map(normalizeItem).filter(Boolean);
      if (!items.length) throw new Error('No artwork in manifest');
      dots.replaceChildren(...items.map((item, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', item.title + ' 보기');
        const bar = document.createElement('span'); bar.setAttribute('aria-hidden', 'true');
        button.append(bar);
        button.addEventListener('click', event => selectFromControl(event, i));
        return button;
      }));
      dots.style.setProperty('--work-count', String(items.length));
      loadStatus.hidden = true;
      select(Math.min(index, items.length - 1));
      window.dispatchEvent(new CustomEvent('yours012:worksready', { detail: { count: items.length } }));
      return true;
    } catch (error) {
      loadMessage.textContent = '화면을 불러오지 못했습니다. 다시 시도해 주세요.';
      retry.hidden = false;
      return false;
    } finally { loading = null; }
  })();
  return loading;
}

previous.addEventListener('click', event => selectFromControl(event, index - 1));
next.addEventListener('click', event => selectFromControl(event, index + 1));
visit.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  event.stopPropagation();
  workSwipes?.cancel();
  if (!canUseWorkControls() || !items.length) return;
  const item = items[index];
  openPortfolioOverlay(visit.href, {
    title: item.projectName || item.title,
    company: item.company,
    opener: visit,
  });
});
// This DOM surface sits above the live CSS3D cover. Its board-sized position
// and mobile-only hit testing are owned by the scene layout, not the iframe.
const swipeSurface = gallery.querySelector('#work-swipe-surface');
if (swipeSurface) {
  workSwipes = bindWorksSwipe(swipeSurface, {
    isEnabled: () => (stage.dataset.touchControls === 'true' || forceTouch) &&
      canUseWorkControls() && info.hidden && items.length > 1 &&
      swipeSurface.getClientRects().length > 0 && window.getComputedStyle(swipeSurface).pointerEvents !== 'none',
    onStep: step => select(index + step),
    allowMouse: forceTouch,
  });
}
infoToggle.addEventListener('click', () => setInfo(info.hidden));
infoClose.addEventListener('click', () => { setInfo(false); infoToggle.focus({ preventScroll: true }); });
retry.addEventListener('click', loadManifest);
window.addEventListener('yours012:workrequest', emit);
window.addEventListener('yours012:requestwork', emit);
const pageChanged = event => {
  if (event.detail?.page !== 'works') { active = false; workSwipes?.cancel(); setInfo(false); return; }
  if (active) return;
  active = true;
  if (items.length) emit();
  else loadManifest();
};
window.addEventListener('yours012:navigate', pageChanged);
window.addEventListener('yours012:pagechange', pageChanged);
window.addEventListener('yours012:overlay', event => {
  overlayOpen = Boolean(event.detail?.open);
  if (overlayOpen) workSwipes?.cancel();
});
window.addEventListener('keydown', event => {
  if (event.defaultPrevented || !canUseWorkControls() ||
      /INPUT|SELECT|TEXTAREA/.test(event.target?.tagName || '') || event.target?.isContentEditable || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
    event.preventDefault(); event.stopImmediatePropagation();
    workSwipes?.cancel();
    select(index + (event.code === 'ArrowRight' ? 1 : -1));
  } else if (event.code === 'Escape') {
    if (!info.hidden) { setInfo(false); infoToggle.focus({ preventScroll: true }); }
    else window.dispatchEvent(new CustomEvent('yours012:navigate', { detail: { page: 'explore' } }));
  }
}, true);

window.yours012Works = Object.freeze({
  select,
  getCurrent: () => items.length ? { index, item: { ...items[index] } } : null,
  reload: loadManifest,
});
loadManifest();

