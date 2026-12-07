import '../cover-motion.js';
const coverMode = document.documentElement.classList.contains('cover');
if (coverMode) {
  document.querySelectorAll('main > section:not(.hero), .case-nav, .chapter-nav, .case-footer, .artifact-dialog').forEach(node => node.remove());
}

const garmentPaths = [
  'M35 17 48 9h24l13 8 21 23-14 15-13-12v59H41V43L28 55 14 40Z',
  'M38 14 50 8h20l12 6 17 28-15 10-7-12 8 65H35l8-65-7 12-15-10Z',
  'M39 13h42l7 92H65L60 55l-5 50H32Z',
  'M38 14 51 9h18l13 5 24 27-17 14-12-13 8 63H35l8-63-12 13-17-14Z',
  'M40 18 50 8h20l10 10 23 22-14 18-14-13v60H45V45L31 58 17 40Z',
  'M32 21 48 11h24l16 10 12 23-18 8-8-12 6 64H40l6-64-8 12-18-8Z',
  'M40 12h40l5 40 18 53H17l18-53Z',
  'M38 16 50 8h20l12 8 16 30-18 8-6-12 7 63H39l7-63-6 12-18-8Z'
];
const garmentColours = ['#9daabd', '#c9d3e3', '#546b98', '#b7c6d8', '#8a9fbd', '#e3e8ee', '#6c84b2', '#cbd8bf'];
function garment(index, colour) {
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="${garmentPaths[index % garmentPaths.length]}" fill="${colour}"/><path d="M50 9c0 13 20 13 20 0M60 25v67" fill="none" stroke="#ffffff55" stroke-width="2"/></svg>`;
}

const heroArt = document.querySelector('#hero-art');
if (heroArt) {
  const cards = [
    { x: 48, y: 185, angle: -9, type: 0, colour: '#b8c9e7', delay: '-2s' },
    { x: 240, y: 54, angle: 8, type: 2, colour: '#6d88bc', delay: '-5s' },
    { x: 208, y: 455, angle: -5, type: 6, colour: '#d7dfcf', delay: '-1s' }
  ].map(({x, y, angle, type, colour, delay}) => `<g transform="translate(${x} ${y}) rotate(${angle} 75 98)"><g class="art-float" style="--delay:${delay}"><rect x="10" y="13" width="155" height="204" rx="14" fill="#050c18" opacity=".45"/><rect width="155" height="204" rx="14" fill="url(#cardFill)" stroke="#a0b9ed80"/><rect x="13" y="13" width="129" height="137" rx="7" fill="#e7edf5"/><g transform="translate(30 20) scale(.78)"><path d="${garmentPaths[type]}" fill="${colour}"/><path d="M50 9c0 13 20 13 20 0M60 25v67" fill="none" stroke="#fbfdff8a" stroke-width="2"/></g><rect x="16" y="166" width="82" height="4" rx="2" fill="#a8bfe6"/><rect x="16" y="179" width="48" height="4" rx="2" fill="#566e94"/><circle cx="132" cy="177" r="5" fill="#d9ff76"/><text x="16" y="198" fill="#728bad" font-size="7" font-family="Arial" letter-spacing="1.2">FASHION CATALOG</text></g></g>`).join('');
  const path1 = 'M190 290C350 290 370 360 525 360';
  const path2 = 'M400 160C485 160 435 298 542 298';
  const path3 = 'M365 565C445 565 452 427 552 427';
  const path4 = 'M765 350C827 350 817 251 877 251';
  const path5 = 'M741 439C808 439 778 590 855 590';
  heroArt.innerHTML = `<svg class="flow-art-svg" viewBox="0 0 1000 780" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cardFill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#28446e"/><stop offset="1" stop-color="#10203a"/></linearGradient><linearGradient id="layerFill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a5bdff"/><stop offset=".5" stop-color="#315ce5"/><stop offset="1" stop-color="#182b7b"/></linearGradient><linearGradient id="layerSide" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#3157c3"/><stop offset="1" stop-color="#14234c"/></linearGradient><radialGradient id="coreGlow"><stop stop-color="#436cff" stop-opacity=".2"/><stop offset="1" stop-color="#436cff" stop-opacity="0"/></radialGradient><linearGradient id="recordFill"><stop stop-color="#14345d"/><stop offset="1" stop-color="#0c1c33"/></linearGradient><filter id="softGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter></defs><circle cx="650" cy="370" r="290" fill="url(#coreGlow)"/><g fill="none" stroke="#6b91da33" stroke-width="1"><ellipse cx="650" cy="370" rx="220" ry="132" transform="rotate(-28 650 370)"/><ellipse cx="650" cy="370" rx="255" ry="151" transform="rotate(-28 650 370)"/><path d="M92 679H930M507 98V706" stroke-dasharray="2 9"/></g><g fill="none" stroke="#7c9fdb55" stroke-width="1.5">${[path1,path2,path3,path4,path5].map(path=>`<path d="${path}"/>`).join('')}</g><g fill="none" stroke="#9fc0ff" stroke-width="2" opacity=".7">${[path1,path2,path3,path4,path5].map(path=>`<path class="art-line-signal" d="${path}"/>`).join('')}</g>${cards}<g class="art-ring"><ellipse cx="650" cy="370" rx="183" ry="183" fill="none" stroke="#759bff33" stroke-width="1" stroke-dasharray="2 15"/><circle cx="650" cy="187" r="4" fill="#aac8ff"/></g><g class="art-ring reverse"><circle cx="650" cy="370" r="201" fill="none" stroke="#a5c6ff22" stroke-width="1"/><circle cx="650" cy="571" r="4" fill="#d9ff76"/></g><g transform="translate(0 78)" opacity=".55"><path d="M650 256 790 334 650 414 510 334Z" fill="#132c63" stroke="#6289d380"/><path d="M510 334v18l140 80 140-80v-18l-140 80Z" fill="#101e3e" stroke="#3c5c98"/></g><g transform="translate(0 32)"><path d="M650 256 790 334 650 414 510 334Z" fill="url(#layerFill)" stroke="#93b4ff"/><path d="M510 334v18l140 80 140-80v-18l-140 80Z" fill="url(#layerSide)" stroke="#6c90e3"/></g><g transform="translate(0 -19)"><path d="M650 256 790 334 650 414 510 334Z" fill="#1c3869bb" stroke="#9db9e4"/><path d="M510 334v11l140 80 140-80v-11l-140 80Z" fill="#183053" stroke="#5478b3"/><path d="M650 282 745 334 650 388 555 334Z" fill="none" stroke="#97b5ed88"/><path d="M650 304 704 334 650 365 596 334Z" fill="#d9ff76" stroke="#eaffaf"/></g><path d="M650 313v112" stroke="#d9ff76" stroke-width="2" opacity=".5"/><circle cx="650" cy="313" r="9" fill="#d9ff76" opacity=".35" filter="url(#softGlow)"/><circle class="art-pulse" cx="650" cy="313" r="5" fill="#f0ffd2"/><g transform="translate(829 153) rotate(7 75 96)"><g class="art-float" style="--delay:-3s"><rect x="7" y="9" width="151" height="196" rx="12" fill="#030a14" opacity=".5"/><rect width="151" height="196" rx="12" fill="url(#recordFill)" stroke="#7597c980"/><text x="16" y="28" font-family="Arial" font-size="9" letter-spacing="1.5" fill="#c3d6f7">PRODUCT DATA</text><path d="M16 44h118" stroke="#6b8ab244"/><g font-family="Arial" font-size="9" fill="#87a2c7"><text x="16" y="70">NAME</text><text x="16" y="108">PRICE</text><text x="16" y="146">CATEGORY</text></g><g fill="#b7cae8"><rect x="16" y="80" width="90" height="5" rx="2"/><rect x="16" y="118" width="64" height="5" rx="2"/><rect x="16" y="156" width="77" height="5" rx="2"/></g><rect x="16" y="176" width="119" height="7" rx="3" fill="#d9ff76" opacity=".8"/></g></g><g transform="translate(825 529)"><ellipse cx="54" cy="118" rx="70" ry="25" fill="#0009"/><path d="M0 23v86c0 29 108 29 108 0V23" fill="url(#layerSide)" stroke="#8ba9e0"/><ellipse cx="54" cy="23" rx="54" ry="23" fill="#728fda" stroke="#a8c2fa"/><ellipse cx="54" cy="23" rx="34" ry="13" fill="#1c3367" stroke="#abc5fa66"/><path d="M0 52c0 29 108 29 108 0M0 80c0 29 108 29 108 0" fill="none" stroke="#7f9cd699"/><circle cx="84" cy="99" r="4" fill="#d9ff76"/></g><g font-family="Arial" fill="#7692bc" letter-spacing="1.6" font-size="10"><text x="565" y="500">COLLECT / STRUCTURE / CONNECT</text><text x="59" y="120" fill="#c4d6f5">MANY SOURCES</text><text x="804" y="720">ONE DATA FLOW</text></g>${[path1,path2,path3,path4,path5].map((path,i)=>`<circle r="${i%2?3:4}" fill="${i%2?'#a8c5ff':'#d9ff76'}"><animateMotion dur="${10+i*1.7}s" begin="-${i*2.8}s" repeatCount="indefinite" path="${path}"/></circle>`).join('')}</svg>`;
}

const catalog = document.querySelector('#catalog-preview');
if (catalog) catalog.innerHTML = Array.from({length:8},(_,i)=>`<div class="catalog-item">${garment(i,garmentColours[i])}<i></i><i></i></div>`).join('');

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motionToggle = document.querySelector('#motion-toggle');
let manuallyPaused = false;
let heroVisible = true;
let decisionsVisible = true;
const decisionsSection = document.querySelector('#decisions');
function syncMotion() {
  const paused = manuallyPaused || reduced.matches || document.hidden || document.documentElement.classList.contains('cover-motion-suspended');
  // Scrolling past the hero pauses its artwork, not the visible case sections.
  document.documentElement.classList.toggle('motion-paused', paused);
  document.documentElement.classList.toggle('hero-motion-paused', paused || !heroVisible);
  decisionsSection?.classList.toggle('decision-motion-paused', paused || !decisionsVisible);
  document.querySelectorAll('.hero-art svg').forEach(svg => {
    if (paused || !heroVisible) svg.pauseAnimations?.(); else svg.unpauseAnimations?.();
  });
  if (motionToggle) {
    motionToggle.disabled = reduced.matches;
    motionToggle.setAttribute('aria-pressed',String(manuallyPaused || reduced.matches));
    motionToggle.textContent = reduced.matches ? '모션 줄임 사용 중' : manuallyPaused ? '모션 재생' : '모션 멈춤';
  }
}
motionToggle?.addEventListener('click',()=>{if(!reduced.matches){manuallyPaused=!manuallyPaused;syncMotion();}});
reduced.addEventListener('change',syncMotion);
document.addEventListener('visibilitychange',syncMotion);
window.addEventListener('yours012:cover-motion-state',syncMotion);
if ('IntersectionObserver' in window && !coverMode) {
  new IntersectionObserver(entries=>{heroVisible=entries[0].isIntersecting;syncMotion();},{rootMargin:'80px'}).observe(document.querySelector('.hero'));
  if(decisionsSection)new IntersectionObserver(entries=>{decisionsVisible=entries[0].isIntersecting;syncMotion();},{rootMargin:'80px'}).observe(decisionsSection);
}
syncMotion();

const pipelineNotes = {
  schedule:{label:'SCHEDULE',title:'반복되는 시작을, 실행의 기준으로.',text:'쇼핑몰 설정 이후 크롤링을 시작하는 스케줄과 실행의 관계. 수집 대상의 설정과 실제 페이지 처리를 구분한 원본 구조.'},
  split:{label:'PARTITION',title:'전체 페이지를, 다룰 수 있는 작업으로.',text:'원본 설계는 100페이지 단위로 수집 범위를 나눔. 쇼핑몰과 페이지 범위가 개별 수집 작업의 맥락으로 이어지는 분할 방식.'},
  run:{label:'QUEUE & COLLECT',title:'작업의 전달과 수행을, 분리해서.',text:'분할된 요청을 메시지 큐와 Lambda 수집 작업으로 연결. 대상별·페이지별 작업을 수행하고 다음 저장 단계로 전달.'},
  connect:{label:'STORE & CONNECT',title:'모은 정보를, 다음 사용 지점으로.',text:'상품 정보와 수집 수행 결과를 MySQL에 저장하고, 클라이언트 연계와 개발 피드백에 필요한 확인 지점으로 연결.'}
};
function selectPipeline(button) {
  const note=pipelineNotes[button.dataset.pipeline];
  if(!note)return;
  document.querySelectorAll('[data-pipeline]').forEach(item=>{const active=item===button;item.setAttribute('aria-selected',String(active));item.tabIndex=active?0:-1;});
  document.querySelectorAll('[data-node]').forEach(node=>node.classList.toggle('is-focused',node.dataset.node===button.dataset.pipeline));
  document.querySelector('#pipeline-label').textContent=note.label;
  document.querySelector('#pipeline-question').textContent=note.title;
  document.querySelector('#pipeline-explanation').textContent=note.text;
  document.querySelector('#pipeline-insight').setAttribute('aria-labelledby',button.id);
}
document.querySelectorAll('[data-pipeline]').forEach(button=>button.addEventListener('click',()=>selectPipeline(button)));

const workspaceNotes={
  target:{kicker:'TARGET DEFINITION',title:'어디서, 어디까지 수집할 것인가.',description:'쇼핑몰과 목록 주소의 규칙을 확인하고, 페이지 이동의 범위를 수집 작업의 입력으로 정리.',rows:[['대상 쇼핑몰','사이트별 수집 기준','설정'],['페이지 패턴','목록 URL + 페이지 변수','연결'],['수집 범위','목록의 시작부터 마지막 페이지까지','범위']]},
  list:{kicker:'LIST BOUNDARY',title:'목록의 경계를, 수집의 기준으로.',description:'반복되는 상품 목록 영역을 확인하고, 페이지마다 상품을 찾을 수 있는 범위를 정의. 상품이 없는 마지막 페이지도 함께 확인.',rows:[['목록 영역','반복되는 상품 카드의 범위','목록'],['상품 탐색','목록 안의 개별 상품 정보','대상'],['마지막 페이지','상품이 없는 페이지의 종료 판단','종료']]},
  fields:{kicker:'PRODUCT FIELDS',title:'상품의 위치는 달라도, 확인할 정보는.',description:'상품 목록 안에서 카테고리·상품명·가격을 찾고, 실제 상품 정보와 수집값을 비교해 적용 기준을 확인.',rows:[['카테고리','상품 분류의 위치와 내용','분류'],['상품명','개별 상품을 나타내는 이름','상품'],['가격','상품에 표시된 가격 정보','가격']]}
};
function selectWorkspace(button){
  const note=workspaceNotes[button.dataset.workspace];if(!note)return;
  document.querySelectorAll('[data-workspace]').forEach(item=>{const active=item===button;item.setAttribute('aria-selected',String(active));item.tabIndex=active?0:-1;});
  document.querySelector('#workspace-kicker').textContent=note.kicker;
  document.querySelector('#workspace-title').textContent=note.title;
  document.querySelector('#workspace-description').textContent=note.description;
  const board=document.querySelector('#configuration-board');
  board.replaceChildren(...note.rows.map(([label,value,tag])=>{const row=document.createElement('div');row.className='configuration-row';const a=document.createElement('span'),b=document.createElement('strong'),c=document.createElement('i');a.textContent=label;b.textContent=value;c.textContent=tag;row.append(a,b,c);return row;}));
  document.querySelector('#workspace-panel').setAttribute('aria-labelledby',button.id);
}
document.querySelectorAll('[data-workspace]').forEach(button=>button.addEventListener('click',()=>selectWorkspace(button)));
document.querySelectorAll('[role=tablist]').forEach(tablist=>tablist.addEventListener('keydown',event=>{
  const tabs=Array.from(tablist.querySelectorAll('[role=tab]'));const current=tabs.indexOf(document.activeElement);if(current<0)return;
  let next=current;
  if(event.key==='ArrowRight'||event.key==='ArrowDown')next=(current+1)%tabs.length;
  else if(event.key==='ArrowLeft'||event.key==='ArrowUp')next=(current-1+tabs.length)%tabs.length;
  else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;
  event.preventDefault();tabs[next].focus();tabs[next].click();
}));

const dialog=document.querySelector('#artifact-dialog');
document.querySelectorAll('[data-lightbox]').forEach(button=>button.addEventListener('click',()=>{
  if(!dialog)return;
  const image=document.querySelector('#artifact-image');image.src=button.dataset.lightbox;image.alt=button.querySelector('img').alt;
  dialog.showModal();
}));
dialog?.querySelector('.dialog-close')?.addEventListener('click',()=>dialog.close());
dialog?.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
document.querySelectorAll('[data-inquiry-open]').forEach(link=>link.addEventListener('click',event=>{
  if(parent===window)return;
  event.preventDefault();parent.postMessage({type:'yours012:inquiry',project:'쇼핑몰 상품 수집·자동화·데이터 파이프라인 프로젝트'},location.origin);
}));

window.addEventListener('yours012:cover-motion-state', syncMotion);
