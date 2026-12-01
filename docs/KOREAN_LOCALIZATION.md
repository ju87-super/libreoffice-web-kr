# Writer 한국어 리소스 검증

Phase 3에서는 별도 로컬 WASM의 Qt 글꼴 경로를 변경해 메뉴의 한국어 글리프를 확인했다. 아래 Phase 2 결과는 원본 바이너리의 기준선이다. [Phase 3 글꼴 실험과 화면](QT_FONT_FIX.md)

한국어 웹 셸, Writer 번역 문자열, Qt 메뉴 글리프, 문서 글꼴은 서로 다른 경로로 처리된다. 셸의 파일 명령과 상태 문구는 프로젝트 HTML·JS에 있다. Writer 문자열은 공식 LibreOffice 번역에서 가져오고, 글꼴은 별도로 Noto에서 받는다.

## 리소스 구조와 적용 방법

1. 원본 패키지의 `/instdir/program/versionrc`는 ZetaOffice Core 빌드 ID `efaf0670b4d055f838a2849becb10f08aa06a257`, `AllLanguages=en-US`를 표시한다. 설치 언어 레지스트리에는 `Langpack-en-US.xcd`가 들어 있다. 동일 Core의 translations Git 링크가 가리키는 **`5acb9e94995b78727200faa5d89f2d8b72002e2e`**에서 한국어 PO를 확보했다. [Core의 translations Git 링크](https://api.github.com/repos/LibreOffice/core/contents/translations?ref=efaf0670b4d055f838a2849becb10f08aa06a257) · [한국어 번역 트리](https://github.com/LibreOffice/translations/tree/5acb9e94995b78727200faa5d89f2d8b72002e2e/source/ko)
2. 원본 `soffice.data`와 매니페스트의 바이트 범위를 읽는다. 임시 데이터 팩에는 `Langpack-ko.xcd`, `versionrc`의 언어 목록, `program/resource/ko/LC_MESSAGES/` 아래 7개 MO, `share/registry/res/` 아래 메뉴 문자열 XCD를 추가한다. 메뉴 XCD는 공식 `UI.po`의 컨텍스트·원문이 원본 레지스트리와 일치하는 항목만 반영한다. GenericCommands 967개와 WriterCommands 504개를 추가했다. [리소스 설치 규칙](https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/solenv/gbuild/AllLangMoTarget.mk) · [res 레이어 로더](https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/configmgr/source/components.cxx)
3. 생성된 Emscripten 로더는 원본의 가상 디렉터리만 만든다. 처음 새 MO 경로를 적재할 때 `ErrnoError`가 발생했다. 셸에서 `Module.preRun`으로 한국어 MO의 부모 디렉터리를 먼저 만들면 적재된다. `--language=ko`는 Writer의 설치 언어 확인과 UI 로케일 선택에 사용된다. 이 실험에서 엔진 `soffice.wasm`과 원본 `soffice.js`는 같은 해시를 유지했다. [Core UI 로케일 선택](https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/desktop/source/app/langselect.cxx) · [셸 코드](../web/validation/shell.js)

## 결과

| 대상 | 판정 | 관찰 |
| --- | --- | --- |
| 한국어 웹 셸 | 성공 | 파일 열기, 저장 및 상태 문구를 HTML로 표시했다. |
| Writer 한국어 문자열 적용 | 성공 | UNO에서 서식 메뉴의 레이블 `서식(~O)`을 읽었다. 원본 팩은 `F~ormat`을 반환했다. 한국어 팩의 상태 표시줄에 `1 / 1 페이지`와 `낱말`, `글자`가 나타났다. |
| Writer 메뉴의 한글 글리프 | 실패 | Qt 메뉴 줄의 한글이 네모로 표시됐다. 문서 본문 글꼴을 등록한 뒤에도 재현됐다. |
| Writer 엔진 글꼴 목록 | 성공 | UNO Toolkit의 화면 호환 장치가 `Noto Sans CJK KR`, `Noto Serif CJK KR`을 모두 반환했다. OTF는 가상 파일 시스템의 `/instdir/share/fonts/truetype/`에 추가했다. |
| 전체 한국어 UI | 미검증 | 모든 메뉴, 대화상자, 도움말, 추가 모듈과 언어 전환 전후를 시험하지 않았다. 일부 영역에는 영어가 남는다. |

Qt WASM 글꼴 데이터베이스는 내장 Qt 리소스에서 DejaVu·Vera 글꼴을 등록한다. Writer의 문서용 글꼴 목록은 VCL의 `PrintFontManager`와 Qt 목록을 함께 사용한다. 문서 목록에 글꼴을 추가한 결과가 Qt 메뉴 글꼴에 적용되지 않은 관찰과 일치한다. 다음 실험에서는 Qt GUI 초기화 초기에 `QFontDatabase::addApplicationFont`와 한국어 폴백 설정을 호출할 수 있는지 확인한다. 현재 JS/UNO 인터페이스에서 해당 호출을 확보하지 못하면 Qt 리소스나 VCL 초기화 코드의 변경이 필요하다. [Qt WASM 글꼴 데이터베이스](https://github.com/allotropia/qtbase/blob/bfa6bd454173ec133b70a195d6adf930d3053a3a/src/plugins/platforms/wasm/qwasmfontdatabase.cpp) · [VCL Qt 글꼴 경로](https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/vcl/qt5/QtGraphics_Text.cxx)

Sans `Sans2.004`와 Serif `Serif2.003`의 공식 Korean OTF Regular를 SHA-256으로 고정했다. OFL 원문도 각각 검증해 로컬에 내려받는다. 원본 OTF 전체를 사용했으며, 글꼴 변경과 부분 추출은 수행하지 않았다. 번역 소스의 TDF 고지와 배포 조건은 [라이선스 분석](LICENSE_ANALYSIS.md)을 따른다. [Sans 라이선스](https://github.com/notofonts/noto-cjk/blob/Sans2.004/LICENSE) · [Serif 라이선스](https://github.com/notofonts/noto-cjk/blob/Serif2.003/Serif/LICENSE) · [출처와 해시](../tools/writer/assets.json)

`python3 tools/writer/validate.py serve --locale en-US --port 8766`으로 원본 팩을 비교할 수 있다. `http://127.0.0.1:8766/?ui=en-US`의 웹 셸은 한국어를 유지하고 Writer는 영어로 시작한다. 한국어 팩의 시작 명령과 증거 출력 경로는 [Phase 2 보고서](PHASE_2_REPORT.md)에 있다.
