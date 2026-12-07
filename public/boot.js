/* Classic script: this must work even when the application's module graph fails. */
(function () {
  'use strict';
  var stage = document.getElementById('stage');
  var loading = document.getElementById('loading');
  if (!stage || !loading) return;
  var finished = false;
  var failed = false;
  var timer;
  var observer;
  stage.dataset.bootStatus = 'pending';

  function ready() {
    if (stage.dataset.ready !== 'true') return false;
    finished = true;
    clearTimeout(timer);
    observer && observer.disconnect();
    window.removeEventListener('error', onError, true);
    window.removeEventListener('unhandledrejection', onRejection);
    stage.dataset.bootStatus = 'ready';
    delete stage.dataset.bootFailure;
    return true;
  }
  function showFailure(reason) {
    if (finished || ready() || failed) return;
    failed = true;
    clearTimeout(timer);
    stage.dataset.bootStatus = 'failed';
    stage.dataset.bootFailure = reason;
    var title = document.createElement('strong');
    title.textContent = '화면을 불러오지 못했어요.';
    Object.assign(title.style, { fontSize:'18px',fontWeight:'600',color:'#eee5ff' });
    var description = document.createElement('p');
    description.textContent = '연결 상태를 확인한 뒤 다시 시도해 주세요.';
    Object.assign(description.style, { margin:'14px 20px 22px',textAlign:'center',lineHeight:'1.7' });
    var retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = '다시 불러오기';
    Object.assign(retry.style, { padding:'11px 23px',border:'1px solid #bda3ff88',borderRadius:'24px',background:'#bda3ff',color:'#1b1229',fontSize:'13px',fontWeight:'600',cursor:'pointer' });
    retry.addEventListener('click', function () { window.location.reload(); });
    loading.replaceChildren(title, description, retry);
    loading.hidden = false;
    loading.setAttribute('role', 'status');
    loading.setAttribute('aria-live', 'polite');
  }
  function onError(event) {
    if (event.target && event.target !== window && event.target.tagName !== 'SCRIPT') return;
    showFailure(event.target && event.target.tagName === 'SCRIPT' ? 'module' : 'runtime');
  }
  function onRejection() { showFailure('promise'); }
  observer = new MutationObserver(ready);
  observer.observe(stage, { attributes:true,attributeFilter:['data-ready'] });
  window.addEventListener('error', onError, true);
  window.addEventListener('unhandledrejection', onRejection);
  timer = setTimeout(function () { showFailure('timeout'); }, 15000);
  ready();
})();
