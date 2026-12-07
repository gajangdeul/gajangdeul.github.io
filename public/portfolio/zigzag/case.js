import '../cover-motion.js';
const root = document.documentElement;
const cover = root.classList.contains('cover');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const toggle = document.querySelector('#motion-toggle');
let manuallyPaused = false;
let heroVisible = true;

function updateMotion() {
  const paused = manuallyPaused || reduced.matches || document.hidden || document.documentElement.classList.contains('cover-motion-suspended') || !heroVisible;
  root.classList.toggle('motion-paused', paused);
  root.dataset.motion = paused ? 'paused' : 'playing';
  toggle.disabled = reduced.matches;
  toggle.setAttribute('aria-pressed', String(manuallyPaused || reduced.matches));
  toggle.firstChild.textContent = reduced.matches ? '모션 줄임 사용 중 ' : manuallyPaused ? '모션 재생 ' : '모션 멈춤 ';
  document.dispatchEvent(new CustomEvent('zigzag:motion', { detail: { playing: !paused } }));
}
toggle.addEventListener('click', () => { manuallyPaused = !manuallyPaused; updateMotion(); });
reduced.addEventListener('change', updateMotion);
document.addEventListener('visibilitychange', updateMotion);
if ('IntersectionObserver' in window) {
  const heroObserver = new IntersectionObserver(entries => {
    heroVisible = entries[0].isIntersecting;
    updateMotion();
  }, { threshold: 0 });
  heroObserver.observe(document.querySelector('.hero'));
}
updateMotion();
// The cover is procedural original artwork. It has an inline SVG fallback,
// no remote image/video dependencies and no blocking asset loader.
import('./cover-art.js').catch(() => { document.querySelector('#kinetic-art').dataset.fallback = 'true'; });


const faultButtons=[...document.querySelectorAll('[data-fault]')];
faultButtons.forEach(button=>button.addEventListener('click',()=>{
 const seller=button.dataset.fault==='seller';
 faultButtons.forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));});
 document.querySelector('#fault-title').textContent=seller?'판매자 확인이 필요한 취소 요청':'비용 조건에 따른 차감 후 환불';
 document.querySelector('#fault-copy').textContent=seller?'판매자 검수 → 승인 또는 거부. 귀책 확인 후 환불 처리.':'구매자 귀책과 무료배송 해지 조건을 적용한 당시 취소 흐름.';
}));
const refundButtons=[...document.querySelectorAll('[data-refund]')];
refundButtons.forEach(button=>button.addEventListener('click',()=>{
 const deduct=button.dataset.refund==='deduct';
 refundButtons.forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));});
 document.querySelector('#refund-deduction-label').firstChild.textContent=deduct?'총 차감금액 ':'별도 동봉·송금 금액 ';
 document.querySelector('#refund-deduction').textContent=deduct?'−5,000원':'5,000원';
 document.querySelector('#refund-total').textContent=deduct?'5,000원':'10,000원';
 document.querySelector('#refund-explanation').textContent=deduct?'반품배송비·무료배송해지비를 환불금에서 차감':'카드 환불과 별도로 지불할 반품비용을 구분';
}));

if(!cover){
 const viewer=document.createElement('dialog');viewer.className='image-viewer';viewer.setAttribute('aria-label','원본 설계 이미지 확대');
 viewer.innerHTML='<div class="viewer-header"><p id="viewer-title"></p><div><button type="button" id="viewer-zoom" aria-pressed="false" aria-label="이미지 200퍼센트 확대">200%</button><button type="button" id="viewer-close" aria-label="확대 이미지 닫기">×</button></div></div><div class="viewer-body" tabindex="0" aria-label="설계 이미지 보기"><img alt=""></div>';
 document.body.append(viewer);
 const image=viewer.querySelector('img'),body=viewer.querySelector('.viewer-body'),zoom=viewer.querySelector('#viewer-zoom');let opener=null,savedOverflow='';
 document.querySelectorAll('[data-gallery]').forEach(button=>button.addEventListener('click',()=>{
  opener=button;image.src=button.dataset.gallery;image.alt=button.dataset.title||button.getAttribute('aria-label')||'원본 설계';
  viewer.querySelector('#viewer-title').textContent=image.alt;body.classList.remove('zoomed');zoom.textContent='200%';zoom.setAttribute('aria-pressed','false');zoom.setAttribute('aria-label','이미지 200퍼센트 확대');
  savedOverflow=root.style.overflow;root.style.overflow='hidden';viewer.showModal();body.scrollTo(0,0);
 }));
 zoom.addEventListener('click',()=>{const enlarged=body.classList.toggle('zoomed');zoom.textContent=enlarged?'100%':'200%';zoom.setAttribute('aria-pressed',String(enlarged));zoom.setAttribute('aria-label',enlarged?'이미지 원래 크기로 보기':'이미지 200퍼센트 확대');body.scrollTo(0,0);});
 viewer.querySelector('#viewer-close').addEventListener('click',()=>viewer.close());
 viewer.addEventListener('click',event=>{if(event.target===viewer){const r=viewer.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)viewer.close();}});
 viewer.addEventListener('close',()=>{root.style.overflow=savedOverflow;opener?.focus({preventScroll:true});});
 let drag=null;
 body.addEventListener('pointerdown',event=>{if(event.pointerType!=='mouse'||event.button!==0||!body.classList.contains('zoomed'))return;drag={x:event.clientX,y:event.clientY,left:body.scrollLeft,top:body.scrollTop};body.setPointerCapture(event.pointerId);event.preventDefault();});
 body.addEventListener('pointermove',event=>{if(drag){body.scrollLeft=drag.left-(event.clientX-drag.x);body.scrollTop=drag.top-(event.clientY-drag.y);}});
 body.addEventListener('pointerup',()=>{drag=null;});body.addEventListener('pointercancel',()=>{drag=null;});
}
if(!cover&&'IntersectionObserver'in window){
 if(!reduced.matches)root.classList.add('js-reveal');
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}}),{threshold:.06});
 document.querySelectorAll('.reveal').forEach(item=>observer.observe(item));
}
document.querySelectorAll('[data-inquiry]').forEach(link=>link.addEventListener('click',event=>{
 if(window.parent===window)return;event.preventDefault();window.parent.postMessage({type:'yours012:inquiry',project:'커머스 운영·풀필먼트 기획 프로젝트'},location.origin);
}));

window.addEventListener('yours012:cover-motion-state', updateMotion);
