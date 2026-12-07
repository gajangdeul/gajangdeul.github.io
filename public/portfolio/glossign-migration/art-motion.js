// Decorative, synthetic workflow states. No service calls or production data.
const boards=[...document.querySelectorAll('.migration-studio,.payment-dashboard,.contract-studio')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const visible=new Set();
let timer=0;
let step=0;
function update(board,phase){
  const mode=board.classList.contains('payment-dashboard')?'payment':board.classList.contains('contract-studio')?'contract':'migration';
  const index=phase%(mode==='payment'?3:4);
  board.dataset.phase=String(index);
  if(mode==='migration'){
    const status=board.querySelector('.terminal-current');
    if(status){
      const labels=['변경 대상과 의존성 확인','전환 코드의 빌드 · 테스트 재실행','독립 검증 결과 대조','개발자가 최종 변경분 확인'];
      status.replaceChildren();
      const icon=document.createElement('em');icon.textContent='↳';
      const cursor=document.createElement('span');cursor.textContent='_';
      status.append(icon,document.createTextNode(' '+labels[index]),cursor);
    }
  }else if(mode==='payment'){
    const detail=board.querySelector('.pay-followup-card>b');
    if(detail)detail.textContent=['요청의 대상부터, 분명하게.','처리 결과와 거래를, 같은 맥락으로.','후속 확인을, 다음 행동의 근거로.'][index];
  }else{
    const result=board.querySelector('.node-result');
    if(result){
      const icon=document.createElement('i');icon.textContent='✓';
      result.replaceChildren(icon,document.createTextNode(['호출 기록 확인','전환할 계층의 근거','타입 · 필드 · 값 대조','Snapshot 검증 연결'][index]));
    }
  }
}
function canAnimate(){return !document.hidden&&!reduced.matches&&!document.documentElement.classList.contains('motion-paused')&&!document.documentElement.classList.contains('cover-motion-suspended')&&visible.size>0;}
function schedule(){
  clearTimeout(timer);timer=0;
  if(!canAnimate())return;
  timer=setTimeout(()=>{if(canAnimate()){step++;visible.forEach(board=>update(board,step));}schedule();},3200);
}
boards.forEach(board=>update(board,0));
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      entry.target.classList.toggle('art-outside',!entry.isIntersecting);
      if(entry.isIntersecting)visible.add(entry.target);else visible.delete(entry.target);
    });
    schedule();
  },{rootMargin:'80px'});
  boards.forEach(board=>observer.observe(board));
}else boards.forEach(board=>visible.add(board));
new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',schedule);
reduced.addEventListener('change',schedule);
window.addEventListener('pagehide',()=>clearTimeout(timer));
window.addEventListener('pageshow',schedule);
schedule();
