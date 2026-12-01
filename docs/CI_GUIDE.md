# Writer 검증 CI

[Writer validation](../.github/workflows/validation.yml)은 표준 `ubuntu-24.04` 러너에서 실행한다. `pull_request`, `push`, `workflow_dispatch`에서 오프라인 검사를 수행한다. 권한은 `contents: read`이고 작업 트리에 checkout 자격 증명을 남기지 않는다. 외부 Action은 v7.0.1 태그를 확인한 `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1`만 사용한다. [공식 릴리스](https://github.com/actions/checkout/releases/tag/v7.0.1)

```sh
python3 -m compileall -q tools/writer tests
python3 -m unittest discover -s tests -p 'test_*.py'
python3 tests/check_odt.py tests/fixtures/korean-writer.odt --initial
find web/validation tests -type f \( -name '*.js' -o -name '*.cjs' \) -print0 | xargs -0 -n 1 node --check
node --test tests/ime.test.cjs
```

오프라인 검사는 Python·JavaScript 문법, 매니페스트, 위조된 캐시와 다운로드의 해시 불일치 차단, 합성 한국어 레지스트리 생성, Qt 글꼴 패치 가드, IME 상태 전이, ODT XML을 확인한다.

**Writer validation → Run workflow**에서 `browser`를 선택하면 잠긴 버전의 Playwright·Chromium을 설치하고 원본과 Qt 파생본의 WASM 시험을 각각 실행한다. 검사 파일은 작업 디렉터리에만 남는다. 런타임 또는 파생 바이너리의 아티팩트 업로드 단계는 없다.

```sh
npm ci
CHROMIUM_PATH=/usr/bin/chromium bash tests/run-browser.sh original
CHROMIUM_PATH=/usr/bin/chromium bash tests/run-browser.sh qt
```

[Dependabot 설정](../.github/dependabot.yml)은 매주 월요일 오전 9시(KST)에 npm 루트의 Playwright 계열과 GitHub Actions를 각각 그룹화해 확인한다. Playwright 업데이트 PR에서는 수동 Chromium 검사와 스크린샷 비교를 실행한다. Action SHA는 공식 태그와 대조한다.
