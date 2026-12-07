// Cover-only service demonstrations. The full case study keeps its own controls.
// These loops show relationships, never live service data or measured outcomes.
const root=document.documentElement;
const isCover=root.classList.contains('cover');
const slug=new URL('.',location.href).pathname.split('/').filter(Boolean).pop();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const q=(selector,base=document)=>base.querySelector(selector);
const qa=(selector,base=document)=>[...base.querySelectorAll(selector)];
const setText=(selector,text,base)=>{const node=q(selector,base);if(node)node.textContent=text;};
const active=(nodes,index,name='cover-step-active')=>nodes.forEach((node,i)=>node.classList.toggle(name,i===index));
const soften=node=>node?.animate?.([{opacity:.35,translate:'0 7px'},{opacity:1,translate:'0 0'}],{duration:480,easing:'ease-out'});
const setImage=(node,path)=>{if(!node)return;const next=new URL(path,location.href).href;if(node.src===next)return;node.src=next;soften(node);};

function able(hero){
 const board=q('.ops-workspace',hero),rooms=qa('.ops-space',hero),rows=qa('.ops-timeline-row',hero);
 const scenes=[['라운지 · 사용 준비','예약 정보 확인','사용 시점과 준비 업무','라운지'],['미팅룸 · 예약 확인','예약 맥락 확인','공간과 사용 시간','미팅룸'],['스튜디오 · 다음 일정','다음 사용 준비','사용 이후의 처리','스튜디오']];
 return {period:2200,count:3,update(phase){
  const data=scenes[phase];board.dataset.room=String(phase);active(rooms,phase);active(rows,phase);
  setText('.ops-task-panel h4',data[0],hero);setText('.ops-task-panel article b',data[1],hero);setText('.ops-task-panel article span',data[2],hero);
  setText('.ops-reconstruction',data[3]+' · 예약과 다음 업무를 연결하는 화면 예시',hero);
  setText('.ops-progress>p',['공간 선택 → 예약 맥락','예약 확인 → 사용 준비','다음 일정 → 처리 기록'][phase],hero);
  soften(q('.ops-task-panel',hero));
 }};
}
function ndl(hero){
 const rows=qa('.edms-doc-row',hero),paper=q('.edms-paper',hero);
 const scenes=[['운영 정책','가이드.','OPERATIONS / GUIDE','하나의 문서에서, 업무의 맥락으로.'],['프로젝트','정리 문서.','PROJECT / RECORD','작업의 결과와, 이어지는 기록.'],['관리 대상','목록.','OPERATIONS / INVENTORY','관리하는 대상과 변경의 관계.'],['업무 흐름','정의.','WORKFLOW / CONTEXT','개별 문서에서, 다음 사람의 일로.']];
 return {period:2300,count:4,update(phase){
  const data=scenes[phase];active(rows,phase,'selected');active(rows,phase);
  const title=q('h4',paper);title.replaceChildren(document.createTextNode(data[0]),document.createElement('br'),document.createTextNode(data[1]));
  setText('small',data[2],paper);setText('.edms-highlight',data[3],paper);soften(paper);
 }};
}
function snapper(hero){
 return {period:2400,count:3,update(phase){
  for(const ui of qa('[data-snap-preview]',hero)){
   const rail=q('[data-snap-rail]',ui);if(!rail)continue;
   const max=Math.max(0,rail.scrollWidth-rail.clientWidth);
   rail.scrollTo({left:max*phase/2,behavior:'smooth'});
   active(qa('[data-snap-dots]>i',ui),Math.min(phase,qa('[data-snap-dots]>i',ui).length-1),'is-current');
  }
 }};
}
function ebs(hero){
 const engineering=q('.ebs-hero-engineering',hero),copy=q('p',engineering),image=q('.ebs-learning-screen',hero);
 const steps=['전환 절차','독립 검증','개발자 확인'];
 copy.replaceChildren(...steps.flatMap((text,i)=>{
  const node=document.createElement('b');node.textContent=text;node.className='cover-ebs-step';
  if(!i)return[node];const plus=document.createElement('span');plus.textContent='＋';return[plus,node];
 }));
 return {period:2400,count:3,update(phase){
  active(qa('.cover-ebs-step',engineering),phase);engineering.dataset.coverPhase=String(phase);
  setImage(image,phase===1?'./assets/ebsi-search-ui.webp':'./assets/ebsi-learning-ui.webp');
  image.alt=phase===1?'EBSi 공식 가이드 강좌 검색 화면':'EBSi 공식 가이드 나의 학습방 화면';
 }};
}
function gs(hero){
 const nodes=qa('.gs-node',hero);
 return {period:2400,count:3,update(phase){
  active(nodes,phase);active(nodes,phase,'gs-node-active');
  setImage(q('.gs-app-one img',hero),'./assets/gs-shop-app-'+[1,3,4][phase]+'.webp');
  setImage(q('.gs-app-two img',hero),'./assets/gs-shop-app-'+[2,4,1][phase]+'.webp');
 }};
}
function sk(hero){
 const chip=q('.gifticon-connection-chip',hero);
 return {period:2400,count:3,update(phase){
  setImage(q('.gifticon-device-home img',hero),'./assets/gifticon-'+['home','themes','gifts'][phase]+'.webp');
  active(qa('.gifticon-device',hero),phase===1?1:0);
  setText('b',['선물을 고르는 순간.','마음을 담는 순간.','서비스로 이어지는 순간.'][phase],chip);soften(chip);
 }};
}
function naver(hero){
 const rows=qa('.sports-card-row',hero);
 return {period:2200,count:3,update(phase){
  active(rows,phase);hero.style.setProperty('--cover-sports-progress',((phase+1)/3*100)+'%');
  const chip=q('.sports-live-chip>div',hero);
  if(chip){
   const small=document.createElement('small');small.textContent=['현재 경기의 맥락.','장면에서 콘텐츠로.','뉴스에서 이용자의 의견으로.'][phase];
   chip.replaceChildren(document.createTextNode(['같은 순간을, 함께.','경기를 읽는 다른 시선.','이어지는 이야기.'][phase]),small);
  }
  // The historical 2:0 result is deliberately unchanged.
 }};
}
function kamo(hero){
 const screen=q('.play-device .brainup-device-screen',hero),cursor=document.createElement('i');
 cursor.className='cover-game-focus';cursor.setAttribute('aria-hidden','true');screen.append(cursor);
 const focus=[[31,64],[49,64],[67,64],[31,74]];
 return {period:1900,count:4,update(phase){
  active(qa('.brainup-device',hero),phase===0?0:1);
  cursor.style.left=focus[phase][0]+'%';cursor.style.top=focus[phase][1]+'%';
  hero.dataset.gameStep=String(phase);
 }};
}
function payment(hero){
 const rows=qa('.pay-table-row',hero),status=q('.pay-table-row>b',hero);
 return {period:2200,count:3,update(phase){
  active(rows,phase);status.className=phase===2?'paid':'pending';
  const dot=document.createElement('i');status.replaceChildren(dot,document.createTextNode(['요청','대기','승인'][phase]));
  const caption=q('.pay-board-heading>span',hero);if(caption){const signal=document.createElement('i');caption.replaceChildren(signal,document.createTextNode(['요청 확인 · 화면 예시','처리 대기 · 화면 예시','결과 확인 · 화면 예시'][phase]));}
  active(qa('.pay-range>*',hero),phase);
 }};
}
const plans={'able-operations':able,'ndl-edms':ndl,'snapper':snapper,'ebs-modernization':ebs,'gs-home-shopping':gs,'sk-platforms':sk,'naver-media':naver,'kamo-games':kamo,'on-vacation':payment};

function mount(){
 if(!isCover)return;
 const hero=q('.hero,.immersive-hero');if(!hero)return;
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./cover-motion.css',import.meta.url).href;document.head.append(css);
 root.dataset.coverMotion=slug;
 const plan=plans[slug]?.(hero)||{period:2400,count:1,update(){}};
 let timer=0,phase=0,parentActive=true,inView=true,running=null,destroyed=false;
 plan.update(0);hero.dataset.coverStep='0';
 function allowed(){const toggle=q('[data-motion-toggle],#motion-toggle');return parentActive&&inView&&!document.hidden&&!reduced.matches&&toggle?.getAttribute('aria-pressed')!=='true';}
 function schedule(){
  clearTimeout(timer);timer=0;if(!running||destroyed||plan.count<2)return;
  timer=setTimeout(()=>{if(running&&!destroyed){phase=(phase+1)%plan.count;plan.update(phase);hero.dataset.coverStep=String(phase);}schedule();},plan.period);
 }
 function sync(){
  const next=allowed();if(next===running)return;running=next;
  root.classList.toggle('cover-motion-suspended',!running);root.dataset.coverMotionActive=String(running);
  qa('svg',hero).forEach(svg=>{if(running)svg.unpauseAnimations?.();else svg.pauseAnimations?.();});
  window.dispatchEvent(new CustomEvent('yours012:cover-motion-state',{detail:{active:running}}));
  if(!running){for(const animation of document.getAnimations())if(animation.effect?.target?.closest?.('.hero,.immersive-hero'))animation.pause();}
  else {for(const animation of document.getAnimations())if(animation.playState==='paused'&&animation.effect?.target?.closest?.('.hero,.immersive-hero'))animation.play();}
  schedule();
 }
 function message(event){
  if(event.source!==parent||event.origin!==location.origin||event.data?.type!=='yours012:cover-motion'||typeof event.data.active!=='boolean')return;
  parentActive=event.data.active;sync();
 }
 const observer=new MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:['class']});
 const toggle=q('[data-motion-toggle],#motion-toggle');if(toggle)observer.observe(toggle,{attributes:true,attributeFilter:['aria-pressed']});
 const intersection='IntersectionObserver'in window?new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sync();},{threshold:0}):null;intersection?.observe(hero);
 window.addEventListener('message',message);document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
 window.addEventListener('pagehide',()=>{destroyed=true;clearTimeout(timer);observer.disconnect();intersection?.disconnect();window.removeEventListener('message',message);document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync);},{once:true});
 sync();
}
mount();
