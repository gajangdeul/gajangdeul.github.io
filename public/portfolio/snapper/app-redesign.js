const photos=[
  {
    "file": "redesign-natural-moment.webp",
    "title": "자연스럽게 남기는 우리의 순간",
    "kind": "커플·웨딩",
    "tag": "outdoor",
    "space": "outdoor",
    "meta": "야외 · 자연광 · 사진 촬영",
    "label": "야외 스냅"
  },
  {
    "file": "snaaaper-service-photo.webp",
    "title": "빛으로 채우는 특별한 하루",
    "kind": "웨딩",
    "tag": "wedding",
    "space": "indoor",
    "meta": "실내 · 웨딩 · 사진 촬영",
    "label": "웨딩 스냅"
  },
  {
    "file": "redesign-outdoor-story.webp",
    "title": "걷고, 웃고, 함께하는 이야기",
    "kind": "커플·웨딩",
    "tag": "outdoor",
    "space": "outdoor",
    "meta": "야외 · 커플 · 사진 촬영",
    "label": "커플 스냅"
  },
  {
    "file": "redesign-family-moment.webp",
    "title": "처음 만나는 소중한 표정",
    "kind": "아기·가족",
    "tag": "family",
    "space": "outdoor",
    "meta": "아기 · 가족 · 사진 촬영",
    "label": "가족 스냅"
  },
  {
    "file": "redesign-couple-ceremony.webp",
    "title": "오래 기억하고 싶은 장면",
    "kind": "웨딩",
    "tag": "wedding",
    "space": "indoor",
    "meta": "예식 · 빛 · 사진 촬영",
    "label": "본식 스냅"
  },
  {
    "file": "redesign-family-snapshot.webp",
    "title": "익숙한 곳에서 새로운 한 컷",
    "kind": "커플·웨딩",
    "tag": "outdoor",
    "space": "outdoor",
    "meta": "도심 · 야외 · 사진 촬영",
    "label": "도심 스냅"
  }
];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const favourites=new Set();
const uis=[...document.querySelectorAll('[data-snap-ui]')];
const states=new Map();
let lastPhotoTrigger=null;
let detailIndex=0;
let suppressPhotoClickUntil=0;
const dialog=document.querySelector('.snap-photo-dialog');
const asset=photo=>'./assets/'+photo.file;
function showDetail(index,trigger){
 if(!dialog||!photos[index])return;
 detailIndex=index;lastPhotoTrigger=trigger||lastPhotoTrigger;
 const photo=photos[index];
 dialog.querySelector('img').src=asset(photo);
 dialog.querySelector('img').alt='스냅퍼 공개 촬영 사진: '+photo.label;
 dialog.querySelector('h3').textContent=photo.title;
 dialog.querySelector('.snap-dialog-caption').textContent='공개 촬영 사진 · 포트폴리오용 사진 탐색 예시 · '+photo.label;
 if(!dialog.open)dialog.showModal();
}
function visibleCards(ui){return [...ui.querySelectorAll('[data-snap-card]')].filter(card=>!card.hidden);}
function updateRail(ui){
 const rail=ui.querySelector('[data-snap-rail]'),cards=visibleCards(ui);
 const max=Math.max(0,rail.scrollWidth-rail.clientWidth);
 ui.querySelector('[data-snap-prev]').disabled=rail.scrollLeft<=2||cards.length<2;
 ui.querySelector('[data-snap-next]').disabled=rail.scrollLeft>=max-2||cards.length<2;
 let nearest=0;
 if(cards.length){
  const start=cards[0].offsetLeft;
  let distance=Infinity;
  cards.forEach((card,i)=>{const d=Math.abs(card.offsetLeft-start-rail.scrollLeft);if(d<distance){distance=d;nearest=i;}});
 }
 const dots=[...ui.querySelectorAll('[data-snap-dots]>i')];
 dots.forEach((dot,i)=>{dot.hidden=i>=cards.length;dot.classList.toggle('is-current',i===nearest);});
}
function moveRail(ui,direction,end=false){
 const rail=ui.querySelector('[data-snap-rail]'),cards=visibleCards(ui);if(!cards.length)return;
 const start=cards[0].offsetLeft;
 let index=0,min=Infinity;
 cards.forEach((card,i)=>{const d=Math.abs(card.offsetLeft-start-rail.scrollLeft);if(d<min){min=d;index=i;}});
 const target=end?(direction>0?rail.scrollWidth:0):cards[Math.max(0,Math.min(cards.length-1,index+direction))].offsetLeft-start;
 rail.scrollTo({left:target,behavior:reduced.matches?'auto':'smooth'});
}
function syncUI(ui,reset=false){
 const state=states.get(ui);let count=0;
 ui.querySelectorAll('[data-snap-card]').forEach(card=>{
  const n=Number(card.dataset.snapCard);
  const on=(state.category==='all'||card.dataset.category===state.category)&&(state.place==='all'||card.dataset.space===state.place)&&(!state.saved||favourites.has(n));
  card.hidden=!on;if(on)count++;
 });
 ui.querySelectorAll('[data-snap-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.snapFilter===state.category)));
 ui.querySelectorAll('[data-snap-save]').forEach(button=>{
  const n=Number(button.dataset.snapSave),saved=favourites.has(n);button.setAttribute('aria-pressed',String(saved));button.setAttribute('aria-label',photos[n].title+(saved?' 찜 해제':' 찜하기'));
 });
 const savedButton=ui.querySelector('[data-snap-saved-filter]');if(savedButton)savedButton.setAttribute('aria-pressed',String(state.saved));
 ui.querySelectorAll('[data-snap-save-count]').forEach(e=>e.textContent=String(favourites.size));
 const inspiration=ui.querySelector('[data-snap-inspiration]');if(inspiration)inspiration.hidden=state.saved;
 const status=ui.querySelector('[data-snap-results]');
 status.textContent=state.saved?(count?'찜한 사진 '+count+'개를 모아봤어요.':'마음에 드는 사진의 하트를 눌러보세요.'):state.category==='all'&&state.place==='all'?'사진 속에서, 마음에 드는 순간을 찾아보세요.':count?'선택한 조건의 사진 '+count+'개 · 화면 예시':'이 조건의 사진이 없어요. 다른 촬영 조건을 골라보세요.';
 if(reset)ui.querySelector('[data-snap-rail]').scrollTo({left:0,behavior:'auto'});
 requestAnimationFrame(()=>updateRail(ui));
}
uis.forEach(ui=>{
 states.set(ui,{category:'all',place:'all',saved:false});
 const rail=ui.querySelector('[data-snap-rail]');
 ui.querySelector('[data-snap-prev]').addEventListener('click',()=>moveRail(ui,-1));
 ui.querySelector('[data-snap-next]').addEventListener('click',()=>moveRail(ui,1));
 rail.addEventListener('scroll',()=>updateRail(ui),{passive:true});
 rail.addEventListener('keydown',event=>{
  if(event.target!==rail)return;
  if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();moveRail(ui,event.key==='ArrowLeft'||event.key==='Home'?-1:1,event.key==='Home'||event.key==='End');}
 });
 let pointer=null;
 rail.addEventListener('pointerdown',event=>{pointer={x:event.clientX,y:event.clientY};},{passive:true});
 rail.addEventListener('pointermove',event=>{if(pointer&&Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>10)suppressPhotoClickUntil=performance.now()+500;},{passive:true});
 rail.addEventListener('pointerup',()=>{pointer=null;},{passive:true});
 rail.addEventListener('pointercancel',()=>{pointer=null;suppressPhotoClickUntil=performance.now()+350;},{passive:true});
 ui.querySelectorAll('[data-snap-filter]').forEach(button=>button.addEventListener('click',()=>{
  const state=states.get(ui);state.category=button.dataset.snapFilter;state.saved=false;ui.querySelector('select[name=kind]').value=state.category;syncUI(ui,true);
 }));
 ui.querySelector('[data-snap-search]').addEventListener('submit',event=>{
  event.preventDefault();const state=states.get(ui);state.category=ui.querySelector('select[name=kind]').value;state.place=ui.querySelector('select[name=place]').value;state.saved=false;syncUI(ui,true);
 });
 ui.querySelectorAll('[data-snap-save]').forEach(button=>button.addEventListener('click',event=>{
  event.stopPropagation();const n=Number(button.dataset.snapSave);if(favourites.has(n))favourites.delete(n);else favourites.add(n);uis.forEach(other=>syncUI(other));
 }));
 ui.querySelector('[data-snap-saved-filter]')?.addEventListener('click',()=>{const state=states.get(ui);state.saved=!state.saved;syncUI(ui,true);});
 new ResizeObserver(()=>updateRail(ui)).observe(rail);
 syncUI(ui);
});
// The lower photo list shares the existing detail viewer, while its scroll is independent.
document.querySelectorAll('[data-snap-inspiration-rail]').forEach(rail=>{
 let pointer=null;
 rail.addEventListener('pointerdown',event=>{pointer={x:event.clientX,y:event.clientY};},{passive:true});
 rail.addEventListener('pointermove',event=>{if(pointer&&Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>10)suppressPhotoClickUntil=performance.now()+500;},{passive:true});
 rail.addEventListener('pointerup',()=>{pointer=null;},{passive:true});
 rail.addEventListener('pointercancel',()=>{pointer=null;suppressPhotoClickUntil=performance.now()+350;},{passive:true});
 rail.addEventListener('keydown',event=>{
  if(event.target!==rail||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();
  const next=event.key==='Home'?0:event.key==='End'?rail.scrollWidth:rail.scrollLeft+(event.key==='ArrowLeft'?-1:1)*rail.clientWidth*.68;
  rail.scrollTo({left:next,behavior:reduced.matches?'auto':'smooth'});
 });
});
document.querySelectorAll('[data-snap-open]').forEach(button=>button.addEventListener('click',()=>{
 if(performance.now()<suppressPhotoClickUntil||button.closest('[data-snap-preview]'))return;
 showDetail(Number(button.dataset.snapOpen),button);
}));
dialog?.querySelector('[data-snap-dialog-close]').addEventListener('click',()=>dialog.close());
dialog?.querySelector('[data-snap-dialog-prev]').addEventListener('click',()=>showDetail((detailIndex-1+photos.length)%photos.length));
dialog?.querySelector('[data-snap-dialog-next]').addEventListener('click',()=>showDetail((detailIndex+1)%photos.length));
dialog?.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();showDetail((detailIndex+(event.key==='ArrowLeft'?-1:1)+photos.length)%photos.length);}});
dialog?.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
dialog?.addEventListener('close',()=>lastPhotoTrigger?.focus({preventScroll:true}));
const compare=document.querySelector('[data-snap-comparison]');
if(compare){
 const tabs=[...compare.querySelectorAll('[data-snap-compare]')];
 function select(tab){tabs.forEach(button=>{const on=button===tab;button.setAttribute('aria-selected',String(on));button.tabIndex=on?0:-1;});compare.querySelectorAll('[data-snap-comparison-panel]').forEach(panel=>panel.hidden=panel.dataset.snapComparisonPanel!==tab.dataset.snapCompare);uis.forEach(ui=>updateRail(ui));}
 tabs.forEach((tab,i)=>{tab.addEventListener('click',()=>select(tab));tab.addEventListener('keydown',event=>{const n=event.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:event.key==='ArrowRight'?(i+1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:-1;if(n>=0){event.preventDefault();select(tabs[n]);tabs[n].focus();}});});
}
let heroVisible=true;
const hero=document.querySelector('.hero');
if(hero&&'IntersectionObserver'in window)new IntersectionObserver(entries=>{heroVisible=entries[0].isIntersecting;},{rootMargin:'100px'}).observe(hero);
// Only preview canvases move automatically. Cover mode already has a shared 2.4s driver.
// Interactive examples stay under the visitor's control.
const PREVIEW_AUTOPLAY_MS=2400;
setInterval(()=>{
 if(document.documentElement.classList.contains('cover')||document.hidden||reduced.matches||!heroVisible||document.documentElement.classList.contains('motion-paused'))return;
 uis.filter(ui=>ui.hasAttribute('data-snap-preview')).forEach(ui=>{const rail=ui.querySelector('[data-snap-rail]');const max=rail.scrollWidth-rail.clientWidth;if(max<2)return;if(rail.scrollLeft>=max-2)rail.scrollTo({left:0,behavior:'smooth'});else moveRail(ui,1);});
},PREVIEW_AUTOPLAY_MS);
