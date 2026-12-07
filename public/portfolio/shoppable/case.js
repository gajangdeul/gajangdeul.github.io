import '../cover-motion.js';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motionToggle = document.querySelector('#motion-toggle');
let manuallyPaused = false;
function updateMotion() {
  const paused = manuallyPaused || reduced.matches || document.hidden || document.documentElement.classList.contains('cover-motion-suspended');
  document.documentElement.classList.toggle('motion-paused', paused);
  if (!motionToggle) return;
  motionToggle.disabled = reduced.matches;
  motionToggle.setAttribute('aria-pressed', String(manuallyPaused || reduced.matches));
  motionToggle.textContent = reduced.matches ? '모션 줄임 사용 중' : manuallyPaused ? '모션 재생' : '모션 멈춤';
}
motionToggle?.addEventListener('click', () => {
  if (reduced.matches) return;
  manuallyPaused = !manuallyPaused;
  updateMotion();
});
reduced.addEventListener('change', updateMotion);
document.addEventListener('visibilitychange', updateMotion);
updateMotion();

const steps = {
  inspiration: {image:'./assets/ui-1.webp', title:'영감에서 출발', text:'트렌드 피드에서 마음에 드는 코디 발견.', alt:'영감 단계: 쇼퍼블 트렌드 피드 원본 UI'},
  style: {image:'./assets/ui-3.webp', title:'스타일로 확장', text:'좋아한 룩을 기준으로 비슷한 스타일의 코디 탐색.', alt:'스타일 단계: 비슷한 코디 추천 원본 UI'},
  item: {image:'./assets/ui-4.webp', title:'상품으로 연결', text:'코디 이미지에서 비슷한 상품 정보 탐색으로 연결.', alt:'상품 단계: 이미지 기반 상품 검색 원본 UI'},
};
const stepImage = document.querySelector('#discovery-screen');
const stepText = document.querySelector('#discovery-step-text');
for (const button of document.querySelectorAll('[data-step]')) {
  button.addEventListener('click', () => {
    const next = steps[button.dataset.step];
    if (!next || !stepImage || !stepText) return;
    stepImage.src = next.image;
    stepImage.alt = next.alt;
    const title = document.createElement('strong');
    const description = document.createElement('p');
    title.textContent = next.title;
    description.textContent = next.text;
    stepText.replaceChildren(title, description);
    for (const item of document.querySelectorAll('[data-step]')) item.setAttribute('aria-pressed', String(item === button));
  });
}
for (const link of document.querySelectorAll('[data-inquiry-open]')) {
  link.addEventListener('click', event => {
    if (window.parent === window) return;
    event.preventDefault();
    window.parent.postMessage({type:'yours012:inquiry', project:'쇼퍼블과 같은 시각 탐색·커머스·AI 서비스 프로젝트'}, location.origin);
  });
}

window.addEventListener('yours012:cover-motion-state', updateMotion);
