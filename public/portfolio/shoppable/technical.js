(() => {
  const panel = document.querySelector('#quality-panel');
  const buttons = Array.from(document.querySelectorAll('[data-quality]'));
  if (!panel || !buttons.length) return;
  const reviews = {
    search: {
      kicker: 'IMAGE RETRIEVAL', question: '사진이 달라도,\n같은 상품을 찾는가?',
      description: '입력 이미지와 상위 검색 결과의 상품 정합성 검토. 배경이 비슷한 이미지와 실제 상품이 같은 이미지를 구분.',
      label: '상품 단위 비교', rows: [
        ['촬영 조건', '각도·포즈·조명 변화에서 상품의 특징 유지 여부'],
        ['정답과 결과', '상위 결과에 실제 같은 상품이 포함되는지 비교'],
        ['오류의 원인', '배경·색상 등 특정 단서에 결과가 치우치는지 검토'],
      ], next: '조건별 실패 사례를 모아 데이터 구성·학습 기준·결과 판정의 개선 순서 결정.',
    },
    cluster: {
      kicker: 'CLUSTER CONSISTENCY', question: '어디까지 비슷하고,\n어디에서 나뉘는가?',
      description: '여러 이미지에 같은 기준을 적용하기 위한 유사성 정의. 상품의 정체성과 스타일의 닮음을 구분해 묶음의 일관성 검토.',
      label: '묶음과 경계 검토', rows: [
        ['묶음 안의 일관성', '하나의 묶음에 다른 상품·특징이 섞이는지 확인'],
        ['묶음 사이의 경계', '같은 상품의 촬영 차이가 불필요한 분리를 만드는지 검토'],
        ['판정 기준의 정렬', '상품 단위의 유사성과 스타일 단위의 유사성 구분'],
      ], next: '혼합·분리 사례를 기준으로 이미지 쌍의 판정과 그룹 구성 기준 재검토.',
    },
    attribute: {
      kicker: 'ATTRIBUTE UNDERSTANDING', question: '이미지의 특징을,\n같은 말로 읽는가?',
      description: '품목에 맞는 속성 정의와 소비자가 이해하는 스타일 언어. 이미지에서 관찰한 특징이 정해진 정의·적용 조건과 맞는지 검토.',
      label: '정의·적용 조건 비교', rows: [
        ['품목별 적용 범위', '해당 상품에 적용할 수 있는 속성과 제외 조건 확인'],
        ['정의와 추출 결과', '작업자용 명칭·설명과 이미지 해석의 일치 여부 검토'],
        ['모호한 특징의 선택', '복수 특징 중 선택 기준이 있는 항목의 판정 일관성 확인'],
      ], next: '모호한 해석을 속성 정의·설명·적용 조건의 개선 과제로 연결.',
    },
  };
  function select(button, focus = false) {
    const key = button.dataset.quality;
    const data = reviews[key];
    if (!data) return;
    panel.dataset.mode = key;
    panel.setAttribute('aria-labelledby', button.id);
    document.querySelector('#quality-kicker').textContent = data.kicker;
    const heading = document.querySelector('#quality-question');
    heading.replaceChildren();
    data.question.split('\n').forEach((line, index) => {
      if (index) heading.append(document.createElement('br'));
      heading.append(document.createTextNode(line));
    });
    document.querySelector('#quality-description').textContent = data.description;
    document.querySelector('#quality-concept-label').textContent = data.label;
    document.querySelector('#quality-next').textContent = data.next;
    const rows = data.rows.map(([title, description], index) => {
      const article = document.createElement('article');
      const number = document.createElement('span');
      number.textContent = String(index + 1).padStart(2, '0');
      const content = document.createElement('div');
      const label = document.createElement('strong'); label.textContent = title;
      const text = document.createElement('p'); text.textContent = description;
      content.append(label, text); article.append(number, content); return article;
    });
    document.querySelector('#quality-review-rows').replaceChildren(...rows);
    for (const item of buttons) {
      item.setAttribute('aria-selected', String(item === button));
      item.tabIndex = item === button ? 0 : -1;
    }
    if (focus) button.focus();
  }
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(button));
    button.addEventListener('keydown', event => {
      let next = index;
      if (event.key === 'ArrowRight') next = (index + 1) % buttons.length;
      else if (event.key === 'ArrowLeft') next = (index + buttons.length - 1) % buttons.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      else return;
      event.preventDefault(); select(buttons[next], true);
    });
  });
})();
