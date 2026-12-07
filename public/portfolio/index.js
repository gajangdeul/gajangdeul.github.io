import '../portfolio-overlay.js';

const previews=[...document.querySelectorAll('.preview')];
function fitPreview(el){el.style.setProperty('--preview-scale',String(el.clientWidth/1600));}
const resize=new ResizeObserver(entries=>entries.forEach(({target})=>fitPreview(target)));
previews.forEach(el=>{fitPreview(el);resize.observe(el);});

// Keep a large case collection from running fifteen cover animations at once.
// A static title remains in every card while its two nearest visible covers load.
const visible=new Map();
let detailOpen=false;
function syncPreviews(){
  const active=document.hidden||detailOpen?[]:[...visible].filter(([el,ratio])=>ratio>0&&!el.closest('[hidden]')).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([el])=>el);
  previews.forEach(el=>{
    const frame=el.querySelector('iframe');
    if(active.includes(el)){
      if(!frame.getAttribute('src')) frame.src=frame.dataset.src;
    }else if(frame.hasAttribute('src')){
      frame.removeAttribute('src');
      el.classList.remove('is-ready');
    }
  });
}
previews.forEach(el=>el.querySelector('iframe').addEventListener('load',()=>{
  if(el.querySelector('iframe').hasAttribute('src'))el.classList.add('is-ready');
}));
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>visible.set(entry.target,entry.isIntersecting?entry.intersectionRatio:0));
    syncPreviews();
  },{threshold:[0,.15,.5,.85,1]});
  previews.forEach(el=>observer.observe(el));
}else previews.slice(0,2).forEach(el=>visible.set(el,1));
document.addEventListener('visibilitychange',syncPreviews);
window.addEventListener('yours012:portfoliooverlaychange',event=>{detailOpen=Boolean(event.detail?.open);syncPreviews();});
const filters=[...document.querySelectorAll('[data-filter]')];
const cards=[...document.querySelectorAll('.project-card')];
const count=document.querySelector('[data-project-count]');
filters.forEach(button=>button.addEventListener('click',()=>{
  const value=button.dataset.filter;
  filters.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  cards.forEach(card=>{card.hidden=value!=='all'&&!card.dataset.contributors.split(' ').includes(value);});
  if(count)count.textContent=String(cards.filter(card=>!card.hidden).length).padStart(2,'0')+' PROJECTS';
  syncPreviews();
}));
syncPreviews();
