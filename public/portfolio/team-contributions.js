// Public project workstreams. No internal project documents or private contact data.
const section = document.querySelector('[data-team-case]');
const isCover = document.documentElement.classList.contains('cover') || new URLSearchParams(location.search).has('cover');

if (isCover) {
  section?.remove();
} else if (section) {
  const cases = {
    shoppable: {
      kicker: 'PROJECT WORKSTREAMS / SHOPPABLE',
      title: '제품에서 모델로,<br>검색에서 운영으로.',
      intro: '하나의 쇼핑 경험을 제품·모델·서비스의 관점에서 연결. 제품의 판단과 모델·검색·운영 구현을 잇는 세 가지 작업 영역.',
      people: [
        {
          alias: 'JUDE', label: 'BACKEND / ENGINE DEVELOPMENT',
          role: '백엔드·엔진 기술 리드', period: '참여 시작 2022.06',
          items: ['백엔드 전체 개발', '유사 상품 검색·클러스터링·속성 추출 엔진 기술 리드']
        },
        {
          alias: 'LEO', label: 'PIPELINE / SEARCH API & AWS',
          role: '이미지 검색 파이프라인·운영', period: '2021.04–2025.07',
          items: ['사내 모델을 적용한 대규모 이미지 임베딩·큐 처리', 'Milvus 저장·색인과 검색 API 구축·운영', '수집·동기화, AWS 배포·스케줄링·운영']
        },
        {
          alias: 'JAY', label: 'PO / PM / PRODUCT & MODEL DEVELOPMENT',
          role: '제품 리드·모델 구현·엔진 PM', period: '참여 시작 2020.07',
          items: ['쇼퍼블 B2C 서비스 전체 리드·UX/UI 디자인', '데이터·라벨 기준, 모델·학습 코드 직접 구현과 학습·튜닝', '유사 검색·클러스터링·속성 추출 엔진 프로젝트 관리']
        }
      ]
    },
    yanolja: {
      kicker: 'PROJECT WORKSTREAMS / YANOLJA LEISURE',
      title: '서비스의 설계와,<br>플랫폼의 실행.',
      intro: '야놀자 레저 플랫폼의 기획과 개발. 해외 액티비티 B2B 서비스 기획·UX/UI와 해외 B2B 주문·국내 레저 리뉴얼을 작업 영역별로 연결.',
      people: [
        {
          alias: 'JAY', label: 'PRODUCT / SERVICE PLANNING & UX/UI',
          role: '제품·운영 설계', period: '2016.01–2019.05',
          items: ['해외 액티비티 B2B 서비스의 관계·정책·정보구조 기획', '상품·옵션·아이템과 예약·이용·정산의 업무 흐름 설계', 'YAP·GP 기획·UX/UI 디자인']
        },
        {
          alias: 'JUDE', label: 'PLATFORM / ORDER SYSTEM & RENEWAL',
          role: '플랫폼·주문 개발', period: '2018.06–2021.11',
          items: ['해외 레저 B2B 신규 구축', '주문 시스템 개발 리드', '국내 레저 B2B·B2C 시스템 decoupling 리뉴얼 리드']
        }
      ]
    }
  };
  const data = cases[section.dataset.teamCase];
  if (data) {
    section.setAttribute('aria-labelledby', 'team-contributions-title');
    section.innerHTML = `<div class="team-section-heading"><p class="team-kicker">${data.kicker}</p><h2 id="team-contributions-title">${data.title}</h2><p class="team-intro">${data.intro}</p></div><div class="team-role-grid${data.people.length === 2 ? ' two' : ''}">${data.people.map(person => `<article class="team-role-card"><span class="team-role-label">${person.label}</span><h3>${person.role}</h3><ul>${person.items.map(item => `<li>${item}</li>`).join('')}</ul></article>`).join('')}</div>`;
  } else {
    section.remove();
  }
}
