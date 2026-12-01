# Writer 빌드·배포 전략

## 기존 바이너리와 공식 테스트 빌드

| 경로 | 2026년 12월 1일 확인 |
| --- | --- |
| ZetaOffice 24.2.8.0.beta1 | 원본 WASM은 Phase 2 SHA-256에 고정돼 있다. Phase 3 로컬 파생본은 Qt가 읽는 UTF-16 글꼴 경로 한 곳을 교체한다. 공급자의 CDN WASM 응답 크기는 36,279,250 B였다. 두 형태 모두 ZetaJS 1.2.0과 동일한 Phase 4 Writer 입력·저장 경로를 사용한다. |
| TDF 공식 WASM 테스트 | WASM 157,618,497 B, 데이터 86,757,846 B를 확인했다. 데이터의 `versionrc`는 Core `c3616379c3b5015550cc1b793ee1ed5ad7ebd086` 및 `AllLanguages=en-US`다. 다운로드한 테스트 화면과 파일을 로컬 격리 서버에 두었을 때 Chromium에서 Qt 캔버스가 시작됐다. 한국어 데이터, ZetaJS 통합, 전체 ODT·IME 호환성은 이 빌드에서 시험하지 않았다. |

[TDF 테스트 서버](https://wasm-test.libreoffice.org/) · [TDF Core 빌드](https://github.com/LibreOffice/core/commit/c3616379c3b5015550cc1b793ee1ed5ad7ebd086) · [ZetaOffice CDN](https://cdn.zetaoffice.net/zetaoffice_latest/soffice.wasm)

## 소스 적용 경로

[Qt 패치 초안](../tools/writer/patches/qt5-wasm-application-font.patch)은 QtBase 후보 `bfa6bd454173ec133b70a195d6adf930d3053a3a`에 `git apply --check`가 통과했다. Qt WASM 플랫폼 글꼴 초기화에서 기존 DejaVu·Vera 로딩을 유지하고, 지정된 가상 경로의 Noto 글꼴을 FreeType 플랫폼 데이터베이스에 추가한다. `QFontDatabase` 초기화 중에 상위 API를 다시 호출하면 재진입할 수 있어, 초안은 같은 초기화 단계의 플랫폼 등록 함수를 사용한다. 통합 시 `QApplication`이 준비된 이후 `QFontDatabase::addApplicationFont()`를 호출하는 VCL 초기화 대안도 비교한다. Noto 등록 성공과 한글 폴백 순서가 달라지는 환경은 컴파일 후 검증이 필요하다. [Qt 소스](https://github.com/allotropia/qtbase/blob/bfa6bd454173ec133b70a195d6adf930d3053a3a/src/plugins/platforms/wasm/qwasmfontdatabase.cpp)

Qt 플랫폼 플러그인은 정적으로 연결된다. 재현 가능한 기존 빌드 입력을 확보하면 영향을 받는 QtBase 타깃과 Writer WASM 링크를 재실행하는 범위부터 검토한다. 최신 TDF Core 안내는 Qt 5.15.2와 Emscripten 4.0.10을 명시한다. 호환되는 재사용 오브젝트가 없으면 Writer 대상 콜드 빌드가 필요할 수 있다. Phase 1의 자원 계획치인 8~16 vCPU, RAM 32~64 GB, SSD 80~150 GB, 4~12시간은 실측값이 아니며 Qt 부분 빌드 수치도 없다. 전체 엔진 빌드는 Phase 4에서 실행하지 않았다. [WASM 빌드 안내](https://github.com/LibreOffice/core/blob/c3616379c3b5015550cc1b793ee1ed5ad7ebd086/static/README.wasm.md)

실험용 바이너리 경로 변경은 원본 해시·내부 문자열에 결합된다. 정식 배포는 정적 링크의 정확한 입력과 라이선스 조건을 확인한 뒤 판단한다. 네이티브 Qt/VCL 인라인 IME의 배포판에는 Qt 입력 컨텍스트나 VCL 이벤트를 수정한 재링크 경로가 필요할 수 있다. HTML 오버레이 검증에는 그 작업이 필요하지 않았다.

## 대응 소스와 배포 조건

Core의 빌드 ID는 `efaf0670b4d055f838a2849becb10f08aa06a257`에 대응한다. 공급자의 소스 안내, Qt 후보 시점 및 Emscripten 3.1.46과 공급자 `fixed-3.1.65` 경로는 비교했으나 동일 바이너리를 재현하는 Qt·SDK SHA, 빌드 플래그, 전체 대응 소스 목록은 확인되지 않았다. 공급자 FAQ는 오픈 베타와 유료 CDN 상품을 안내한다. 공개 데모 URL과 직접 재배포 권한은 별도로 확인한다. Core의 MPL 고지, Qt의 구성요소별 GPL·LGPL 또는 상용 조건, Noto OFL은 구분한다. 출처와 적용 조건을 확인할 때까지 외부 배포를 보류한다. [공식 ZetaJS 소스 안내](https://github.com/allotropia/zetajs/blob/v1.2.0/README.md#using-with-an-own-build) · [공급자 FAQ](https://zetaoffice.net/#faq) · [라이선스 분석](LICENSE_ANALYSIS.md) · [앞선 출처 조사](PHASE_2_REPORT.md#빌드-출처와-라이선스)

## 무료 정적 호스트 요구 사항

HTTPS, COOP `same-origin`, COEP `require-corp`, WASM MIME, Worker 및 데이터 파일의 같은 출처 또는 적절한 CORS/CORP가 필요하다. Cloudflare Pages의 파일당 25 MiB는 두 WASM 응답보다 작다. Firebase Hosting Spark의 저장·전송 무료 한도는 각 10 GB이며 사용자 지정 헤더가 있는 후보로 남는다. GitHub Pages의 공개 문서에는 필요한 임의 응답 헤더를 직접 설정하는 옵션을 확인하지 못했다. 실제 서비스 배포와 가격·사용량 검증은 수행하지 않았다. [Cloudflare Pages 제한](https://developers.cloudflare.com/pages/platform/limits/) · [Firebase 무료 한도](https://firebase.google.com/docs/hosting/usage-quotas-pricing) · [Firebase 헤더](https://firebase.google.com/docs/hosting/full-config#headers) · [GitHub Pages 제한](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
