// Public example records only. Selecting a document reveals its reading context.
const demo=document.querySelector('[data-doc-demo]');
const examples=[
  {title:'운영 정책<br>가이드.',category:'OPERATIONS / GUIDE',copy:'하나의 문서가 업무의 맥락과 함께<br>다음 사람에게 이어지도록.',focus:'문서의 내용에서,<br>필요한 맥락으로.'},
  {title:'프로젝트<br>정리 문서.',category:'PROJECT / RECORD',copy:'작업의 결과와 관련된 기록을<br>하나의 문서에서 이어서 확인.',focus:'프로젝트 기록을,<br>관련 업무와 함께.'},
  {title:'관리 대상<br>목록.',category:'OPERATIONS / INVENTORY',copy:'관리하는 대상과 변경의 맥락을<br>같은 정보 안에서 확인.',focus:'찾은 항목에서,<br>이어지는 기록으로.'},
  {title:'업무 흐름<br>정의.',category:'WORKFLOW / CONTEXT',copy:'처리할 일과 연결된 문서의 관계를<br>공유할 수 있는 구조로.',focus:'개별 문서에서,<br>전체 맥락으로.'}
];
if(demo){
 const rows=[...demo.querySelectorAll('[data-doc]')];
 function select(row){
  const data=examples[Number(row.dataset.doc)];if(!data)return;
  rows.forEach(e=>{const on=e===row;e.classList.toggle('selected',on);e.setAttribute('aria-pressed',String(on));});
  const paper=demo.querySelector('.edms-paper');
  paper.querySelector('h4').innerHTML=data.title;
  paper.querySelector('small').textContent=data.category;
  paper.querySelector('p').innerHTML=data.copy;
  paper.querySelector('.edms-highlight').innerHTML=data.focus;
 }
 rows.forEach(row=>{row.addEventListener('click',()=>select(row));row.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(row);}});});
}
