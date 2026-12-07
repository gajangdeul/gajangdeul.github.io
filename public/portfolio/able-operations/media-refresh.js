// A public reconstruction of the relationship between a resource and its work.
const demo=document.querySelector('[data-ops-demo]');
if(demo){
 const spaces=[...demo.querySelectorAll('.ops-space[data-room]')];
 const scenes=[{title:'라운지 · 사용 준비',action:'예약 정보 확인',detail:'라운지 / 사용 시점과 준비 업무',name:'라운지'}, {title:'미팅룸 · 예약 확인',action:'예약 맥락 확인',detail:'미팅룸 / 공간과 사용 시간',name:'미팅룸'}, {title:'스튜디오 · 다음 일정',action:'다음 사용 준비',detail:'스튜디오 / 사용 이후의 처리',name:'스튜디오'}];
 function select(space){
  const index=Number(space.dataset.room),scene=scenes[index];if(!scene)return;
  demo.dataset.room=String(index);
  spaces.forEach(e=>e.setAttribute('aria-pressed',String(e===space)));
  demo.querySelector('.ops-task-panel h4').textContent=scene.title;
  demo.querySelector('.ops-task-panel article b').textContent=scene.action;
  demo.querySelector('.ops-task-panel article span').textContent=scene.detail;
  demo.querySelectorAll('.ops-timeline-row').forEach((row,i)=>row.classList.toggle('is-active',i===index));
  demo.querySelector('.ops-reconstruction').textContent=scene.name+' 선택 · 공간·예약·재고·주문 업무 범위를 바탕으로 재구성한 예시 화면.';
 }
 spaces.forEach(space=>{space.addEventListener('click',()=>select(space));space.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(space);}});});
}
