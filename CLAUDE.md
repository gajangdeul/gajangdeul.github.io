# Project instructions

## What this project is
가장들 팀 소개 웹사이트. 빌드 없는 정적 사이트(HTML/CSS/ES module JS, Three.js 3D 광장)이며
`public/`이 그대로 https://gajangdeul.github.io/ 에 배포된다. 서버·DB·API 키는 없다.

## Commands
- Local dev: `python3 -m http.server 8080 --directory public` → http://localhost:8080/
  (`?intro=0` 로딩 영상 건너뛰기, `?intro=1` 다시 보기)
- Build / test / lint: 없음. 검증은 `docs/DEPLOY.md`의 로컬 검증 체크리스트로 한다.
- Deploy: main에 merge하면 GitHub Actions(`.github/workflows/pages.yml`)가 자동 배포한다.
- Deploy status: `gh run list -R gajangdeul/gajangdeul.github.io -L 3`

## Important
- 배포 경로는 main merge 하나뿐이다. `github-pages` 환경은 main만 배포를 허용한다.
  워크플로 트리거·환경 허용 브랜치·Pages 설정 변경은 사용자 승인 먼저.
- 사이트는 도메인 루트(`/`)에서만 동작한다. `/assets/`, `/shared/`, `/portfolio/` 등
  루트 절대 경로를 쓰므로 하위 경로 배포·경로 구조 변경은 사용자와 먼저 합의한다
  (`docs/decisions/001-github-pages-root-domain.md`).
- 저장소는 public이다. 커밋한 모든 것이 공개된다. `.env`·키·토큰·비공개 자료는 커밋하지 않는다.
- 문의 수신 주소는 `public/inquiry-delivery.js`의 `recipient`. 바꾸면 FormSubmit 활성화 메일을
  새 주소에서 다시 확인해야 한다.
- `README.md`는 v38 자체 서버(nginx) 배포용 인계 문서다. 현재 배포 방식의 기준은 `docs/DEPLOY.md`.
- `SHA256SUMS.txt`·`RELEASE.json`은 v38 패키징 스냅숏이다. `public/`을 바꾸면 불일치하며,
  갱신은 사용자가 요청할 때만 한다.

## How we work in this repo
- 모든 변경은 최신 main에서 만든 `feature/<짧은-이름>` 브랜치에서 한다. main에 직접 커밋·push하지 않는다.
- 흐름: feature 브랜치에서 로컬 개발 → 로컬 검증(`docs/DEPLOY.md`) → PR → 사용자가 merge 승인
  → main 자동 배포 → 공개 URL 검증. merge는 사용자 몫이다.
- 변경 하나에 커밋 하나, 메시지는 what + why. 눈에 띄는 변경은 같은 커밋에 `docs/CHANGELOG.md` 항목을 추가한다.
- 구조적 결정(호스팅·도메인·경로 구조·외부 서비스)은 사용자와 먼저 합의하고 `docs/decisions/`에 ADR로 남긴다.
- 새 문서는 아래 구조 안에만 만든다. 낡은 문서는 지우지 말고 `docs/legacy/`로 옮긴다.
  검증하지 않은 내용은 문서에 쓰지 않는다.

## Project documentation
- `docs/DEPLOY.md` — 브랜치 전략, 로컬 검증 체크리스트, 배포·배포 후 검증·롤백 절차, 알려진 함정.
- `docs/CHANGELOG.md` — 날짜순 변경 기록(최신이 위). 눈에 띄는 변경은 항목을 남긴다.
- `docs/decisions/` — ADR(결정과 이유, 기각한 대안). 번호 순서 `NNN-제목.md`.
- `README.md` — v38 원본 인계 문서(사이트 기능 설명, 문의 메일·로딩 영상 운영, 외부 의존성).
