export function initOriginalScreensRedesign(root = document.querySelector('#original-screens')) {
  if (!root || root.dataset.osrReady === 'true') return;
  root.dataset.osrReady = 'true';
  const tabs = [...root.querySelectorAll('[data-osr-tab]')];
  const selectTab = button => {
    for (const tab of tabs) {
      const active = tab === button;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    root.querySelectorAll('[data-osr-panel]').forEach(panel => {
      panel.hidden = panel.dataset.osrPanel !== button.dataset.osrTab;
    });
  };
  for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const current = tabs.indexOf(tab);
      const next = event.key === 'ArrowRight' ? (current + 1) % tabs.length : event.key === 'ArrowLeft' ? (current + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
      if (next < 0) return;
      event.preventDefault();
      selectTab(tabs[next]);
      tabs[next].focus();
    });
  }
  for (const button of root.querySelectorAll('[data-osr-basis]')) {
    button.addEventListener('click', () => {
      root.querySelectorAll('[data-osr-basis]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      root.querySelector('[data-osr-basis-note]').textContent = button.dataset.osrBasis === 'purchase' ? '구매일 기준의 정산 조건 확인' : '실제 사용일 기준의 정산 조건 확인';
    });
  }
  for (const button of root.querySelectorAll('[data-osr-period]')) {
    button.addEventListener('click', () => {
      root.querySelectorAll('[data-osr-period]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      root.querySelector('[data-osr-period-note]').textContent = button.dataset.osrPeriod === 'fortnight' ? '매월 2·4주차에 정산하는 조건' : '월 단위의 정산 조건 확인';
    });
  }
}
