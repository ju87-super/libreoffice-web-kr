# Phase 2 · Writer 한국어 기술 검증

2026년 11월 30일(KST)에 PR #1이 병합됐음을 확인했다. 병합 커밋 `2a7af7396b5018946d6c17c1f7a0649e548328b5`를 가져와 Phase 2를 시작했다. 시험 환경은 Debian 13, Chromium 156.0.8078.79, Playwright 1.62.1, LibreOfficeDev 26.8.0.0.alpha0 제품 바이너리였다. Writer WASM은 Phase 1에서 사용한 ZetaOffice 24.2.8.0.beta1과 ZetaJS 1.2.0이었다. TDF 정식 데스크톱 릴리스와 Windows·macOS는 이번 환경에 없었다. [PR #1](https://github.com/ju87-super/libreoffice-web-kr/pull/1)

## 결과

| 항목 | 판정 | 실제 결과 |
| --- | --- | --- |
| 원본 검증과 로컬 실행 | 성공 | Phase 1의 엔진 해시 4개를 재현했다. 손상된 캐시 파일이 SHA-256 검사에서 거부되는 것도 확인했다. 루프백 서버에서 COOP `same-origin`, COEP `require-corp`, WASM MIME `application/wasm`을 확인했다. Chromium은 `crossOriginIsolated === true`와 `SharedArrayBuffer` 사용 가능을 보고했다. |
| Writer ODT 입출력 | 성공 | 합성 ODT를 브라우저에서 열어 실제 키 입력 후 다운로드했다. 데스크톱 Writer로 열어 저장한 뒤 브라우저에서 다시 열고 편집·저장했다. 테스트 중 외부 출처 HTTP 요청은 관찰되지 않았다. [ODT 비교](ODT_COMPATIBILITY.md) |
| Writer 한국어 문자열 | 성공 | 동일 Core의 공식 번역과 설치 언어 등록을 적용했다. 원본과 동일한 WASM으로 `ko`에서 UNO의 Writer 서식 메뉴 값이 `서식(~O)`임을 확인했다. [한국어 리소스](KOREAN_LOCALIZATION.md) |
| Qt 메뉴 글리프와 전체 한국어 UI | 실패 / 미검증 | 상단 메뉴 한글이 네모로 표시됐다. 전체 메뉴와 대화상자의 번역 범위 및 다른 브라우저는 미검증이다. [한국어 리소스](KOREAN_LOCALIZATION.md#결과) |
| Noto KR 문서 글꼴 | 성공 | Writer 엔진 목록, 브라우저 캔버스 본문, 웹·데스크톱 PDF의 Sans·Serif 포함과 ODT 글꼴 참조 유지 여부를 확인했다. [ODT 비교](ODT_COMPATIBILITY.md) |
| 한글 조합 자동화 | 실패 | HTML 대조군은 조합 이벤트를 받았다. DevTools 및 합성 조합 이벤트에서 Writer 문서 텍스트가 변하지 않았다. [IME 가이드](IME_TEST_GUIDE.md) |
| 실제 OS IME와 공개 재배포 조건 | 미검증 | 실제 Windows·macOS OS 입력, 정확한 Qt·SDK 빌드 출처, CDN 바이너리 재배포 조건의 확인이 남았다. |

## 재현 명령

Python 3.11 이상, HTTPS 및 Brotli 지원 curl, Node.js 20 이상, Chromium과 데스크톱 LibreOffice를 사용한다. PDF 비교에는 Poppler의 `pdfinfo`, `pdftotext`, `pdffonts`, `pdftoppm`을 사용한다. 데스크톱 PDF 비교 머신에는 공식 Noto CJK KR 두 글꼴도 설치한다.

```sh
npm ci
python3 tools/writer/validate.py fetch
python3 tools/writer/validate.py serve --locale ko
```

다른 터미널에서 다음을 실행한다. 시스템 Chromium을 지정할 때는 `CHROMIUM_PATH`에 실행 파일 경로를 넣는다. Playwright 번들 브라우저를 쓰려면 `npx playwright install chromium`으로 설치하고 해당 변수를 생략한다.

```sh
CHROMIUM_PATH=/usr/bin/chromium npm test
python3 tests/check_odt.py .phase2/evidence/web/saved.odt \
  --pdf .phase2/evidence/web/writer.pdf --marker WebWriter-
```

수동으로 보려면 `http://127.0.0.1:8765/`에서 `tests/fixtures/korean-writer.odt`를 연다. 서버는 지정된 HTML·JS와 런타임 파일만 제공하며 루프백에서 수신한다. [데스크톱 왕복 재현](ODT_COMPATIBILITY.md#재현) · [영어 대조군](KOREAN_LOCALIZATION.md)

[다운로드 매니페스트](../tools/writer/assets.json)는 공식 URL, 버전별 커밋 및 SHA-256을 기록한다. `fetch`와 `serve` 모두 원본의 다운로드·캐시 해시를 검사한다. CDN의 `latest` 내용이 바뀌면 실행이 중단된다. 파생 데이터와 출력은 Git에서 제외한 `.phase2/` 아래에 만든다. 다운로드 및 파생 바이너리를 공개하지 않았으며 전체 LibreOffice 빌드와 외부 호스팅 배포도 수행하지 않았다.

## 빌드 출처와 라이선스

- **Core와 번역.** `versionrc` 및 생성한 ODT의 빌드 ID는 `efaf0670b4d055f838a2849becb10f08aa06a257`다. 번역은 해당 커밋의 Git 링크 `5acb9e94995b78727200faa5d89f2d8b72002e2e`다. 공식 TDF 라이선스 안내와 실제 번역 파일의 고지를 대조했다. 한국어 PO는 해시로 내려받아 로컬에서 사용한다. [Core](https://github.com/LibreOffice/core/commit/efaf0670b4d055f838a2849becb10f08aa06a257) · [TDF 라이선스](https://www.libreoffice.org/licenses/)
- **Qt.** CDN의 2025-05-13 파일 수정 시각보다 앞선 공개 Qt5 후보 `ef8f25c8517735715c3ac123787a99ea4bc4c8c4`의 QtBase Git 링크는 `bfa6bd454173ec133b70a195d6adf930d3053a3a`다. 후보 소스의 WASM 플러그인 파일에는 GPL 계열 또는 상용 조건 표시가 있다. 파일 수정 시각과 Git 기록은 빌드 입력을 확정할 증거가 아니다. [Qt5 Git 링크](https://api.github.com/repos/allotropia/qt5/contents/qtbase?ref=ef8f25c8517735715c3ac123787a99ea4bc4c8c4) · [GPL 표시](https://github.com/allotropia/qtbase/blob/bfa6bd454173ec133b70a195d6adf930d3053a3a/src/plugins/platforms/wasm/qwasmcompositor.cpp)
- **Emscripten.** Core 빌드 ID의 README는 3.1.46을, ZetaJS CDN 출처 안내는 `fixed-3.1.65`의 공개 커밋 `949ee1d40467b80e90a9fdc67155d443426fef2d`를 가리킨다. 시험한 WASM에는 툴체인을 식별할 `producers` 섹션이 없었고, CDN에서 조사한 `buildinfo.json`, `manifest.json`, `LICENSE`, `LICENSE.html`은 HTTP 404였다. 정확한 SDK·Qt SHA와 빌드 플래그는 미확인이다. [Core README](https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/static/README.wasm.md) · [ZetaJS 출처 안내](https://github.com/allotropia/zetajs/blob/v1.2.0/README.md#using-with-an-own-build) · [Emscripten 포크](https://github.com/allotropia/emscripten/commit/949ee1d40467b80e90a9fdc67155d443426fef2d)
- **재배포.** ZetaJS의 MIT 및 Noto의 OFL 고지, Core에 포함된 구성요소와 Qt 링크 의무를 각각 검토했다. 정확한 바이너리의 대응 소스와 배포 범위가 확인될 때까지 원본과 파생 데이터 팩의 공개 게시를 보류한다. [라이선스 분석](LICENSE_ANALYSIS.md)

## 다음 검증

실제 Windows·macOS 입력기로 조합 실패를 재현하고, Qt 이벤트 경로와 브라우저의 입력 요소 연결을 확인한다. Writer 본문에서 성공한 Noto 등록과 별도로 Qt 메뉴의 폴백 경로를 검증한다. 공개 배포를 결정하기 전에 재현 가능한 Qt·SDK 출처와 대응 소스를 확보하고, 데스크톱 안정판 및 Firefox에서도 한국어 ODT를 시험한다.
