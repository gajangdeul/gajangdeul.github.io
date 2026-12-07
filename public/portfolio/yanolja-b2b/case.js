import '../cover-motion.js';
import { initOriginalScreensRedesign } from './original-screens-redesign.js';
const root = document.documentElement;
const isCover = root.classList.contains('cover');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const toggle = document.querySelector('#motion-toggle');
let manuallyPaused = false;
let heroVisible = true;
let frame = 0;
let lastFrame = 0;
let elapsed = 0;
const canvas = document.querySelector('#network-globe');
const context = canvas?.getContext('2d');
let width = 0;
let height = 0;

function stopped() { return manuallyPaused || reducedMotion.matches || document.hidden || !heroVisible || root.classList.contains('cover-motion-suspended'); }
function updateMotion() {
  root.classList.toggle('motion-paused', manuallyPaused || reducedMotion.matches || document.hidden);
  toggle.disabled = reducedMotion.matches;
  toggle.innerHTML = reducedMotion.matches ? '모션 줄임 사용 중' : manuallyPaused ? '모션 재생 <span>▶</span>' : '모션 멈춤 <span>Ⅱ</span>';
  toggle.setAttribute('aria-pressed', String(manuallyPaused || reducedMotion.matches));
  cancelAnimationFrame(frame);
  lastFrame = 0;
  if (!stopped()) frame = requestAnimationFrame(animate);
  else drawGlobe(elapsed);
}
toggle.addEventListener('click', () => { manuallyPaused = !manuallyPaused; updateMotion(); });
reducedMotion.addEventListener('change', updateMotion);
document.addEventListener('visibilitychange', updateMotion);

function resize() {
  if (!canvas || !context) return;
  const rect = canvas.getBoundingClientRect();
  width = rect.width; height = rect.height;
  const pixelRatio = Math.min(devicePixelRatio || 1, 1.6);
  canvas.width = Math.max(1, Math.round(width * pixelRatio));
  canvas.height = Math.max(1, Math.round(height * pixelRatio));
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawGlobe(elapsed);
}

function sphere(lat, lon, radius = 1) {
  const a = lat * Math.PI / 180, b = lon * Math.PI / 180;
  return [Math.cos(a) * Math.sin(b) * radius, -Math.sin(a) * radius, Math.cos(a) * Math.cos(b) * radius];
}
function project(point, angle, radius, cx, cy) {
  const [x, y, z] = point;
  const rx = x * Math.cos(angle) + z * Math.sin(angle);
  const rz = -x * Math.sin(angle) + z * Math.cos(angle);
  const tilt = .19;
  return [cx + rx * radius, cy + (y * Math.cos(tilt) - rz * Math.sin(tilt)) * radius, y * Math.sin(tilt) + rz * Math.cos(tilt)];
}
function drawCurve(points, angle, radius, cx, cy, color, weight = .6, frontOnly = false) {
  context.beginPath(); let drawing = false;
  for (const point of points) {
    const p = project(point, angle, radius, cx, cy);
    if (frontOnly && p[2] < 0) { drawing = false; continue; }
    if (!drawing) context.moveTo(p[0], p[1]); else context.lineTo(p[0], p[1]);
    drawing = true;
  }
  context.strokeStyle = color; context.lineWidth = weight; context.stroke();
}
const latitudeLines = [], longitudeLines = [];
for (let lat = -70; lat <= 70; lat += 14) {
  const points = []; for (let lon = -180; lon <= 180; lon += 3) points.push(sphere(lat, lon));
  latitudeLines.push(points);
}
for (let lon = -180; lon < 180; lon += 15) {
  const points = []; for (let lat = -89; lat <= 89; lat += 3) points.push(sphere(lat, lon));
  longitudeLines.push(points);
}
// Abstract point clusters evoke a global marketplace; they are visual artwork, not a service coverage map.
const clusters = [[35,115,33,35],[14,103,16,12],[-23,135,15,19],[48,15,15,29],[10,22,37,22],[45,-105,26,43],[-17,-62,32,20]];
const surfaceDots = [];
for (let lat = -65; lat < 78; lat += 3.8) for (let lon = -175; lon < 180; lon += 4.2) {
  if (clusters.some(([a,b,c,d]) => ((lat-a)/c)**2 + ((lon-b)/d)**2 < 1)) surfaceDots.push(sphere(lat, lon));
}
const routeAnchors = [[37,127],[35,139],[25,121],[14,101],[-8,115],[48,10]];
const routes = routeAnchors.slice(1).map((p, i) => {
  const from = sphere(...routeAnchors[0]); const to = sphere(...p); const points = [];
  for (let n = 0; n <= 80; n++) {
    const t = n / 80, a = from.map((v,j) => v * (1-t) + to[j] * t);
    const length = Math.hypot(...a); const r = 1 + Math.sin(t * Math.PI) * (.21 + i * .035);
    points.push(a.map(v => v / length * r));
  }
  return points;
});
function drawGlobe(time) {
  if (!context || !width || !height) return;
  context.clearRect(0,0,width,height);
  const r = Math.min(width * .43, height * .43), cx = width * .49, cy = height * .48;
  const angle = -1.12 + time * .000045;
  const glow = context.createRadialGradient(cx-r*.23, cy-r*.28, 0, cx, cy, r*1.35);
  glow.addColorStop(0,'#a4b9ff20'); glow.addColorStop(.55,'#b6c6ff08'); glow.addColorStop(1,'#1439f100');
  context.fillStyle = glow; context.fillRect(0,0,width,height);
  for (const points of [...latitudeLines, ...longitudeLines]) drawCurve(points, angle, r, cx, cy, '#bcd0ff20', .55);
  for (const points of [...latitudeLines, ...longitudeLines]) drawCurve(points, angle, r, cx, cy, '#e0e9ff50', .6, true);
  context.beginPath(); context.arc(cx,cy,r,0,Math.PI*2); context.strokeStyle='#d4e1ff80';context.lineWidth=.8;context.stroke();
  for (const point of surfaceDots) {
    const p = project(point, angle, r, cx, cy); if (p[2] < .03) continue;
    context.beginPath(); context.arc(p[0],p[1], .65 + p[2] * .75,0,Math.PI*2);
    context.fillStyle=`rgba(220,235,255,${.22+p[2]*.46})`; context.fill();
  }
  context.save();context.translate(cx,cy);context.rotate(-.42);context.beginPath();context.ellipse(0,0,r*1.26,r*.38,0,0,Math.PI*2);context.strokeStyle='#c8f5788c';context.lineWidth=1;context.stroke();context.restore();
  routes.forEach((points,i) => {
    drawCurve(points, angle, r, cx, cy, i%2 ? '#d9e9ff66' : '#d1fa8ba3', 1, true);
    const index=Math.floor(((time*.00013 + i*.19)%1)*(points.length-1));
    const p=project(points[index],angle,r,cx,cy); if(p[2]<0)return;
    context.beginPath();context.arc(p[0],p[1],2.3,0,Math.PI*2);context.fillStyle='#d7ff9c';context.shadowColor='#d7ff9c';context.shadowBlur=11;context.fill();context.shadowBlur=0;
  });
  for (const coordinates of routeAnchors) {
    const p=project(sphere(...coordinates),angle,r,cx,cy);if(p[2]<0)continue;
    context.beginPath();context.arc(p[0],p[1],4.2,0,Math.PI*2);context.fillStyle='#c8f578';context.fill();
    context.beginPath();context.arc(p[0],p[1],9,0,Math.PI*2);context.strokeStyle='#c8f57865';context.lineWidth=1;context.stroke();
  }
}
function animate(timestamp) {
  if (stopped()) return;
  if (!lastFrame || timestamp-lastFrame >= 32) {
    if(lastFrame)elapsed += Math.min(timestamp-lastFrame,70);
    lastFrame=timestamp;drawGlobe(elapsed);
  }
  frame=requestAnimationFrame(animate);
}
new ResizeObserver(resize).observe(canvas);
if ('IntersectionObserver' in window) new IntersectionObserver(entries => { heroVisible=entries[0].isIntersecting;updateMotion(); },{rootMargin:'100px'}).observe(document.querySelector('.hero'));
resize(); updateMotion();

const workflowData = {
  product: {
    title:'상품을 판매 가능한 상태로.', table:'상태별 상품 목록', steps:['정보 입력','상품 검수','채널 게시','판매'], current:1,
    insight:'검수 결과와 보완할 항목을 함께 표시. 승인과 수정 요청의 경로를 분리해 다음 작업의 혼동 방지.',
    rows:[['타이베이 도심 워킹투어','검수 대기','정보 검토','운영','blue'],['오사카 전망대 입장권','수정 요청','이용 조건 보완','셀러','amber'],['발리 선셋 투어','검수 완료','채널 게시','운영','lime'],['방콕 쿠킹 클래스','임시 저장','입력 이어하기','셀러','neutral']]
  },
  booking: {
    title:'예약 이후의 상태까지 연결.', table:'예약 · 이용 처리 목록', steps:['예약 요청','예약 확인','이용 확인','이용 완료'], current:2,
    insight:'구매와 실제 이용을 분리하고, 취소 요청과 사용 처리의 상태를 같은 업무 맥락에서 확인.',
    rows:[['타이베이 도심 워킹투어','예약 확인','이용 안내','셀러','blue'],['오사카 전망대 입장권','이용 대기','사용 처리','공급자','neutral'],['발리 선셋 투어','취소 요청','규정 확인','셀러','amber'],['방콕 쿠킹 클래스','이용 완료','정산 연결','운영','lime']]
  },
  settlement: {
    title:'이용 결과를 정산의 기준으로.', table:'정산 확인 목록', steps:['정산 기준','내역 확인','승인 요청','지급 확인'], current:1,
    insight:'구매일·사용일 기준과 입금가·판매가의 차이를 구분. 금액 불일치와 재정산의 확인 경로 유지.',
    rows:[['셀러 · 정산 내역','내역 확인','정산 기준 검토','셀러','blue'],['공급자 · 이용 내역','승인 요청','상태 확인','운영','neutral'],['상품 · 예외 내역','재정산','불일치 확인','운영','amber'],['정산 · 완료 내역','확인 완료','이력 확인','운영','lime']]
  }
};
const blueprintPolicies={
  product:{category:'PRODUCT / REVIEW',fields:['상품 · 옵션 정보','이용 · 판매 조건','이미지 · 다국어 정보'],policy:'등록된 상품의 필수 정보와 이용 조건을 확인한 뒤 승인 또는 보완 요청.',exception:'반려 사유와 수정할 정보를 함께 전달하고 재검수 경로로 복귀.',title:'검수와 수정의 복귀 경로',entry:'검수',primary:'승인 → 게시',return:'수정 → 재검수'},
  booking:{category:'BOOKING / REDEMPTION',fields:['채널 주문 · 쿠폰 정보','아이템 사용 · 취소 상태','처리 주체 · 변경 이력'],policy:'구매한 옵션과 실제 이용 아이템의 상태를 분리하고, 사용 처리와 채널 상태를 함께 확인.',exception:'취소 요청 시 규정과 처리 주체를 확인. 사용 완료·복원·취소의 이력을 유지.',title:'예약과 이용의 예외 경로',entry:'예약',primary:'이용 → 완료',return:'취소 → 규정 확인'},
  settlement:{category:'SETTLEMENT / POLICY',fields:['구매일 · 사용일 기준','입금가 · 판매가 · 통화','정산 내역 · 승인 상태'],policy:'선택한 기준에 따라 정산 대상과 금액을 확인하고, 셀러 승인 또는 거절의 경로로 연결.',exception:'금액 불일치 또는 거절 시 담당자 수정 후 내역 확인 단계로 복귀.',title:'승인과 재정산의 분기',entry:'내역',primary:'승인 → 확정',return:'거절 → 수정'}
};
function selectOperationRow(key,index){
  const row=workflowData[key].rows[index], policy=blueprintPolicies[key];if(!row||!policy)return;
  document.querySelectorAll('#ops-rows>.ops-row').forEach((button,i)=>{button.classList.toggle('is-selected',i===index);button.setAttribute('aria-pressed',String(i===index));});
  for(const[id,value]of Object.entries({'inspector-category':policy.category,'inspector-title':row[0],'inspector-status':row[1],'inspector-action':row[2],'inspector-owner':`${row[3]} / 처리 주체`,'inspector-policy':policy.policy,'inspector-exception':policy.exception,'board-exception-title':policy.title,'exception-entry':policy.entry,'exception-primary':policy.primary,'exception-return':policy.return}))document.getElementById(id).textContent=value;
  const fields=document.querySelector('#inspector-fields');fields.replaceChildren();policy.fields.forEach(value=>{const li=document.createElement('li');li.textContent=value;fields.append(li);});
}
function setWorkflow(key) {
  const data=workflowData[key]; if(!data)return;
  document.querySelector('#console-title').textContent=data.title;
  document.querySelector('#table-title').textContent=data.table;
  document.querySelector('#console-insight').textContent=data.insight;
  const steps=document.querySelector('#flow-stepper');steps.replaceChildren();
  data.steps.forEach((label,i)=>{
    const span=document.createElement('span');span.textContent=label;span.className=i===data.current?'current':i<data.current?'completed':'';steps.append(span);
    if(i<data.steps.length-1){const arrow=document.createElement('i');arrow.textContent='→';steps.append(arrow);}
  });
  const rows=document.querySelector('#ops-rows');rows.replaceChildren();
  data.rows.forEach(([name,status,action,owner,color],i)=>{
    const row=document.createElement('button');row.type='button';row.className='ops-row';row.setAttribute('aria-controls','inspector-title');row.addEventListener('click',()=>selectOperationRow(key,i));
    const product=document.createElement('span');product.className='row-product';
    const icon=document.createElement('i');icon.className=`row-thumbnail tone-${i}`;product.append(icon,document.createTextNode(name));
    const state=document.createElement('span');state.className=`row-status ${color}`;state.textContent=status;
    const next=document.createElement('span');next.className='row-next';next.textContent=action;
    const person=document.createElement('span');person.className='row-owner';person.textContent=owner;
    row.append(product,state,next,person);rows.append(row);
  });
  selectOperationRow(key,0);
  for(const button of document.querySelectorAll('[data-workflow]')){
    const selected=button.dataset.workflow===key;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
  }
  document.querySelector('#console-panel').setAttribute('aria-labelledby',`tab-${key}`);
}
const actorData={
  provider:['PROVIDER','실제 상품과 이용 조건을 제공하는 사업자. 셀러와의 관계 및 위임된 사용 처리 권한을 함께 고려하는 주체.'],
  seller:['SELLER','상품 등록·판매 정보·주문·사용 처리·정산의 주체. 공급자와 판매 채널 사이의 운영 조건을 관리.'],
  platform:['PLATFORM','공급·판매·채널을 연결하는 공통 플랫폼. 상품과 주문의 흐름을 연결하고 운영 기준을 정리하는 접점.'],
  channel:['CHANNEL','고객과 만나는 판매 접점. 플랫폼과의 상품·주문 연동을 통해 서로 다른 채널의 판매 흐름을 연결하는 목표.']
};
for(const button of document.querySelectorAll('[data-actor]'))button.addEventListener('click',()=>{
  const key=button.dataset.actor;
  document.querySelector('#actor-label').textContent=actorData[key][0];document.querySelector('#actor-detail').textContent=actorData[key][1];
  document.querySelectorAll('[data-actor]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.actor===key)));
});
const metrics={
  review:{title:'검수까지, 어디에서 지연되는가.',description:'등록 요청부터 승인까지의 상태 변경 시각을 연결하고, 보완 요청의 사유를 함께 분류.',formula:'승인 시각 − 검수 요청 시각',question:'입력 누락과 정책 불명확 중, 어떤 문제가 반복되는가?',label:'검수 상태 · 소요 흐름',events:['검수 요청','보완 요청','승인'],ids:['review_requested','revision_requested','product_approved']},
  cancel:{title:'예약이 취소로 돌아가는 순간.',description:'예약·이용·취소 상태를 분리하고, 취소 사유와 처리 주체를 같은 기준으로 기록.',formula:'취소 요청 건 / 예약 확정 건',question:'고객의 일정 변경과 공급자의 처리 지연을 구분할 수 있는가?',label:'예약 상태 · 취소 흐름',events:['예약 확정','취소 요청','처리 완료'],ids:['booking_confirmed','cancellation_requested','cancellation_resolved']},
  settlement:{title:'정산의 예외는 어디서 생기는가.',description:'구매일·사용일 기준, 입금가·판매가, 통화를 분리해 금액 불일치와 재정산 사유를 분류.',formula:'불일치 내역 / 정산 확인 대상',question:'기준·통화·이용 상태 중 무엇을 다시 확인해야 하는가?',label:'정산 상태 · 예외 흐름',events:['정산 요청','불일치 확인','승인'],ids:['settlement_requested','mismatch_detected','settlement_approved']}
};
function setMetric(key){
  const d=metrics[key];if(!d)return;
  for(const [id,value] of Object.entries({'metric-title':d.title,'metric-description':d.description,'metric-formula':d.formula,'metric-question':d.question,'chart-label':d.label,'event-one':d.events[0],'event-two':d.events[1],'event-three':d.events[2],'event-start':d.ids[0],'event-middle':d.ids[1],'event-end':d.ids[2]}))document.getElementById(id).textContent=value;
  document.querySelectorAll('[data-metric]').forEach(button=>{const selected=button.dataset.metric===key;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;});
  document.querySelector('#metric-panel').setAttribute('aria-labelledby',`metric-${key}`);
}
function wireTabs(selector,property,callback){
  const buttons=[...document.querySelectorAll(selector)];
  buttons.forEach((button,index)=>{
    button.addEventListener('click',()=>callback(button.dataset[property]));
    button.addEventListener('keydown',event=>{
      let next=index;if(event.key==='ArrowRight')next=(index+1)%buttons.length;else if(event.key==='ArrowLeft')next=(index+buttons.length-1)%buttons.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=buttons.length-1;else return;
      event.preventDefault();buttons[next].focus();callback(buttons[next].dataset[property]);
    });
  });
}
initOriginalScreensRedesign();
setWorkflow('product');
wireTabs('[data-workflow]','workflow',setWorkflow);
wireTabs('[data-metric]','metric',setMetric);
document.querySelectorAll('input[name="pricing-basis"]').forEach(input=>input.addEventListener('change',()=>{
  const retail=input.value==='retail';
  document.querySelector('#deposit-field').hidden=retail;
  document.querySelector('#deposit-explanation').hidden=!retail;
  document.querySelector('#pricing-rule-text').textContent=retail?'판매가 기준 → 입금가 입력 제외':'입금가 + 수수료(GP·채널) = 판매가';
  document.querySelector('#pricing-rule-note').textContent=retail?'판매가 기준: 정산에 불필요한 입금가 입력 생략. 선택한 기준에 필요한 정보만 표시.':'입금가 기준: 수수료를 반영한 판매가 관계 확인. 기준·통화·유효성 규칙을 입력 구조에 연결.';
}));
if(!isCover){
  if('IntersectionObserver'in window){
    if(!reducedMotion.matches)root.classList.add('js-reveal');
    const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}});},{threshold:.06});
    document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));
  }
  document.querySelectorAll('.inquiry-link,.closing-cta').forEach(link=>link.addEventListener('click',event=>{
    if(window.parent===window)return;
    event.preventDefault();window.parent.postMessage({type:'yours012:inquiry',project:'해외 액티비티 B2B 플랫폼 기획·UX/UI'},location.origin);
  }));
}
window.addEventListener('pagehide',()=>cancelAnimationFrame(frame));

window.addEventListener('yours012:cover-motion-state', updateMotion);
