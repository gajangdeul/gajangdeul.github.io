# 001. GitHub Pages 조직 사이트(루트 도메인)로 배포

- Status: Accepted
- Date: 2026-12-07

## Decision
저장소 이름을 `gajangdeul.github.io`로 바꾸고 public으로 전환해 https://gajangdeul.github.io/ 루트에서
서비스한다. 배포는 GitHub Actions로 main merge 시에만 한다.

## Reasons
- `gajangdeul` 조직은 GitHub Free 플랜이라 private 저장소에서는 Pages를 켤 수 없다.
- 사이트가 `/assets/`, `/shared/`, `/portfolio/` 등 루트 절대 경로를 쓴다(확인 당시 56곳 이상).
  프로젝트 사이트 주소(`/website/`)처럼 하위 경로에 올리면 리소스가 깨진다.
- 조직 사이트 이름(`<org>.github.io`)을 쓰면 코드 수정 없이 루트에서 서비스할 수 있다.

## Rejected alternatives
- 이름 유지 + 하위 경로(`/website/`) + 절대 경로를 상대 경로로 수정: 수정 범위가 넓어 깨질 위험이 크다.
- 커스텀 도메인: 당시 연결할 도메인이 없었다. 도메인이 생기면 다시 검토할 수 있다.
- 유료 플랜으로 private 유지: 비용이 들고, 루트 경로 문제는 따로 풀어야 한다.

## Consequences
- 저장소 전체(코드·README·커밋 기록)가 공개된다. 비밀 정보는 커밋하지 않는다.
- 이전 주소 `gajangdeul/website`는 GitHub가 새 이름으로 연결해 준다.
