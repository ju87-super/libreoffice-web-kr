# LibreOffice Web KR 아키텍처

Writer가 ODT의 문서 모델, 편집, 화면 배치, 저장을 담당한다. 초기 검증에는 기존 Qt WASM 화면과 ZetaJS Web Office 예제를 활용한다. 웹 셸은 한국어 파일 명령, 상태 표시, 브라우저 권한 처리를 맡는다. 배포본과 라이선스 채택은 후속 실험에서 결정한다. [Web Office 예제][web-office] · [Core WASM 문서][core-wasm]

Phase 2에서는 원본 WASM·로더의 SHA-256을 유지하고 한국어 문자열 및 문서 글꼴을 넣은 임시 데이터 팩을 로컬에서 만들었다. ODT 바이트를 브라우저 내부에서 처리해 열기·편집·저장을 시험했다. 문서 글꼴은 VCL에 등록됐고 Qt 메뉴에서는 한글 글리프가 네모로 표시됐다. 다음 실험에서 실제 OS IME와 Qt 메뉴 폴백을 확인한다. [재현 환경](PHASE_2_REPORT.md) · [한국어 리소스](KOREAN_LOCALIZATION.md) · [IME 시험](IME_TEST_GUIDE.md)

Phase 3에서는 루프백 검증 전용 옵션을 추가했다. 글꼴 옵션은 원본으로부터 파생한 로컬 WASM에서 Qt 글꼴 한 경로를 변경한다. 입력 옵션은 textarea의 확정 문자열을 Worker에 전달해 Writer 현재 선택에서 편집한다. Linux IBus는 확인했고 제품의 캔버스 인라인 입력과 공개 배포 방식은 남아 있다. [Phase 3 보고서](PHASE_3_REPORT.md)

## 실행 구성

```mermaid
flowchart LR
    user["사용자와 OS 입력기"] --> shell["한국어 웹 셸"]
    user --> canvas["Qt Writer 캔버스"]
    host["정적 호스트 · 버전 고정 에셋"] --> shell
    host --> runtime["LibreOffice WASM · Emscripten Worker"]
    shell --> files["파일 선택 · 다운로드 · 선택형 복구"]
    files <-->|"ODT 바이트"| fs["WASM 가상 파일 시스템"]
    fs <--> runtime
    shell <-->|"요청 · 결과 · 오류"| bridge["ZetaJS · UNO 연결"]
    bridge <--> runtime
    runtime <--> canvas
```

| 구성 | 책임과 제안 |
| --- | --- |
| 정적 호스트 | HTML·JS와 버전이 맞는 WASM, 데이터, 메타데이터, 폰트를 전달한다. 공개 시험은 동일 출처가 가능한 Firebase Hosting Spark를 우선 검토한다. 대체 출처가 필요하면 CORS·CORP를 실제 응답에서 확인한다. 문서 요청을 처리할 API나 계정 서비스는 MVP 범위에서 제외한다. [배포 분석](PROJECT_ANALYSIS.md#브라우저-격리와-정적-호스팅) |
| 웹 셸 | `lang="ko"`인 한국어 화면에서 열기·다운로드, 로딩과 실패를 안내한다. 먼저 공유 메모리 사용 가능 여부와 런타임 준비 신호를 확인한다. 접근 가능한 기본 HTML 파일 컨트롤을 제공하고 캔버스로 포커스를 넘긴다. [브라우저 파일 API][file-api] · [SharedArrayBuffer][sab] |
| 런타임 및 연결 | Qt 캔버스와 Worker가 초기화될 때까지 문서 작업을 대기시킨다. Web Office 예제의 `Module.uno_main`과 메시지 포트를 출발점으로 사용한다. 요청 ID와 성공·오류 결과를 전달하고, 열기·저장·닫기를 순서대로 처리한다. 창당 문서 하나로 시작하며 교체·종료 시 UNO 문서, 가상 파일, 객체 URL을 정리한다. [예제 HTML][web-html] · [예제 Worker][web-thread] |
| 문서 편집 | Writer 메뉴·단축키와 UNO를 우선 사용한다. 스타일, 번호 매기기, 목차, 여백을 시험한 후 필요한 명령에만 한국어 안내를 제공한다. ODT 저장 후에도 Writer 문서 모델과 사용자 파일 정보가 유지되도록 확인한다. [Writer 모듈][writer] · [ODT 필터][writer8] |

## 파일 흐름과 사용자 데이터

1. 사용자가 ODT를 선택하면 파일 바이트를 읽어 문서 세션별 WASM 가상 경로에 쓴다. 표시 파일명은 가상 경로와 별도로 관리한다. UNO로 ODT를 열며 손상 문서, 지원 범위 밖의 파일, 권한 거부를 한국어로 표시한다. [예제 파일 열기][web-thread]
2. 저장 시 Writer가 파일을 내보낸 뒤 최종 바이트를 읽어 다운로드한다. 선택적으로 `FileSystemFileHandle.createWritable()`을 사용해 원본 경로에 저장한다. 저장·`close()` 완료 후 성공을 표시하고 취소나 실패 시 편집 중인 문서를 유지한다. 파일 API 지원과 권한은 실행 시 확인한다. [예제 열기·저장][web-html] · [File System Access][file-picker]
3. 복구가 필요해지면 사용자 동의 후 OPFS에 복구본을 저장하고 복구본 목록과 삭제 기능을 제공한다. 편집 중인 메모리의 가상 파일은 새로고침 후 유지되지 않는다. 브라우저 저장소는 출처에 묶이고 사용자 설정, 용량, 비공개 세션에 따라 달라진다. OPFS가 없는 환경에서는 파일 다운로드 경로를 유지한다. [OPFS][opfs] · [저장소 한도][quota]
4. 정적 에셋 요청에 문서 바이트·이름·내용을 포함하지 않는다. 합성 문서로 네트워크 요청을 관찰하고 외부 링크, 외부 이미지, 매크로가 열기 과정에서 일으키는 동작을 검사한다. 문서에서 시작한 외부 요청은 기본적으로 제한한다. [Emscripten 파일 시스템][ems-fs] · [LibreOffice 매크로 보안][macro]

## 한국어 통합

- **웹 셸과 Writer UI**의 언어 리소스는 각각 준비한다. 열기·저장·로딩은 웹 셸의 한국어 문자열로 시작한다. Writer 메뉴·대화상자는 선택한 Core SHA가 가리키는 `source/ko/`를 사용한다. 기존 WASM에 호환되는 한국어 리소스가 있는지 조사한 뒤, 필요하면 `--with-lang=ko`로 패키징한다. 언어 선택, 메뉴, 오류, 영어 폴백을 확인한다. [한국어 Weblate][weblate] · [빌드 언어 옵션][configure]
- **IME**는 브라우저가 OS 입력기에서 받은 조합을 Qt가 문서 입력으로 전달하는지 확인한다. 실제 입력기로 조합 중 밑줄, 중간 수정, 확정·취소, 초성·받침, 커서 이동, 후보창 위치를 시험한다. 문제가 재현되면 Qt WASM의 이벤트 경로와 포커스부터 조사한다. 필요한 경우 웹 입력 요소와 조합 이벤트를 Qt에 연결하는 방안을 작은 시험에서 비교한다. [Qt 키 이벤트 코드][qt-keys] · [조합 이벤트][composition]
- **글꼴**은 셸 CSS와 Writer 편집 엔진에서 각각 사용할 수 있어야 한다. 셸은 시스템 글꼴 또는 웹폰트를 사용한다. 문서에는 먼저 Noto Sans CJK KR OTF 한 종을 후보로 두고, 필요한 경우 Qt 글꼴 등록이나 엔진 데이터 패키지에 추가한다. 세리프·굵기 확장은 테스트 결과에 따라 결정한다. 한글·한자·문장부호 글리프, 대체 글꼴, 글꼴 목록, 줄바꿈과 페이지 수를 확인한다. [Korean OTF][noto-kr] · [Qt WASM 글꼴 코드][qt-fonts]

## 배포와 확장

- 에셋 세트를 하나의 버전으로 배포한다. 배포 목록에는 원본 URL, Core·번역·Qt·Emscripten·ZetaJS·글꼴 버전 또는 SHA, 파일 해시, 라이선스 출처를 기록한다. 롤백은 HTML과 짝이 맞는 에셋 세트 전체를 대상으로 한다. 이전 JS 캐시가 새 WASM이나 데이터 파일을 읽는 경우도 시험한다. [ZetaJS 배포 설정][zeta-config]
- HTTPS에서 COOP `same-origin`, COEP `require-corp`, WASM MIME과 Worker 로드를 검사한다. JavaScript 초기화 실패, 네트워크 오류, 메모리 부족에서는 편집 진입 전 한국어 메시지를 표시한다. 압축 크기와 첫 로드 시간, 실행 중 메모리, 캐시 후 재접속을 측정한다. 오프라인 앱과 서비스 워커는 캐시 정책을 확인한 다음 검토한다. [스레드 요구 사항][ems-threads] · [빌드 및 배포 분석](PROJECT_ANALYSIS.md#빌드와-배포)
- Writer, Calc, Impress는 문서 종류별 열기 필터와 기능 목록을 갖는다. 웹 셸의 입출력과 아티팩트 로드 경로는 공유한다. 각 모듈은 Core `--with-wasm-module`에 맞는 배포본과 ODS·ODP 왕복 시험을 거친 뒤 노출한다. [Core 모듈 옵션][configure] · [로드맵](ROADMAP.md)

[web-office]: https://github.com/allotropia/zetajs/tree/v1.2.0/examples/web-office
[web-html]: https://github.com/allotropia/zetajs/blob/v1.2.0/examples/web-office/index.html
[web-thread]: https://github.com/allotropia/zetajs/blob/v1.2.0/examples/web-office/office_thread.js
[zeta-config]: https://github.com/allotropia/zetajs/blob/v1.2.0/examples/web-office/config.sample.js
[core-wasm]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/static/README.wasm.md
[configure]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/configure.ac
[writer]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/sw/README.md
[writer8]: https://github.com/LibreOffice/core/blob/8d2c7f9d472e7445b58f10df5fb1a365ebbb5573/filter/source/config/fragments/filters/writer8.xcu
[weblate]: https://translations.documentfoundation.org/languages/ko/
[qt-keys]: https://github.com/allotropia/qtbase/blob/a320678c85ec8029d5394bcd673d4c208af1de3a/src/plugins/platforms/wasm/qwasmeventtranslator.cpp
[qt-fonts]: https://github.com/allotropia/qtbase/blob/a320678c85ec8029d5394bcd673d4c208af1de3a/src/plugins/platforms/wasm/qwasmfontdatabase.cpp
[noto-kr]: https://github.com/notofonts/noto-cjk/tree/Sans2.004/Sans/OTF/Korean
[composition]: https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionstart_event
[file-api]: https://developer.mozilla.org/en-US/docs/Web/API/File_System_API
[file-picker]: https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker
[opfs]: https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system
[quota]: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
[sab]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer
[ems-fs]: https://emscripten.org/docs/api_reference/Filesystem-API.html
[ems-threads]: https://emscripten.org/docs/porting/pthreads.html
[macro]: https://help.libreoffice.org/latest/en-US/text/shared/optionen/macrosecurity.html
