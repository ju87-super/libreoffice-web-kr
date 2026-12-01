# Phase 1 프로젝트 분석

조사 기준일은 2026년 11월 30일(KST)이다. Writer의 기본 ODT 작업은 기존 ZetaOffice 배포본으로 검증했다. 한국어 UI와 글꼴 리소스, 실제 IME, 정적 배포, 바이너리 재배포 조건은 제품 채택 전에 확인해야 한다.

**Phase 2 검증 결과.** 동일한 ZetaOffice WASM에 한국어 문자열과 Noto KR 글꼴을 삽입한 로컬 데이터 팩을 시험했다. 도구로 Writer 서식 메뉴의 한글 문자열을 읽었고 엔진의 두 Noto 글꼴과 한국어 ODT 왕복을 검증했다. Qt 메뉴의 한글 글리프 표시와 브라우저 자동 조합 입력은 실패했다. 실제 OS IME와 정확한 Qt·SDK 빌드 출처는 확인이 남았다. 아래 표는 Phase 1 당시의 판정이다. [Phase 2 보고서](PHASE_2_REPORT.md) · [ODT 비교](ODT_COMPATIBILITY.md)

**Phase 3 검증 결과.** 로컬 Qt 파생본에서 상단·하위 메뉴와 대화상자의 한글이 표시됐다. 실험용 입력란으로 실제 Linux IBus 조합과 확정 문자열의 Writer 선택 영역 교체를 확인했다. Windows·macOS, 캔버스 인라인 입력과 바이너리 재배포 권한은 남아 있다. [Phase 3 보고서](PHASE_3_REPORT.md)

## 공식 소스와 버전

| 프로젝트 | 조사한 버전과 안정성 | 구조와 빌드 방식 |
| --- | --- | --- |
| LibreOffice Core · TDF [공식 Git][git-core], [GitHub 미러][core] | 데스크톱 다운로드의 최신 안정판은 **26.8.3**, 이전 계열은 **26.2.7**이다. 26.8.3의 기본 태그 `libreoffice-26.8.3.1`은 `861effc5289d539f15c4c18d1ba8579ffd78728b`다. 조사 시 `master`는 `8d2c7f9d472e7445b58f10df5fb1a365ebbb5573`, `configure.ac`상 27.2 개발 버전이다. TDF WASM 테스트 빌드의 `versionrc`도 이 개발 SHA를 가리켰다. | Writer `sw/`, Calc `sc/`, Impress/Draw `sd/`, UI 백엔드 `vcl/`, 포맷 등록 `filter/`, UNO 브리지 `static/`·`jsuno/`. 데스크톱은 `autogen.sh`와 GNU Make를 사용한다. 브라우저 GUI 빌드는 Emscripten과 Qt WASM을 사용한다. [다운로드][lo-download] · [안정 태그][stable-tag] · [Writer 구조][writer] · [WASM 빌드 README][core-wasm] |
| LibreOffice Translations · [GitHub][translations], [한국어 Weblate][weblate] | `master`의 조사 SHA는 `35aaefd81f01cb2a7d76127288ae17e1821f772a`다. 26.8.3.1 Core가 가리키는 번역 SHA는 `600bf5c2d40a1558843d49b1d2ff5437abde9a3a`다. 같은 Core 버전의 서브모듈을 사용해야 문자열 리소스가 맞는다. Weblate 한국어 집계는 26.8 UI 77%, 도움말 44%이고, master UI 76%, 도움말 44%였다. | `source/ko/sw/messages.po`는 Writer, `source/ko/vcl/messages.po`는 VCL 리소스다. Core 빌드에서 `--with-lang=ko`를 사용하면 기본 `en-US`에 한국어 UI 지원을 추가한다. 실제 패키지에 리소스가 들어가는지 별도로 확인한다. [서브모듈 설정][submodules] · [안정판 Git 링크][stable-l10n] · [Writer PO][writer-po] · [VCL PO][vcl-po] · [빌드 옵션][configure] |
| ZetaJS · [GitHub][zeta] | 최신 정식 릴리스와 npm 버전은 **1.2.0**이며 태그 커밋은 `57360bcb0e7726ffa0e66567c8041261b959f8dd`다. 조사 시 `main`은 `b3dec98af5dc4c059a260afd6db0bf0fe38c6384`다. 시험에서 사용한 예제의 `zeta.js`는 v1.2.0 소스와 바이트가 일치했다. | `source/zeta.js`는 LibreOffice UNO를 JavaScript에 노출하는 래퍼다. `examples/web-office/`는 전체 UI와 로컬 파일 입출력을, `examples/standalone/`는 간단한 Writer UI를 보여 준다. 래퍼는 npm으로 받아 쓸 수 있다. 소스는 `npm ci`와 `npm run build`, Web Office 예제는 해당 README의 `npm install`과 `npm start` 또는 `npm run dist`를 따른다. [릴리스][zeta-release] · [npm 레지스트리][zeta-npm] · [패키지 정의][zeta-package] · [Web Office 예제][zeta-web] · [Standalone 예제][zeta-standalone] |
| Allotropia QtBase · [GitHub][qtbase] | 기본 `dev`는 `98237fe16c092c6bf4b6b8026d5cbfda7b718997`인 Qt 개발 브랜치다. 대상 브랜치는 패치된 **`5.15.2+wasm`**이다. 조사 시 Qt5 상위 저장소 `3d440b7787f9b5ba15e5f8bcd7aef39b388f94fa`가 가리킨 QtBase는 `a320678c85ec8029d5394bcd673d4c208af1de3a`였다. 이 QtBase 커밋은 시험한 바이너리보다 나중이므로 바이너리의 정확한 Qt 버전 조합으로 간주할 수 없다. | `mkspecs/wasm-emscripten/` 및 `src/plugins/platforms/wasm/`을 사용한다. Qt5 상위 저장소에서 `./init-repository --module-subset=qtbase`로 가져오고, 대상 Emscripten에 맞춰 `-xplatform wasm-emscripten -feature-thread`를 지정해 `module-qtbase`를 빌드·설치한다. 플래그는 목표 Core의 README를 따른다. [Qt5 Git 링크][qt5-link] · [WASM 플러그인][qt-plugin] · [Qt 공식 WASM 문서][qt-doc] |
| ZetaOffice · [공식 사이트][zeta-site] | 공개 Web Office 예제가 사용하는 CDN 배포본은 **24.2.8.0.beta1**이다. 패키지의 `versionrc` 및 생성한 ODT의 메타데이터에서 Core 빌드 ID `efaf0670b4d055f838a2849becb10f08aa06a257`을 확인했다. 조사 시 `distro/allotropia/zeta-24-2` 브랜치 끝은 `dced3bc711d18407a2cc2400eb46e8261b663d95`였다. 사이트는 서비스를 오픈 베타로 표시하며 유료 CDN 상품도 안내한다. | 공식 예제는 `soffice.js`, `soffice.wasm`, `soffice.data`, `soffice.data.js.metadata`를 함께 사용한다. ZetaJS README가 제공하는 Core·Qt·Emscripten 브랜치와 실제 파일의 버전, 출처, 라이선스를 대조한다. [Web Office 데모][live-demo] · [CDN 설정과 빌드 소스][zeta-readme] · [Core 빌드 커밋][zeta-binary-core] · [배포 브랜치][zeta-branch] |
| Noto CJK · [GitHub][noto] | 공식 릴리스는 Sans **`Sans2.004`** (`523d033d6cb47f4a80c58a35753646f5c3608a78`), Serif **`Serif2.003`** (`9b0f1436e455d902de067a2501422e5dc71ad16b`)다. 조사 시 `main`은 `f8d157532fbfaeda587e826d4cd5b21a49186f7c`였다. | `Sans/`·`Serif/`에 지역별 OTF, 가변 글꼴, 컬렉션이 있다. 초기에는 공식 Korean OTF Regular를 사용 후보로 둔다. Sans KR Regular 단일 OTF는 16,433,112 B다. 릴리스에서 받으면 글꼴 빌드가 필요 없다. `build-gf.sh`와 `requirements.txt`는 Google Fonts용 빌드 조사 경로다. [Sans 릴리스][noto-sans] · [Serif 릴리스][noto-serif] · [Korean OTF][noto-kr] · [빌드 스크립트][noto-build] |

소스별 라이선스 근거와 배포 의무는 [라이선스 분석](LICENSE_ANALYSIS.md)에 있다.

## Writer 기능 판정

**구현 완료**는 기존 예제에서 이번 조사로 동작을 확인한 범위다. **재사용 가능**은 기존 소스에 구현이 있고 대상 브라우저 조합에서 시험이 남은 상태다. **추가 개발 필요**는 한국어 제품에서 리소스나 통합 코드가 필요한 상태다. **검증 불가**는 조사 환경에서 결론을 낼 증거가 부족했던 상태다. 이 표는 LibreOffice Web KR의 릴리스 준비 상태를 나타내지 않는다.

| 기능 | 판정 | 근거와 검증 범위 |
| --- | --- | --- |
| WASM Writer 실행 | 구현 완료 | ZetaOffice Web Office 예제와 CDN 아티팩트를 루프백에서 제공해 Chromium 156에서 엔진 준비, 캔버스 표시 및 편집을 확인했다. [예제 초기화][zeta-html] |
| ODT 열기·편집·저장 | 구현 완료 | 합성 ODT를 파일 입력으로 열고 영문 텍스트를 추가했다. Blob 다운로드의 ODT MIME과 `content.xml`을 확인했다. [예제 파일·UNO 코드][zeta-thread] |
| 한국어 인터페이스 | 추가 개발 필요 | 공식 한국어 PO를 재사용할 수 있다. TDF 테스트 빌드와 시험한 ZetaOffice 빌드의 `versionrc` 모두 `AllLanguages=en-US`였다. 기존 바이너리에 언어 리소스만 추가하는 방식은 실증이 필요하며, 한국어를 포함한 빌드가 대안이다. [Weblate][weblate] · [빌드 언어 옵션][configure] |
| 한국어 IME 조합 입력 | 검증 불가 | Qt 포크의 WASM 키 이벤트 전달을 확인했다. 실제 OS IME의 조합 시작·갱신·확정·취소, 백스페이스, 커서 동작과 후보창 위치는 시험하지 못했다. [키 이벤트 코드][qt-keys] · [브라우저 조합 이벤트][composition] |
| 한국어 글꼴 탑재 | 추가 개발 필요 | ZetaOffice 데이터의 폰트 파일 목록에는 Noto CJK KR이 없었다. Noto KR을 편집 엔진과 화면에서 사용 가능하게 하고 ODT 재열기와 페이지 나눔을 확인해야 한다. [글꼴 릴리스][noto-sans] · [Qt WASM 글꼴 등록 코드][qt-fonts] |
| 문단·문자 스타일 | 재사용 가능 | Writer 스타일 풀을 활용한다. 선택한 WASM에서 적용, 편집, 재저장 시험이 남았다. [스타일 풀][writer-styles] |
| 다단계 번호 매기기 | 재사용 가능 | Writer의 번호 매기기 코드를 활용한다. 수준 승격·강등, 이어서 번호 매기기, ODT 저장 후 유지 여부를 확인해야 한다. [번호 매기기 코드][writer-lists] |
| 자동 목차·색인 | 재사용 가능 | Writer에서 제목 기반 목차 및 색인을 제공한다. 선택한 빌드의 메뉴 노출, 삽입과 갱신 여부가 미검증이다. [Writer 목차·색인 코드][writer-index] |
| 페이지 레이아웃·여백 | 재사용 가능 | Writer 페이지 스타일과 레이아웃을 활용한다. 용지 크기·여백·페이지 나눔 검증이 남았다. [페이지 기술자 코드][writer-layout] |
| 기존 LibreOffice 문서 호환성 | 검증 불가 | 저장한 합성 ODT 한 건을 데스크톱 LibreOfficeDev 26.8 alpha에서 다시 열어 편집한 텍스트를 확인했다. 기존 실사용 ODT의 스타일·레이아웃, 양방향 왕복, DOCX 등의 호환성은 시험 범위를 벗어났다. [ODT 필터 등록][writer8] · [ODF 내보내기 테스트][odf-tests] |
| 브라우저 로컬 저장소·파일 접근 | 파일 선택·다운로드 구현 완료 / 영속 저장 추가 개발 필요 | `input[type=file]`과 다운로드 대체 경로는 시험했다. 예제의 File System Access API 경로와 제품의 OPFS·IndexedDB, 권한 만료 및 복구 동작은 별도 검증이 필요하다. [예제 파일 코드][zeta-html] · [브라우저 파일 API][file-api] |
| 문서 처리 서버 없는 실행 | 구현 완료 | 루프백의 정적 서버는 에셋만 제공했다. 기록된 페이지 요청은 같은 출처였고, 시험 중 HTTP 쓰기 요청은 관찰되지 않았다. 정적 호스팅의 초기 로딩과 완전한 오프라인 동작은 별도 검증 대상이다. [예제 파일·UNO 코드][zeta-thread] |

### 실행 증거

- Chromium **156.0.8078.79**, Debian 13. 공식 Web Office 예제의 WASM 기본 URL만 루프백의 절대 URL로 바꿨다. 로컬 HTTP 서버는 COOP `same-origin`, COEP `require-corp`와 WASM MIME을 설정했다. `crossOriginIsolated === true` 및 `typeof SharedArrayBuffer === 'function'`을 관찰했다. 공개 데모의 직접 브라우저 접속은 이 환경에서 인증서 오류가 발생해, 검증된 HTTPS 다운로드를 사용한 로컬 재현으로 진행했다.
- 입력 ODT에는 `Phase1Original` 한 문단을 넣었다. 브라우저에서 문단 앞에 `Phase1Edited-`를 입력해 다운로드했다. ODT ZIP 검사와 데스크톱 LibreOffice의 텍스트 변환에서 모두 `Phase1Edited-Phase1Original`을 확인했다. 생성기 값은 `ZetaOffice/24.2.8.0.beta1$Emscripten_x86 LibreOffice_project/efaf0670b4d055f838a2849becb10f08aa06a257`였다.
- 아래 해시는 HTTPS 다운로드용 Brotli 인코딩을 해제한 파일의 SHA-256이다. `zetaoffice_latest`는 바뀔 수 있으므로 이후 시험에서 다시 기록한다. [공식 예제][live-demo] · [CDN 파일][zeta-cdn]

| 파일 | SHA-256 |
| --- | --- |
| `soffice.js` | `5143e5354f470b87f86ba272bcfef857bd13e6f07b59666e48a7ccb89643cd77` |
| `soffice.wasm` | `9ebd9a487e849a24b9c69f843ebdb451709c27b7722c010e36846433474a5bd4` |
| `soffice.data` | `3dab0a5448e599dccc1b1e69f4f86ea9eb30777c3f1ed7b9c386a5f4163e361c` |
| `soffice.data.js.metadata` | `5d9d909d0b9b38443c0f19704032d0fc12d654f6c9c24c2c3b237739c4848ae3` |

## 빌드와 배포

### 바이너리 재사용과 소스 빌드 조건

| 경로 | 관찰 결과와 사용 범위 |
| --- | --- |
| Allotropia CDN | 초기 Writer 실험의 우선 후보이며 이번 ODT 시험에 사용했다. `soffice.wasm`과 `soffice.data`의 응답 크기는 Brotli 기준 각각 36,279,250 B, 15,891,013 B였다. 압축을 풀면 각각 161,667,499 B, 99,520,604 B다. CDN은 WASM MIME, CORS `*`, CORP `cross-origin`을 반환했다. `zetaoffice_latest`에는 버전 불변성이나 무료 운영 보장이 확인되지 않았다. [공식 FAQ][zeta-faq] · [CDN WASM][zeta-cdn] |
| TDF WASM 테스트 서버 | 공식 Wiki가 안내하는 개발 빌드다. WASM 157,612,046 B, 데이터 86,757,846 B, JS 838,822 B를 HEAD 응답에서 확인했다. 데이터 매니페스트와 HTTP Range로 Core `master` 빌드 ID 및 영어 리소스를 확인했다. TDF 대상으로는 다운로드 메타데이터만 확인했다. 공식 데스크톱 다운로드에는 정식 브라우저 WASM 패키지가 제시되지 않았다. [TDF WASM 문서][tdf-wiki] · [테스트 서버][tdf-test] · [테스트 매니페스트][tdf-meta] · [정식 데스크톱 다운로드][lo-download] |

- **현행 TDF 소스 빌드 기준**은 Core `master` README의 Emscripten **4.0.10**, 패치된 Qt **5.15.2**, `--with-distro=LibreOfficeWASM32`다. `QT5DIR`을 설정하고 `--with-wasm-module=writer`로 대상으로 삼는다. Core 문서는 `workdir/installation/LibreOffice/emscripten`을 배포 출력 경로로 안내한다. Qt5에서 필요한 `-sSUPPORT_LONGJMP=wasm` 등은 해당 README를 따른다. 최신 Qt 6 SDK 문서는 WASM 개념과 브라우저 요구 사항을 확인하는 데 참고한다. [WASM 빌드 README][core-wasm] · [distro 설정][distro-wasm] · [configure.ac][configure] · [Qt 문서][qt-doc]
- **ZetaOffice 빌드 재현 기준**에는 서로 다른 안내가 있다. 바이너리의 Core SHA에 있는 WASM README는 Emscripten **3.1.46**, ZetaJS v1.2.0 README의 CDN 소스 안내는 Allotropia의 **`fixed-3.1.65`** 브랜치(`949ee1d40467b80e90a9fdc67155d443426fef2d`)를 가리킨다. 실제 바이너리의 Emscripten·Qt SHA와 플래그는 재빌드 전에 확인해야 한다. [빌드 커밋 README][zeta-exact-wasm] · [ZetaJS 소스 안내][zeta-readme] · [emscripten 포크][ems-fork]
- **빌드 전환 지점**은 한국어 리소스를 기존 런타임에 통합할 방법이 없거나, IME 패치·모듈 옵션·재현 가능한 배포본이 필요할 때다. Writer 한 모듈을 대상으로 해도 공용 Core와 외부 라이브러리를 교차 빌드한다. UI 없는 Core WASM은 Qt 없이 빌드할 수 있지만 자체 편집 UI가 필요하므로 첫 Writer 후보에서 제외했다. [Core 빌드 지침][core-wasm]
- **빌드 자원 추정**은 실측치가 아니다. 최초 콜드 빌드를 계획할 때 8~16 vCPU에서 **4~12시간**, RAM **32~64 GB**, 여유 SSD **80~150 GB**를 가정한다. 상위 문서는 일부 링크 설정에서 **64 GB RAM** 가능성을 언급한다. 작업 트리, 외부 소스, 호스트 도구, WASM 링크 결과와 캐시를 함께 계산했다. 표준 공개 GitHub Actions Linux 러너는 **4 vCPU, 16 GB RAM, SSD 14 GB**, GitHub 호스팅 작업 한 건 제한은 **6시간**이다. 무료 표준 러너는 문서 검사와 프런트엔드·기존 바이너리 스모크 테스트에 적합하다. 전체 빌드가 필요하면 디스크 확보, 최대 RSS와 링크 시간 측정 후 적합한 자체 호스팅 러너 또는 별도 빌드 장비를 결정한다. [Core 링크·Docker 지침][core-wasm] · [러너 사양][runners] · [Actions 작업 제한][action-limits]

### 브라우저 격리와 정적 호스팅

스레드가 켜진 Emscripten은 Web Workers와 `SharedArrayBuffer`를 사용한다. HTTPS의 최상위 문서에 `Cross-Origin-Opener-Policy: same-origin`과 `Cross-Origin-Embedder-Policy: require-corp`를 설정하고, 배포 후 `crossOriginIsolated`를 검사한다. 다른 출처의 스크립트·WASM·폰트는 요청 방식에 맞는 CORS 또는 CORP를 제공해야 한다. Worker와 데이터 파일도 실제 응답 헤더를 확인한다. `application/wasm`을 지정하고, 사전 압축 파일에는 실제 압축에 맞는 `Content-Encoding`을 설정한다. 스레드 없는 빌드를 고려할 경우 별도 패키지와 시험이 필요하다. [Emscripten pthreads][ems-threads] · [SharedArrayBuffer][sab] · [예제 헤더][zeta-web]

| 호스팅 | 무료 한도와 가능성 |
| --- | --- |
| GitHub Pages | 게시 사이트 **1 GB**, 월 트래픽 소프트 한도 **100 GB**, 배포 시간 제한 **10분**이다. Git 저장소에 직접 넣는 파일은 **100 MiB**를 넘을 수 없다. Actions 아티팩트 경로를 쓰더라도 Pages 문서에서 필요한 응답 헤더를 직접 지정하는 옵션을 확인하지 못했다. 문서 사이트에 적합하며, 스레드 편집기 배포 후보는 헤더를 검증할 수 있는 서비스로 잡는다. [Pages 제한][pages] · [Git 파일 제한][git-files] · [Pages 아티팩트 액션][pages-upload] |
| Firebase Hosting Spark | 저장 공간 **10 GB**, 월 전송 **10 GB**, 파일당 **2 GB 미만**이다. `firebase.json`에서 헤더를 설정할 수 있다. 후보 파일을 동일 출처에 둘 수 있어 자체 호스팅 시험의 우선 후보다. Zeta Brotli의 WASM·데이터만 기준으로 콜드 로드 약 **190회/월** 규모다. 압축 미적용, JS, 글꼴 및 기타 파일은 가용 로드 수를 줄인다. [사용량][firebase] · [파일 제한][firebase-file] · [헤더 설정][firebase-headers] |
| Cloudflare Pages + R2 | Pages Free에서 `_headers`를 사용할 수 있다. 파일당 **25 MiB** 제한으로 시험한 Zeta WASM은 Brotli 상태에서도 Pages 단독 배포가 어렵다. R2 Standard 무료량은 **10 GB-month**, 월 Class A **100만**, Class B **1,000만** 요청이며 인터넷 송신료는 무료다. 공개 R2 개발 URL에는 호출 제한이 있어 운영용 사용자 도메인과 교차 출처 설정, 과금 조건을 확인해야 한다. [Pages 제한][cf-pages] · [헤더][cf-headers] · [R2 요금][cf-r2] · [공개 버킷][cf-public] |
| Netlify Free | `_headers`로 헤더를 구성한다. 월 **300 크레딧**에 배포, 대역폭, 웹 요청이 함께 들어가며, 현재 대역폭은 **20 크레딧/GB**다. 무료 한도를 전부 전송에 쓴다고 가정하면 최대 15 GB이며 실제 가용량은 더 작다. 큰 파일 업로드와 Brotli 헤더는 배포 전 확인한다. [요금][netlify] · [헤더 설정][netlify-headers] |

[git-core]: https://git.libreoffice.org/core/
[core]: https://github.com/LibreOffice/core
[lo-download]: https://www.libreoffice.org/download/
[stable-tag]: https://github.com/LibreOffice/core/releases/tag/libreoffice-26.8.3.1
[writer]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/sw/README.md
[core-wasm]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/static/README.wasm.md
[configure]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/configure.ac
[distro-wasm]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/distro-configs/LibreOfficeWASM32.conf
[translations]: https://github.com/LibreOffice/translations
[weblate]: https://translations.documentfoundation.org/languages/ko/
[submodules]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/.gitmodules
[stable-l10n]: https://api.github.com/repos/LibreOffice/core/contents/translations?ref=libreoffice-26.8.3.1
[writer-po]: https://github.com/LibreOffice/translations/blob/35aaefd81f01cb2a7d76127288ae17e1821f772a/source/ko/sw/messages.po
[vcl-po]: https://github.com/LibreOffice/translations/blob/35aaefd81f01cb2a7d76127288ae17e1821f772a/source/ko/vcl/messages.po
[zeta]: https://github.com/allotropia/zetajs
[zeta-release]: https://github.com/allotropia/zetajs/releases/tag/v1.2.0
[zeta-npm]: https://registry.npmjs.org/zetajs/latest
[zeta-package]: https://github.com/allotropia/zetajs/blob/v1.2.0/package.json
[zeta-web]: https://github.com/allotropia/zetajs/tree/v1.2.0/examples/web-office
[zeta-html]: https://github.com/allotropia/zetajs/blob/v1.2.0/examples/web-office/index.html
[zeta-thread]: https://github.com/allotropia/zetajs/blob/v1.2.0/examples/web-office/office_thread.js
[zeta-standalone]: https://github.com/allotropia/zetajs/tree/v1.2.0/examples/standalone
[zeta-readme]: https://github.com/allotropia/zetajs/blob/v1.2.0/README.md#using-with-an-own-build
[zeta-site]: https://zetaoffice.net/
[zeta-faq]: https://zetaoffice.net/#faq
[live-demo]: https://zetaoffice.net/demos/web-office/
[zeta-cdn]: https://cdn.zetaoffice.net/zetaoffice_latest/soffice.wasm
[zeta-binary-core]: https://github.com/LibreOffice/core/commit/efaf0670b4d055f838a2849becb10f08aa06a257
[zeta-exact-wasm]: https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/static/README.wasm.md
[zeta-branch]: https://git.libreoffice.org/core/+/refs/heads/distro/allotropia/zeta-24-2
[ems-fork]: https://github.com/allotropia/emscripten/commit/949ee1d40467b80e90a9fdc67155d443426fef2d
[qtbase]: https://github.com/allotropia/qtbase
[qt5-link]: https://github.com/allotropia/qt5/tree/3d440b7787f9b5ba15e5f8bcd7aef39b388f94fa
[qt-plugin]: https://github.com/allotropia/qtbase/tree/a320678c85ec8029d5394bcd673d4c208af1de3a/src/plugins/platforms/wasm
[qt-keys]: https://github.com/allotropia/qtbase/blob/a320678c85ec8029d5394bcd673d4c208af1de3a/src/plugins/platforms/wasm/qwasmeventtranslator.cpp
[qt-fonts]: https://github.com/allotropia/qtbase/blob/a320678c85ec8029d5394bcd673d4c208af1de3a/src/plugins/platforms/wasm/qwasmfontdatabase.cpp
[qt-doc]: https://doc.qt.io/qt-6/wasm.html
[noto]: https://github.com/notofonts/noto-cjk
[noto-sans]: https://github.com/notofonts/noto-cjk/releases/tag/Sans2.004
[noto-serif]: https://github.com/notofonts/noto-cjk/releases/tag/Serif2.003
[noto-kr]: https://github.com/notofonts/noto-cjk/tree/Sans2.004/Sans/OTF/Korean
[noto-build]: https://github.com/notofonts/noto-cjk/blob/f8d157532fbfaeda587e826d4cd5b21a49186f7c/build-gf.sh
[writer-styles]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/sw/source/core/doc/DocumentStylePoolManager.cxx
[writer-lists]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/sw/source/core/doc/docnum.cxx
[writer-index]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/sw/source/core/tox/tox.cxx
[writer-layout]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/sw/source/core/doc/docdesc.cxx
[writer8]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/filter/source/config/fragments/filters/writer8.xcu
[odf-tests]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/sw/qa/extras/odfexport/odfexport.cxx
[tdf-wiki]: https://wiki.documentfoundation.org/Development/WASM
[tdf-test]: https://wasm-test.libreoffice.org/
[tdf-meta]: https://wasm-test.libreoffice.org/soffice.data.js.metadata
[runners]: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
[action-limits]: https://docs.github.com/en/actions/reference/limits
[pages]: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
[pages-upload]: https://github.com/actions/upload-pages-artifact
[git-files]: https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github
[firebase]: https://firebase.google.com/docs/hosting/usage-quotas-pricing
[firebase-file]: https://firebase.google.com/docs/reference/hosting/rest/v1beta1/sites.versions/populateFiles
[firebase-headers]: https://firebase.google.com/docs/hosting/full-config#headers
[cf-pages]: https://developers.cloudflare.com/pages/platform/limits/
[cf-headers]: https://developers.cloudflare.com/pages/configuration/headers/
[cf-r2]: https://developers.cloudflare.com/r2/pricing/
[cf-public]: https://developers.cloudflare.com/r2/buckets/public-buckets/
[netlify]: https://www.netlify.com/pricing/
[netlify-headers]: https://docs.netlify.com/manage/routing/headers/
[ems-threads]: https://emscripten.org/docs/porting/pthreads.html
[sab]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer
[file-api]: https://developer.mozilla.org/en-US/docs/Web/API/File_System_API
[composition]: https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionstart_event
