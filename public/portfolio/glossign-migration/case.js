import '../cover-motion.js';
import './art-motion.js';
const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const motionToggle = document.querySelector('[data-motion-toggle]');
let userPaused = false;

function syncMotion() {
  const paused = userPaused || reduceMotion.matches;
  root.classList.toggle('motion-paused', paused);
  if (!motionToggle) return;
  motionToggle.setAttribute('aria-pressed', String(paused));
  motionToggle.disabled = reduceMotion.matches;
  motionToggle.textContent = reduceMotion.matches
    ? '모션 줄이기 적용'
    : paused ? '모션 재생 ▶' : '모션 멈춤 Ⅱ';
}
motionToggle?.addEventListener('click', () => {
  userPaused = !userPaused;
  syncMotion();
});
reduceMotion.addEventListener('change', syncMotion);
syncMotion();

// Deliberately synthetic contract: no endpoint, customer or production schema.
const before = {
  sampleId: 'PUBLIC-DEMO',
  document: { kind: 'sample', signed: false },
  items: [{ code: 'DEMO', enabled: true }],
};
const valueType = value => value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;

function compareContract(left, right, path = '$', differences = []) {
  const leftType = valueType(left);
  const rightType = valueType(right);
  if (leftType !== rightType) {
    differences.push(`${path} · ${leftType} → ${rightType}`);
    return differences;
  }
  if (leftType === 'object' || leftType === 'array') {
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    for (const key of keys) {
      const nextPath = leftType === 'array' ? `${path}[${key}]` : `${path}.${key}`;
      if (!Object.prototype.hasOwnProperty.call(right, key)) differences.push(`${nextPath} · 필드 누락`);
      else if (!Object.prototype.hasOwnProperty.call(left, key)) differences.push(`${nextPath} · 필드 추가`);
      else compareContract(left[key], right[key], nextPath, differences);
    }
  } else if (left !== right) {
    differences.push(`${path} · 값 차이`);
  }
  return differences;
}

const scenarios = document.querySelectorAll('[data-diff]');
function renderComparison(scenario) {
  const after = JSON.parse(JSON.stringify(before));
  if (scenario === 'type') after.document.signed = 'false';
  if (scenario === 'missing') delete after.items[0].enabled;
  const differences = compareContract(before, after);
  document.getElementById('json-before').textContent = JSON.stringify(before, null, 2);
  document.getElementById('json-after').textContent = JSON.stringify(after, null, 2);
  document.getElementById('diff-result').dataset.state = differences.length ? 'diff' : 'same';
  document.getElementById('diff-count').textContent = differences.length ? `${differences.length}개 차이` : '차이 없음';
  document.getElementById('diff-detail').textContent = differences.length
    ? differences.join('\n')
    : '같은 필드 · 같은 타입 · 같은 값. 가공한 두 응답이 일치합니다.';
  scenarios.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.diff === scenario)));
}
scenarios.forEach(button => button.addEventListener('click', () => renderComparison(button.dataset.diff)));
renderComparison('same');

document.querySelectorAll('[data-test-tabs]').forEach(group => {
  const tabs = [...group.querySelectorAll('[role="tab"]')];
  const select = (index, focus = false) => {
    tabs.forEach((tab, current) => {
      const active = current === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      if (panel) panel.hidden = !active;
    });
    if (focus) tabs[index].focus();
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      let target;
      if (event.key === 'ArrowRight') target = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') target = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') target = 0;
      if (event.key === 'End') target = tabs.length - 1;
      if (target === undefined) return;
      event.preventDefault();
      select(target, true);
    });
  });
});

document.querySelectorAll('[data-inquiry-open]').forEach(link => {
  link.addEventListener('click', event => {
    if (window.parent === window) return;
    event.preventDefault();
    window.parent.postMessage({ type: 'yours012:inquiry', project: link.dataset.inquiryOpen }, location.origin);
  });
});

// CSS animations pause when the hero is outside the viewport; body demos remain active.
if ('IntersectionObserver' in window) {
  const heroObserver = new IntersectionObserver(entries => {
    root.classList.toggle('hero-outside', !entries[0].isIntersecting);
  });
  const hero = document.querySelector('.hero');
  if (hero) heroObserver.observe(hero);
}
document.fonts?.ready.then(() => { root.dataset.caseReady = 'true'; });
