# Phase 4 · Writer 제품화 기반 및 인라인 IME 실험

2026년 12월 1일(KST)에 PR #3의 병합 커밋 `cdb85866cdd2747fac2d7092cfcab35b5bb23f97`을 확인했다. 이후 Dependabot이 병합된 최신 `main` `a4a881a883362f6da29ef7dcd09997fb4827b6cf`에서 분기했다. Debian 13, Chromium 156.0.8078.79, Playwright 1.65.1, ZetaOffice 24.2.8.0.beta1, ZetaJS 1.2.0을 기준으로 시험했다. [PR #3](https://github.com/ju87-super/libreoffice-web-kr/pull/3) · [변경 전 CI 재실행](https://github.com/ju87-super/libreoffice-web-kr/actions/runs/46579531132)

| 판정 | 항목과 실제 결과 |
| --- | --- |
| 성공 | 원본과 Qt 글꼴 파생본의 ODT·입력 회귀 검사를 실행했다. 기존 스타일·목차·문서 글꼴에 더해 새 문서, 이름 지정 다운로드와 제품 화면에서 재열기를 확인했다. 웹 → 데스크톱 LibreOfficeDev 26.8 → 웹 왕복 후에도 두 편집 표식과 ODT XML·PDF 기준을 확인했다. |
| 성공 | Chromium에서 연속 조합 확정과 후속 중복 이벤트를 보냈다. Writer가 같은 글자를 두 번 보존했고, 백스페이스·줄바꿈 뒤 저장 ODT의 두 문단은 `한한`, `다음`이었다. 동일한 문자 스타일을 읽는 기존 선택 교체 검사도 통과했다. |
| 성공 | 응답을 일시 지연시켜 입력과 문서 교체의 경합을 만들었다. 승인한 입력을 먼저 적용하고 교체 취소 시 기존 문서를 보존했다. 수정 상태에서 실제 새로고침 경고를 취소했다. Worker의 오류 응답 이후 다음 요청이 처리됐고, 응답 유실 뒤 대기열과 다음 작업이 중단됐다. |
| 성공 | 합성 ODT의 OnLoad 기본 매크로 바인딩을 Worker에서 읽었고 문서에는 실행 표식이 생기지 않았다. 이 결과는 시험한 WASM과 합성 파일의 조합에 해당한다. 데스크톱 양성 대조군의 자동 OnLoad 실행은 확인하지 못했다. 합성 외부 링크·이미지는 기존 네트워크 회귀에서 외부 HTTP 요청이 관찰되지 않았다. |
| 부분 성공 | 실제 Linux IBus Hangul 1.5.5와 Chromium의 대체 입력란 및 본문 위 오버레이에서 조합을 확인했다. 오버레이의 실제 `compositionupdate`와 다운로드 결과를 확인했다. 캐럿 화면 좌표는 포인터와 UNO 문서 좌표의 차이로 추정한다. 브라우저 textarea에 밑줄을 표시하며 Writer 자체 인라인 preedit나 후보창의 정확한 위치는 확인하지 않았다. |
| 실패 | 원본 Qt 캔버스의 직접 브라우저 조합은 기존 시험에서 Writer 본문을 바꾸지 않았다. Firefox의 호환성은 아래 환경 기록을 따른다. |
| 미검증 | 이 클라우드에서 Microsoft IME와 macOS 두벌식을 직접 시험할 수 없었다. GitHub 러너의 OS 이미지는 자동화에 활용할 수 있으나 실제 입력기 사용을 확인할 데스크톱 세션은 확보되지 않았다. Windows·macOS 사용자는 동일한 합성 ODT로 수동 절차를 실행할 수 있다. |

## Firefox와 보안 경계

Playwright Firefox 159.0의 기본 실행은 클라우드 환경에서 프로필 초기화 또는 페이지 프로세스 오류로 실패했다. 별도 XDG 디렉터리를 두고 콘텐츠 샌드박스를 끈 진단용 루프백 세션에서는 새 문서 버튼과 오버레이가 표시됐다. 런타임은 `_glGetString`에서 `GLctx is undefined`를 기록했고, 이후 caret 요청에 응답하지 않아 다운로드가 시작되지 않았다. 소프트웨어 렌더링 설정으로 재시도했을 때도 같은 오류가 나타났다. 기본 설정의 Firefox 및 실제 Firefox IME 호환성은 미검증이다.

타임아웃 뒤에는 작업 적용 여부를 확정할 수 없다. 셸은 같은 Worker에 요청을 재전송하지 않는다. 새 문서에서 복구 저장을 제공하는 대신, 현재 단계의 수정 표시·이탈 확인과 다음 단계의 복구 구조를 기록했다. [제품 아키텍처](PRODUCT_ARCHITECTURE.md)

## 재현

```sh
npm ci
CHROMIUM_PATH=/usr/bin/chromium bash tests/run-browser.sh original
CHROMIUM_PATH=/usr/bin/chromium bash tests/run-browser.sh qt
python3 tools/writer/validate.py serve --qt-font-probe
```

제품은 `http://127.0.0.1:8765/writer`, 기존 검증은 `http://127.0.0.1:8765/?test=1&ime=1`에서 실행한다. 로컬 Chromium 시험은 Phase 4의 `.phase2/evidence/` 하위 경로에 ODT와 화면·시험 결과를 생성한다. [IME 재현](INLINE_IME.md) · [실제 OS 시험](IME_TEST_GUIDE.md)

무료 표준 Ubuntu 러너의 오프라인 검사와 수동 Chromium 작업을 유지했다. 현재 공식 Checkout 릴리스 v7.0.1의 SHA와 Node.js 24 런타임을 확인했다. 워크플로 권한은 `contents: read`이며 바이너리나 생성 문서의 아티팩트 업로드 단계는 없다. [워크플로](../.github/workflows/validation.yml) · [Checkout](https://github.com/actions/checkout/releases/tag/v7.0.1)

## 빌드와 다음 단계

HTML 오버레이와 Qt 글꼴 파생본을 사용한 로컬 검증에는 전체 엔진 재빌드가 필요하지 않았다. 제품용 Qt 글꼴 초기화 초안은 소스 적용 검사까지만 통과했다. 네이티브 인라인 IME와 정식 글꼴 통합은 정확한 빌드 입력 확인 후 Qt 부분 빌드와 Writer WASM 재링크를 우선 검토한다. 툴체인과 대응 소스 미확인으로 외부 배포는 보류했다. [빌드 전략](BUILD_STRATEGY.md)

다음에는 실제 Windows·macOS 입력기로 후보창과 조합 이벤트를 확인하고, 기본 보안 설정의 Firefox에서 ODT를 시험한다. 그 결과를 기준으로 Qt 입력 컨텍스트와 글꼴 패치 적용 범위를 정한다.
