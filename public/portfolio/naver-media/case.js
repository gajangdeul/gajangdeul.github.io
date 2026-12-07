import '../cover-motion.js';
import './case-runtime.js';
const variants={normal:['경기 진행 이벤트','현재 장면 갱신','읽던 맥락 유지'],delayed:['응답 대기','기존 정보 유지','상태 확인 안내'],reconnect:['연결 다시 확인','최신 상태 확인','이후 흐름 이어가기']};
document.querySelectorAll('[data-scenario]').forEach(button=>button.addEventListener('click',()=>{const values=variants[button.dataset.scenario];document.querySelectorAll('[data-scenario]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));document.querySelectorAll('[data-event]').forEach((el,i)=>{el.textContent=values[i];});document.querySelector('.signal-lab').dataset.mode=button.dataset.scenario;}));
