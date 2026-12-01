# Phase 3 · 한국어 입력 및 Qt 글꼴 검증

2026년 12월 1일(KST), PR #2가 병합된 `origin/main` 커밋 `fd25ca5e4e9d8121644aa60065179f9611232f26`에서 작업을 시작했다. Debian 13, Chromium 156.0.8078.79, Playwright 1.62.1, ZetaOffice 24.2.8.0.beta1, ZetaJS 1.2.0 및 LibreOfficeDev 26.8 alpha를 사용했다. [PR #2](https://github.com/ju87-super/libreoffice-web-kr/pull/2) · [Phase 2 환경](PHASE_2_REPORT.md)

## 결과

| 항목 | 판정 | 관찰 |
| --- | --- | --- |
| Phase 2 기준선과 회귀 | 성공 | 변경 전 원본으로 기존 스모크와 XML·PDF 검사를 재현했다. 변경 후 원본과 Qt 파생본에서 동일 검사를 통과했다. Noto Sans·Serif 문서 글꼴, 번호·목차, 한글과 A4 구성, 로컬 ODT 열기·편집·저장을 확인했다. |
| Qt 한국어 글리프 | 성공 | 로컬 파생본에서 상단 메뉴, 내보내기 하위 메뉴, 문서 속성 대화상자의 한글을 실제 화면으로 확인했다. 나머지 영문 문자열의 번역 범위는 이 실험과 별개다. [비교 스크린샷](QT_FONT_FIX.md#실제-화면) |
| 한국어 확정 입력과 서식 | 성공 | textarea의 자동 조합을 실제 Writer 선택에 확정했다. 중복 방지, 취소 시 본문 유지, 받침 업데이트, 좌우 보기 커서, 일반 라틴 입력, 캔버스 실행 취소·다시 실행을 확인했다. ODT에 저장한 문단·문자 스타일도 일치했다. [검증 항목](IME_BRIDGE.md) |
| Linux 실제 입력기 | 성공 | Debian IBus 1.5.32와 IBus Hangul 1.5.5를 임시 디렉터리에서 실행하고 Xvfb의 실제 OS 키 이벤트를 Chromium에 전달했다. `한글` 확정, 받침 삭제 `값 → 갑`, Backspace로 조합을 모두 지울 때 기존 선택 보존, Shift+Space 한글 모드 복귀를 확인했다. 기본 설정의 Escape는 조합을 확정하고 라틴 모드로 전환했다. [수동 절차](IME_TEST_GUIDE.md) |
| Windows·macOS, 캔버스 인라인 조합 | 미검증 / 실패 | 해당 OS는 접근할 수 없었다. 원본 Qt 캔버스에서 직접 조합을 넣는 자동 시험은 이전 결과와 같이 Writer 텍스트를 갱신하지 못했다. 브리지 조합 표시는 별도의 입력란에 있다. |
| 보안과 안정성 | 부분 성공 | 합성 외부 링크 및 연결 이미지가 든 ODT를 열었을 때 외부 HTTP 요청이 없었다. 문서 교체 취소와 잘못된 ODT를 열 때 기존 편집 내용 보존이 통과했다. 매크로 제한과 타임아웃은 설정했으며 실행 및 시간 초과를 유발하는 별도 시험은 미검증이다. |
| CI와 Dependabot | 설정 완료 | 표준 Ubuntu 러너용 오프라인 검사와 수동 Chromium 검사, 주간 그룹을 추가했다. 동일 명령은 로컬에서 실행했다. [CI 가이드](CI_GUIDE.md) |

## 안전한 로컬 동작

문서는 브라우저의 가상 파일 시스템으로 읽고 내려받는다. Writer에 ODT 필터와 `MacroExecutionMode=NEVER_EXECUTE`, `UpdateDocMode=NO_UPDATE`를 지정한다. 서버는 외부 연결과 이미지 로드를 제한하는 CSP와 참조자 제한 헤더를 보낸다. 외부 링크를 사용자가 의도적으로 여는 동작 및 다양한 문서·매크로 포맷은 이번 검증 범위 밖이다. [Writer 열기 경로](../web/validation/office.js) · [합성 외부 참조](../tests/external_fixture.py)

새 파일을 열기 전에 이전 문서의 수정 여부를 확인한다. 변경이 있으면 사용자에게 확인하고, 유효한 새 문서를 연 뒤 이전 문서를 닫는다. 다운로드 후에도 브라우저가 로컬 저장 완료를 확인할 수 없어 수정 경고는 유지한다. Worker 응답에는 요청 ID가 있고 시작 120초, 작업 30초 제한을 둔다. 작업 제한을 넘기면 추가 작업을 잠그고 다시 시작하도록 안내한다. 자동 복구 기능은 범위에 포함하지 않았다. [셸 코드](../web/validation/shell.js)

## 재현과 빌드 판단

```sh
npm ci
CHROMIUM_PATH=/usr/bin/chromium bash tests/run-browser.sh original
CHROMIUM_PATH=/usr/bin/chromium bash tests/run-browser.sh qt
```

로컬 글꼴 실험과 확정 문자열 브리지에는 전체 LibreOffice 빌드가 필요하지 않았다. Qt 제품 패치에는 플러그인 초기화, 브라우저 조합 전달, caret 위치와 관련된 변경 및 Writer WASM 재링크가 필요할 수 있다. 정확한 Qt·Emscripten 출처와 재배포 조건은 Phase 2 이후에도 미확인이다. 전체 빌드, 유료 서비스 사용, 공개 웹 배포와 바이너리 재배포는 수행하지 않았다. [Qt 패치 범위와 자원](QT_FONT_FIX.md#제품-적용-시-빌드-범위) · [출처 조사](PHASE_2_REPORT.md#빌드-출처와-라이선스)

다음 단계는 Windows Microsoft IME와 macOS 두벌식으로 수동 검사하고, 제품에서 사용할 Qt 글꼴 초기화와 입력 경로를 선택하는 것이다.
