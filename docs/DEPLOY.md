# 배포

## 원칙
- **배포는 main merge로만 한다.** main에 push(merge)되면 `.github/workflows/pages.yml`이 `public/`을
  GitHub Pages에 올린다. 다른 배포 경로는 없다.
- **개발과 검증은 feature 브랜치에서 로컬로 한다.** feature 브랜치는 배포되지 않는다.
- 공개 URL: https://gajangdeul.github.io/ (저장소 `gajangdeul/gajangdeul.github.io`, public)

## 이 원칙을 지키는 설정
| 설정 | 값 | 확인 명령 |
|---|---|---|
| 워크플로 트리거 | `push: main`, `workflow_dispatch` | `.github/workflows/pages.yml` |
| `github-pages` 환경 허용 브랜치 | `main`만 | `gh api repos/gajangdeul/gajangdeul.github.io/environments/github-pages/deployment-branch-policies --jq '[.branch_policies[].name]'` |
| Pages 소스 | GitHub Actions (`build_type: workflow`) | `gh api repos/gajangdeul/gajangdeul.github.io/pages --jq .build_type` |

`workflow_dispatch`를 feature 브랜치에서 실행해도 환경 보호 규칙 때문에 배포 단계에서 거부된다.
이 설정을 바꾸려면 사용자 승인을 먼저 받는다.

## 흐름
1. 최신 main에서 브랜치를 만든다.
   ```sh
   git switch main && git pull
   git switch -c feature/<짧은-이름>
   ```
2. 로컬 서버를 띄워 개발한다.
   ```sh
   python3 -m http.server 8080 --directory public
   ```
3. 아래 **로컬 검증 체크리스트**를 통과시킨다.
4. 커밋하고 push한 뒤 PR을 연다.
   ```sh
   git push -u origin feature/<짧은-이름>
   gh pr create -B main
   ```
5. 사용자가 merge한다. merge 커밋이 main에 들어가면 자동 배포가 시작된다.
6. 아래 **배포 후 검증**을 한다.

## 로컬 검증 체크리스트
로컬 서버를 띄운 상태에서 저장소 루트에서 실행한다.

1. **루트 절대 경로 리소스가 모두 열리는지** 확인한다. 출력이 없으면 통과다.
   ```sh
   BASE=http://localhost:8080
   { grep -ohE '(href|src)="/[^"]+"' public/index.html public/portfolio/index.html | sed -E 's/^(href|src)="//; s/"$//'
     grep -ohE "'/(assets|shared|portfolio)[^']*'" public/*.js | tr -d "'"; } \
     | sed 's/[?#].*//' | sort -u | while read -r p; do
       code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE$p"); [ "$code" = 200 ] || echo "FAIL $code $p"
     done
   ```
2. **실제 렌더링**을 확인한다. 3D 광장, 캐릭터 4명, 전광판이 보여야 한다.
   ```sh
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --use-angle=swiftshader \
     --enable-unsafe-swiftshader --window-size=1440,900 --virtual-time-budget=25000 \
     --user-data-dir="$(mktemp -d)" --screenshot=/tmp/gajangdeul.png 'http://localhost:8080/?intro=0'
   ```
3. 바꾼 화면은 브라우저에서 직접 확인한다. 데스크톱과 모바일 폭(개발자 도구)을 모두 보고,
   콘솔 오류가 없어야 한다. 해당되는 경우 `/portfolio/` 상세 팝업과 `/logo-motion.html`도 확인한다.
4. 문의 폼을 바꿨다면 실제 전송은 수신함으로 메일이 가므로 사용자와 합의한 뒤에만 한다.

## 배포 후 검증
```sh
gh run list -R gajangdeul/gajangdeul.github.io -b main -L 1      # 최신 실행이 merge 커밋 SHA인지
gh run watch <run-id> -R gajangdeul/gajangdeul.github.io --exit-status
```
그다음 체크리스트 1, 2를 `BASE=https://gajangdeul.github.io`로 다시 실행한다.

## 롤백
문제가 된 merge 커밋을 되돌리는 PR을 feature 브랜치에서 만들어 merge한다. main에 직접 push하지 않는다.
```sh
git switch main && git pull && git switch -c feature/revert-<이름>
git revert -m 1 <merge-commit-sha>
```

## 알려진 함정
- `python3 -m http.server`는 확장자 없는 주소(`/logo-motion`)를 `.html`로 연결하지 않는다.
  Pages와 nginx는 연결한다. 로컬에서는 `/logo-motion.html`로 확인한다.
- Pages는 `cache-control: max-age=600`을 보낸다. 배포 직후 최대 10분간 예전 JS·CSS가 보일 수 있다.
- Pages는 `X-Frame-Options`, `X-Content-Type-Options` 헤더를 보내지 않는다(`deploy/nginx.conf.example`과 다름).
- 배포 액션 버전이 낮으면(`upload-pages-artifact@v3` + `deploy-pages@v4`) 업로드는 성공해도
  배포 단계가 "No artifacts named github-pages"로 실패했다(2026-12-07). 현재 v5 계열을 쓴다.
