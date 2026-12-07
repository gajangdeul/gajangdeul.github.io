import '../cover-motion.js';
import { mountModernPhone, createTravelScreen } from './modern-phone.js';
import { initParallaxScene } from './parallax-scene.js';
const cover = document.documentElement.classList.contains('cover');

// The billboard uses the real hero, but never builds the hidden case study.
// Prune before mounting any phones so the iframe loader only sees cover assets.
if (cover) {
  const main = document.querySelector('main');
  for (const child of [...(main?.children || [])]) {
    if (!child.matches('.immersive-hero')) child.remove();
  }
  document.querySelector('.case-nav')?.remove();
  document.querySelector('.case-footer')?.remove();
}
document.documentElement.dataset.caseMode = cover ? 'cover' : 'full';
mountModernPhone(document.querySelector('.landscape-phone-track'));

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const toggle = document.querySelector('#motion-toggle');
const animatedSVGs = [...new Set([...document.querySelectorAll('animate, animateMotion, animateTransform, set')].map(animation => animation.ownerSVGElement).filter(Boolean))];
let manuallyPaused = false;
function updateMotion() {
  const stopped = manuallyPaused || reduced.matches || document.hidden || document.documentElement.classList.contains('cover-motion-suspended');
  document.documentElement.classList.toggle('motion-paused', stopped);
  for (const svg of animatedSVGs) {
    if (stopped) svg.pauseAnimations?.();
    else svg.unpauseAnimations?.();
  }
  if (!toggle) return;
  toggle.disabled = reduced.matches;
  toggle.textContent = reduced.matches ? '모션 줄임 사용 중' : manuallyPaused ? '모션 재생' : '모션 멈춤';
  toggle.setAttribute('aria-pressed', String(manuallyPaused || reduced.matches));
}
reduced.addEventListener('change', updateMotion);
document.addEventListener('visibilitychange', updateMotion);
updateMotion();
initParallaxScene(document.querySelector('.immersive-hero'));
if (!cover) {
  for (const host of document.querySelectorAll('[data-app-screen]')) {
    host.replaceChildren(createTravelScreen(host.dataset.appScreen));
  }
  for (const host of document.querySelectorAll('[data-mosaic-screen]')) {
    const screen=createTravelScreen(host.dataset.mosaicScreen,{clone:true});
    host.replaceChildren(screen);
    const offset=Number(host.dataset.mosaicScroll)||0;
    if(offset)requestAnimationFrame(()=>{screen.querySelector('.modern-content-scroll').scrollTop=screen.clientWidth*offset/100;});
  }
  const screenTrack = document.querySelector('.redesign-screens');
  const screenButtons = [...document.querySelectorAll('[data-screen-select]')];
  for (const button of screenButtons) button.addEventListener('click', () => {
    const card = document.querySelector(`[data-showcase-card="${button.dataset.screenSelect}"]`);
    if (!screenTrack || !card) return;
    const left = card.offsetLeft - screenTrack.offsetLeft - 24;
    screenTrack.scrollTo({ left:Math.max(0,left), behavior:reduced.matches?'instant':'smooth' });
  });
  if (screenTrack) {
    let scrollFrame=0;
    screenTrack.addEventListener('scroll',()=>{
      if(scrollFrame)return;
      scrollFrame=requestAnimationFrame(()=>{
        scrollFrame=0;
        const cards=[...screenTrack.querySelectorAll('[data-showcase-card]')];
        const edge=screenTrack.getBoundingClientRect().left+24;
        const selected=cards.reduce((best,card)=>Math.abs(card.getBoundingClientRect().left-edge)<Math.abs(best.getBoundingClientRect().left-edge)?card:best,cards[0]);
        for(const button of screenButtons)button.setAttribute('aria-pressed',String(button.dataset.screenSelect===selected?.dataset.showcaseCard));
      });
    },{passive:true});
  }
  toggle?.addEventListener('click', () => {
    if (reduced.matches) {
      toggle.textContent = '기기에서 모션 줄이기 사용 중';
      return;
    }
    manuallyPaused = !manuallyPaused;
    updateMotion();
  });
  if ('IntersectionObserver' in window) {
    if (!reduced.matches) document.documentElement.classList.add('js-reveal');
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }, { threshold: .08 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  } else document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
  for (const button of document.querySelectorAll('[data-date-action]')) button.addEventListener('click', () => {
    const change = button.dataset.dateAction === 'change';
    document.querySelector('#date-feedback').textContent = change ? '여행 일정에 맞는 날짜 선택으로 연결' : '오늘 이용일 확인 후 예약 단계로 연결';
    document.querySelectorAll('[data-date-action]').forEach(el => el.setAttribute('aria-pressed', String(el === button)));
  });
  const projectDescriptions = {
    activity: ['액티비티', '기획·개발·운영·콘텐츠팀 협업 · 서비스 총괄 기획/디자인 · QA'],
    stay: ['숙박', '기획·개발·운영팀 협업 · 서비스 총괄 기획/디자인 · QA'],
    flight: ['항공', '기획·개발팀 협업 · 서비스 총괄 기획'],
  };
  for (const button of document.querySelectorAll('[data-project]')) button.addEventListener('click', () => {
    const [name, description] = projectDescriptions[button.dataset.project];
    const detail = document.querySelector('#project-detail');
    const label = document.createElement('b');
    label.textContent = name;
    detail.replaceChildren(label, document.createTextNode(` ${description}`));
    for (const item of document.querySelectorAll('[data-project]')) {
      item.classList.toggle('is-selected', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    }
  });
  document.querySelectorAll('[data-inquiry-open]').forEach(link => link.addEventListener('click', event => {
    if (window.parent === window) return;
    event.preventDefault();
    window.parent.postMessage({ type:'yours012:inquiry', project:'여행·예약 서비스 UX/UI 프로젝트' }, location.origin);
  }));
}
document.documentElement.dataset.caseInitialized = 'true';

window.addEventListener('yours012:cover-motion-state', updateMotion);
