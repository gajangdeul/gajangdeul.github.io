import '../cover-motion.js';
import './art-motion.js';

const params=new URLSearchParams(location.search);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let userPaused=false;
function syncMotion(){const paused=userPaused||reduced.matches;document.documentElement.classList.toggle('motion-paused',paused);document.querySelectorAll('svg').forEach(svg=>{if(paused)svg.pauseAnimations?.();else svg.unpauseAnimations?.();});const toggle=document.querySelector('[data-motion-toggle]');if(toggle){toggle.setAttribute('aria-pressed',String(paused));toggle.disabled=reduced.matches;toggle.textContent=reduced.matches?'모션 줄이기 적용':paused?'모션 재생 ▷':'모션 멈춤 Ⅱ';}}
syncMotion();reduced.addEventListener('change',syncMotion);
document.querySelector('[data-motion-toggle]')?.addEventListener('click',()=>{userPaused=!userPaused;syncMotion();});
document.querySelectorAll('[data-tabs]').forEach(group=>{const tabs=[...group.querySelectorAll('[role=tab]')];function select(tab){tabs.forEach(button=>{const selected=button===tab;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;const panel=document.getElementById(button.getAttribute('aria-controls'));if(panel)panel.hidden=!selected;});}tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>select(tab));tab.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const target=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;select(tabs[target]);tabs[target].focus();});});});
document.querySelectorAll('[data-inquiry-open]').forEach(link=>link.addEventListener('click',event=>{if(parent===window)return;event.preventDefault();parent.postMessage({type:'yours012:inquiry',project:link.dataset.inquiryOpen||document.title},location.origin);}));
document.fonts.ready.then(()=>{document.documentElement.dataset.exportReady='true';});

