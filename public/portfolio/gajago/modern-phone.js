export const MODERN_PHONE_NOTE = '경력 프로젝트의 서비스 범위를 바탕으로 재구성한 앱 리디자인 프로토타입';

const local = name => new URL(`./assets/${name}`, import.meta.url).href;

// Product text and prices are sample content for this redesign prototype.
export const TRAVEL_SCREEN_ASSETS = {
  coast: local('redesign-jeju.webp'),
  forest: local('redesign-forest.webp'),
  mountain: local('redesign-gangneung.webp'),
  stay: local('redesign-gyeongju.webp')
};

const paths = {
  home: '<path d="m3 10 9-7 9 7v10H6V10m3 10v-7h6v7"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  heart: '<path d="M20.5 5a5.4 5.4 0 0 0-7.6 0l-.9.9-.9-.9a5.4 5.4 0 0 0-7.6 7.6L12 21l8.5-8.4a5.4 5.4 0 0 0 0-7.6Z"/>',
  user: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  pin: '<path d="M19 10c0 5.5-7 11-7 11S5 15.5 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  back: '<path d="m14 6-6 6 6 6M8 12h12"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  bell: '<path d="M6 10a6 6 0 0 1 12 0v5l2 3H4l2-3Zm4 11h4"/>',
  bag: '<rect x="4" y="7" width="16" height="14" rx="3"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 5h.01M15 15h.01"/>',
  grid: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/>',
  plane: '<path d="m3 10 7 2 4 9 2-1-1-8 6-5c2-2 0-4-2-2l-6 5-8-2Z"/>',
  car: '<path d="m5 7 2-4h10l2 4 2 3v8H3v-8Zm-2 4h18M7 15h.01M17 15h.01M5 18v3m14-3v3"/>',
  bed: '<path d="M3 21V7m0 7h18v7M3 18h18M6 10h4v4H6Zm7-1h6a2 2 0 0 1 2 2v3h-8Z"/>',
  mountain: '<path d="m2 20 8-15 5 9 3-5 5 11Zm5-10 3 3 3-3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ticket: '<path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4Zm12 0v3m0 3v2m0 3v3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  share: '<path d="M12 16V3m-5 5 5-5 5 5M5 12v9h14v-9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>'
};
const icon = (name, cls='') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ''}</svg>`;

const status = () => `<div class="modern-status" aria-hidden="true"><b>9:41</b><i class="modern-island"></i><div class="modern-status-icons"><span class="modern-signal"><i></i><i></i><i></i><i></i></span><svg class="modern-wifi" viewBox="0 0 20 15"><path d="M1 4a14 14 0 0 1 18 0M4 7a9 9 0 0 1 12 0M7 10a4 4 0 0 1 6 0"/><circle cx="10" cy="13" r="1"/></svg><i class="modern-battery"></i></div></div>`;
const safeArea = () => '<div class="modern-safe-area" aria-hidden="true"><i></i></div>';
const navigation = selected => `<div class="modern-bottom-nav" aria-hidden="true">${[['home','홈'],['compass','둘러보기'],['heart','찜한 여행'],['user','마이']].map(([name,label])=>`<div class="modern-nav-item${selected===name?' is-active':''}">${icon(name)}<span>${label}</span>${selected===name?'<i></i>':''}</div>`).join('')}</div>${safeArea()}`;
const search = (text='어디로 떠나고 싶으세요?') => `<div class="travel-search">${icon('search')}<span>${text}</span>${icon('sliders')}</div>`;
const sectionTitle = (title, link='전체 보기') => `<div class="travel-section-heading"><h3>${title}</h3><span>${link}${icon('arrow')}</span></div>`;
const categories = () => `<div class="travel-categories">${[['mountain','액티비티'],['bed','숙소'],['plane','항공'],['car','렌터카']].map(([name,label],index)=>`<div><span class="category-art category-art-${index}">${icon(name)}</span><span>${label}</span></div>`).join('')}</div>`;

const products = {
  coast: { image:'coast', title:'제주 바다 산책', location:'제주 · 협재', price:'39,000', rating:'4.9', label:'오늘의 추천', position:'50% 50%' },
  forest: { image:'forest', title:'숲속 감성 스테이', location:'가평 · 설악', price:'89,000', rating:'4.8', label:'', position:'50% 50%' },
  mountain: { image:'mountain', title:'바다와 가까운 휴식', location:'강원 · 강릉', price:'45,000', rating:'4.9', label:'', position:'50% 50%' },
  stay: { image:'stay', title:'경주 골목 산책', location:'경북 · 경주', price:'75,000', rating:'4.8', label:'', position:'50% 50%' }
};
function productCard(key, saved=false){
  const p=products[key];
  return `<article class="travel-product-card"><div class="travel-product-photo"><img src="${TRAVEL_SCREEN_ASSETS[p.image]}" alt="${p.title} 여행 사진" style="object-position:${p.position}" loading="lazy" decoding="async" draggable="false"><span class="travel-save${saved?' is-saved':''}">${icon('heart')}</span></div><h4>${p.title}</h4><div class="travel-product-location">${icon('pin')}<span>${p.location}</span></div><div class="travel-product-meta"><b>${p.price}<small>원</small></b><span>${icon('star')}${p.rating}</span></div></article>`;
}
function homeContent(){
  return `<div class="travel-home-header"><span class="travel-avatar">${icon('compass')}</span><div><small>반가워요, 여행자님</small><h2>오늘은 어디로 갈까요?</h2></div><span class="travel-header-action">${icon('bell')}<i></i></span></div>${search()}${categories()}${sectionTitle('지금, 떠나기 좋은 곳')}<div class="travel-destination-tabs"><span class="is-active">전체</span><span>제주</span><span>강릉</span><span>부산</span><span>서울</span></div><div class="travel-product-grid">${productCard('coast',true)}${productCard('stay')}</div>${sectionTitle('가볍게 떠나는 주말','더 보기')}<div class="travel-weekend-card"><img src="${TRAVEL_SCREEN_ASSETS.mountain}" alt="바다와 수영장이 어우러진 휴식 여행 콘셉트 사진" loading="lazy" decoding="async" draggable="false"><div><span>일상에 작은 쉼표</span><h4>바다와 가까운 하루</h4><p>나만의 속도로 즐기는 여행</p></div><i>${icon('arrow')}</i></div>`;
}
function discoverContent(){
  return `${search('여행지, 액티비티, 숙소 검색')}<div class="travel-filter-row"><div>${icon('calendar')}<span>날짜 선택</span>${icon('down')}</div><div>${icon('pin')}<span>전국</span>${icon('down')}</div></div><div class="travel-explore-tabs"><span class="is-active">전체</span><span>액티비티</span><span>숙소</span><span>티켓·투어</span></div>${sectionTitle('마음에 드는 여행 찾기')}<div class="travel-product-grid travel-discover-grid">${productCard('coast',true)}${productCard('stay')}${productCard('forest')}${productCard('mountain')}</div><div class="travel-end-note">다음 여행이 기다리고 있어요.</div>`;
}
function detailContent(){
  return `<div class="travel-detail-image"><img src="${TRAVEL_SCREEN_ASSETS.coast}" alt="제주 바다와 해안 여행 풍경" loading="lazy" decoding="async" draggable="false"><span class="travel-save is-saved">${icon('heart')}</span><div class="travel-gallery-dots"><i></i><i></i><i></i></div></div><div class="travel-detail-body"><span class="travel-detail-eyebrow">제주 · 자연과 함께</span><div class="travel-detail-title"><h2>제주 바다 산책</h2><span>${icon('star')}4.9</span></div><div class="travel-detail-location">${icon('pin')}<span>제주특별자치도 제주시 협재리</span></div><div class="travel-quick-info"><span>${icon('clock')}약 2시간</span><span>${icon('ticket')}모바일 티켓</span><span>${icon('check')}즉시 확정</span></div><div class="travel-detail-tabs"><span class="is-active">소개</span><span>이용 안내</span><span>후기</span></div><h3>바다를 따라, 잠시 쉬어가요.</h3><p class="travel-detail-description">푸른 바다와 바람이 만드는 풍경.<br>복잡한 일상에서 한 걸음 벗어나<br>나만의 속도로 제주를 걸어보세요.</p><div class="travel-detail-options"><div><span>${icon('calendar')}이용 날짜</span><b>날짜 선택${icon('down')}</b></div><div><span>${icon('user')}인원·옵션</span><b>성인 1명${icon('down')}</b></div></div><h3 class="travel-included-title">이런 경험이 기다려요</h3><ul class="travel-included"><li>${icon('check')}바다와 가까운 산책 코스</li><li>${icon('check')}내 일정에 맞춰 자유롭게</li><li>${icon('check')}예약 내역에서 간편하게 확인</li></ul></div>`;
}
const detailFooter = () => `<div class="travel-booking-bar"><div><small>1인 기준</small><b>39,000<span>원</span></b></div><span class="travel-booking-button">예약 옵션 보기${icon('arrow')}</span></div>${safeArea()}`;
const topbar = type => `<div class="travel-screen-topbar"><span>${icon('back')}</span><h2>${type==='detail'?'여행 상세':'여행지 찾기'}</h2><span>${icon(type==='detail'?'share':'sliders')}</span></div>`;

/** Same screen component for the billboard carousel and the full case showcase. */
export function createTravelScreen(type='home', options={}){
  const screenType=['home','discover','detail'].includes(type)?type:'home';
  const panel=document.createElement('div');
  panel.className=`modern-phone-panel modern-travel-screen travel-screen-${screenType}`;
  panel.dataset.travelScreen=screenType;
  if(options.clone)panel.setAttribute('aria-hidden','true');
  else {panel.setAttribute('role','img');panel.setAttribute('aria-label',`가자고 앱 리디자인 ${screenType==='home'?'홈':screenType==='discover'?'여행 탐색':'상품 상세'} 화면. 여행 사진과 예시 상품으로 구성한 UI 프로토타입.`);}
  panel.innerHTML=`${status()}${screenType==='home'?'':topbar(screenType)}<div class="modern-content-scroll travel-screen-content">${screenType==='home'?homeContent():screenType==='discover'?discoverContent():detailContent()}</div>${screenType==='detail'?detailFooter():navigation(screenType==='home'?'home':'compass')}`;
  // Lazy is present in the parsed HTML before insertion; eager is explicit for
  // the visible hero carousel so its full loop is ready before the board fades in.
  if (options.loading === 'eager') {
    for (const image of panel.querySelectorAll('img')) image.loading = 'eager';
  }
  return panel;
}

/** Four panels retain the horizontal home → discovery → detail → home loop. */
export function mountModernPhone(track){
  if(!track)return {mounted:false,note:MODERN_PHONE_NOTE,panels:0};
  if(track.dataset.modernMounted==='travel-v2')return {mounted:true,note:MODERN_PHONE_NOTE,panels:4};
  track.dataset.modernMounted='travel-v2';track.classList.add('modern-phone-track');
  track.closest('.landscape-phone-ui')?.classList.add('modern-phone-viewport');
  track.replaceChildren(createTravelScreen('home',{loading:'eager'}),createTravelScreen('discover',{loading:'eager'}),createTravelScreen('detail',{loading:'eager'}),createTravelScreen('home',{clone:true,loading:'eager'}));
  return {mounted:true,note:MODERN_PHONE_NOTE,panels:4};
}
