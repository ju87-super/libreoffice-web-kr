# 라이선스 분석

2026년 11월 30일(KST)에 공식 고지, 소스 헤더와 라이선스 본문을 확인했다. Writer WASM은 여러 구성요소를 함께 배포하므로 실제 파일과 링크 구성에 따라 의무가 달라진다. Phase 1에서 검증한 CDN 파일은 로컬 시험에 사용했다.

Phase 2에서는 Core 빌드 ID와 번역 Git 링크를 확인하고 CDN 게시일 이전의 Qt5·QtBase 후보를 좁혔다. CDN 파일의 정확한 Qt·SDK 빌드와 대응 소스는 미확인이므로 바이너리와 파생 팩의 공개 배포를 보류한다. [빌드 출처와 라이선스](PHASE_2_REPORT.md#빌드-출처와-라이선스)

## 구성요소별 의무

| 구성 | 확인한 조건 | 배포에 반영할 사항 |
| --- | --- | --- |
| LibreOffice Core | TDF 공식 안내는 **MPL 2.0**과 기반 코드의 **Apache 2.0**, 그 밖의 버전별 구성요소 조건을 명시한다. TDF에 새 코드를 기여할 때 요청하는 이중 라이선스는 **MPL 2.0 및 LGPLv3+**다. 분석 시 GitHub의 자동 감지 결과는 루트 `COPYING`의 GPLv3를 표시했다. 개별 파일 헤더, `COPYING.MPL`, `COPYING.LGPL`, 배포본 라이선스 고지를 함께 확인해야 한다. [TDF 라이선스 안내][lo-license] · [Core MPL][core-mpl] · [Core LGPL][core-lgpl] · [소스 헤더 템플릿][core-header] | MPL 대상 파일의 원본·수정 소스를 MPL로 제공하고, 실행 파일 수령자에게 소스를 얻는 방법을 알린다. 소스의 저작권·라이선스 고지를 유지한다. Apache 2.0 등 별도 조건이 적용되는 파일은 해당 본문, 필요한 고지와 변경 표시를 포함한다. [MPL 2.0 §3][mpl] · [Apache 2.0 §4][apache] |
| LibreOffice Translations | `source/ko/`는 Core UI에 통합되는 번역 자원이다. 조사한 저장소 루트 및 `source/ko/sw/messages.po`에는 독립적인 라이선스 원문이 없었다. 배포에 쓰는 번역 SHA와 TDF 프로젝트 고지, 모듈별 출처 및 개별 고지를 대조해야 한다. [Translations README][l10n-readme] · [한국어 Writer PO][l10n-writer] · [한국어 Weblate][weblate] · [TDF 안내][lo-license] | 번역을 포함한 제품을 배포할 때는 적용되는 저작권·라이선스 고지와 필요한 소스 제공을 Core 출처 목록에 반영한다. 추가 번역의 저작권과 업스트림 반영 경로도 기록한다. |
| Qt5 및 QtBase WASM | 파일과 모듈에 따라 조건이 다르다. 조사한 `5.15.2+wasm` 계열의 `qwasmcompositor.cpp`는 상용 계약 또는 GPLv3 계열 조건을 명시한다. `wasm.pro`의 플러그인 소스 목록에 이 파일이 있다. 이 사실만으로 시험한 CDN 바이너리의 Qt 커밋이나 공급자의 배포 계약까지 확정할 수는 없다. [파일 헤더][qt-wasm-gpl] · [플러그인 빌드 목록][qt-wasm-pro] · [Qt LGPL 안내][qt-lgpl] | Qt 파일의 정확한 리비전과 포함 여부부터 확인한다. GPL 조건을 적용하는 경우 해당 결합물의 라이선스, 저작권 고지, Corresponding Source 및 빌드 스크립트 제공 범위를 검토한다. LGPLv3로 허용되는 구성요소를 정적으로 링크하는 경우에도 §4에 따라 최소 대응 소스, 교체한 라이브러리로 재결합 가능한 앱 코드 등과 필요한 권한·설치 정보를 검토한다. 상용 조건에 의존하려면 해당 권리를 별도로 확인한다. [GPLv3 본문][qt-gpl-text] · [LGPLv3 본문][qt-lgpl-text] |
| ZetaJS | v1.2.0의 JavaScript 래퍼와 해당 MIT 표시 예제는 **MIT**다. 저작권 고지는 allotropia software GmbH 및 기여자 명의다. 예제에 들어오는 Bootstrap 등 의존성은 패키지별로 확인한다. [ZetaJS LICENSE][zeta-license] · [예제 HTML의 SPDX][zeta-example] | 배포하는 원본·복사본 또는 상당 부분에 MIT 저작권과 허가문을 포함한다. 파일로 읽은 문서나 LibreOffice/Qt WASM의 라이선스는 이 MIT 파일과 별도로 검토한다. |
| ZetaOffice 바이너리와 CDN | 공개 예제가 사용하는 바이너리에는 LibreOffice Core, Qt, Emscripten과 외부 라이브러리·폰트·리소스가 포함된다. 사이트는 오픈 베타와 유료 CDN 서비스를 안내한다. ZetaJS README의 소스 링크에서 출발해 실제 배포본의 구성과 일치하는 커밋을 확인할 수 있다. 테스트에서는 Core 빌드 ID를 확인했다. [공식 FAQ][zeta-faq] · [바이너리 소스 안내][zeta-readme] · [Core 빌드 ID][zeta-core] | 서비스 사용 조건, 파일 재호스팅 조건, 오픈소스 의무를 확인한다. 테스트 파일의 공개 다운로드 가능 여부와 배포 조건을 각각 기록한다. CDN 서비스 이용과 아티팩트 자체 호스팅은 공급자 조건과 포함된 소스의 고지를 각각 검토한다. |
| Emscripten | Allotropia `fixed-3.1.65`의 라이선스 원문은 **MIT 또는 University of Illinois/NCSA**를 제공한다. 실제 런타임에 포함된 sysroot, libc·libc++ 등의 조건은 별도로 적용될 수 있다. [포크 LICENSE][ems-license] | 포함된 런타임 코드·정적 라이브러리의 고지를 목록에 기록한다. 실제 SDK·포크 SHA가 확인된 뒤 동일 버전의 라이선스 파일을 사용한다. |
| Noto CJK | Sans **`Sans2.004`**, Serif **`Serif2.003`**은 **SIL Open Font License 1.1**을 제공한다. 원본 글꼴에 포함된 저작권과 RFN(Reserved Font Name) 여부는 선택한 파일과 동봉 고지에서 확인한다. [Sans LICENSE][noto-sans-license] · [Serif LICENSE][noto-serif-license] · [OFL 원문][ofl] | 글꼴 파일을 재배포할 때 저작권과 OFL 본문을 동봉한다. 글꼴 자체의 단독 판매는 허용되지 않는다. 서브셋·변환·수정본은 OFL을 유지하고, 선언된 RFN을 사용할 경우 권한이나 개명 요건을 확인한다. 글꼴이 사용된 문서는 OFL에 의해 재라이선스되지 않는다. [OFL FAQ][ofl-faq] |

### 정적 WASM 배포 판단

Qt WASM 플러그인이 정적으로 포함되는 빌드에서는 링크된 파일의 조건이 결합물에 미치는 범위를 먼저 확인한다. GPL 적용 시 해당 바이너리를 만드는 소스, 패치, 인터페이스 정의와 빌드 제어 스크립트 등 필요한 Corresponding Source를 실제 사용한 리비전으로 제공할 수 있어야 한다. Qt 링크 조건과 별개로 MPL 파일, MIT JavaScript, OFL 폰트 및 외부 의존성의 고지는 유지한다. [Qt 플러그인 빌드 목록][qt-wasm-pro] · [GPLv3 §1, §5, §6][qt-gpl-text] · [MPL 2.0 §3][mpl]

웹 서버에서 바이너리를 제공하면 브라우저가 바이너리의 복사본을 받는다. 정적 파일 호스팅에도 배포 의무 검토를 적용한다. JS 셸이 분리된 아티팩트로 제공되는 경우에도 라이선스 영향을 판단할 때 빌드·링크·통신 방식과 코드 재사용 범위를 확인한다. [GPLv3 §0, §6][qt-gpl-text] · [MPL 2.0 §3.2–3.3][mpl]

## 프로젝트 자체 코드 라이선스 후보

| 후보 | 검토 근거 |
| --- | --- |
| MIT | 별도로 배포하는 웹 셸을 쉽게 재사용할 수 있고 MIT 예제와 함께 기존 고지를 유지하기 쉽다. 실제 결합물의 GPL이나 기타 배포 조건은 별도로 적용된다. |
| MPL-2.0 | 독립적인 프로젝트 파일에 파일 단위 소스 공개 조건을 부여하고 LibreOffice Core와 유사한 정책을 택할 수 있다. GPL 결합 가능성은 MPL의 Secondary License 규정과 실제 파일 표시를 확인한다. |
| GPL-3.0-or-later | GPL 조건이 적용되는 결합물과 일관된 정책을 검토할 수 있다. 별도 배포 웹 셸에도 해당 조건을 적용할지는 유지보수 정책과 실제 연결 방식에 따라 결정한다. |

프로젝트 자체 코드의 라이선스는 미정이다. 웹 셸의 연결 방식, 복제할 예제 코드의 범위, 실제 Qt 빌드 출처를 확인한 뒤 결정한다. 프로젝트 명칭과 로고 표기는 별도로 TDF 상표 정책을 확인한다. [MPL 2.0 §3.3][mpl] · [GPLv3 본문][qt-gpl-text] · [TDF 상표 정책][lo-trademark]

## 배포 전 검토

1. 배포 아티팩트별 원본 URL, 바이트 크기, 해시, Core·번역·Qt·SDK·폰트 SHA 또는 태그를 기록한다. Core의 `readlicense_oo/`와 실제 설치물의 라이선스 정보, `external/`의 번들 구성도 대조한다. [설치물 라이선스 안내][lo-license] · [Core 외부 구성요소][core-external]
2. 변경한 원본, 패치, 빌드 스크립트와 구성 플래그를 정리한다. 정적으로 링크된 Qt 파일의 권리를 확인하고 필요한 재링크 자료 또는 Corresponding Source를 확보한다. [Qt LGPL 안내][qt-lgpl] · [GPLv3 §6][qt-gpl-text]
3. 실제 배포판의 라이선스 원문, 저작권, 외부 고지와 소스 안내 URL을 함께 준비한다. 링크된 소스가 배포 파일과 일치하고 사용자에게 열리는지 확인한다. [MPL 2.0 §3.2][mpl] · [GPLv3 §6][qt-gpl-text]
4. 전체 바이너리의 정확한 Qt·SDK 빌드 출처와 서비스 사용 조건이 확보되면 배포 경로와 프로젝트 라이선스 후보를 검토한다. [공식 FAQ][zeta-faq] · [ZetaJS 배포 소스 안내][zeta-readme]

[lo-license]: https://www.libreoffice.org/licenses/
[core-mpl]: https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/COPYING.MPL
[core-lgpl]: https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/COPYING.LGPL
[core-header]: https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/TEMPLATE.SOURCECODE.HEADER
[core-external]: https://github.com/LibreOffice/core/tree/efaf0670b4d055f838a2849becb10f08aa06a257/external
[lo-trademark]: https://wiki.documentfoundation.org/TDF/Policies/Trademark_Policy
[mpl]: https://www.mozilla.org/en-US/MPL/2.0/
[apache]: https://www.apache.org/licenses/LICENSE-2.0
[l10n-readme]: https://github.com/LibreOffice/translations/blob/35aaefd81f01cb2a7d76127288ae17e1821f772a/README
[l10n-writer]: https://github.com/LibreOffice/translations/blob/35aaefd81f01cb2a7d76127288ae17e1821f772a/source/ko/sw/messages.po
[weblate]: https://translations.documentfoundation.org/languages/ko/
[qt-wasm-gpl]: https://github.com/allotropia/qtbase/blob/a320678c85ec8029d5394bcd673d4c208af1de3a/src/plugins/platforms/wasm/qwasmcompositor.cpp
[qt-wasm-pro]: https://github.com/allotropia/qtbase/blob/a320678c85ec8029d5394bcd673d4c208af1de3a/src/plugins/platforms/wasm/wasm.pro
[qt-lgpl]: https://www.qt.io/development/open-source-lgpl-obligations
[qt-gpl-text]: https://github.com/allotropia/qtbase/blob/a320678c85ec8029d5394bcd673d4c208af1de3a/LICENSE.GPL3
[qt-lgpl-text]: https://github.com/allotropia/qtbase/blob/a320678c85ec8029d5394bcd673d4c208af1de3a/LICENSE.LGPL3
[zeta-license]: https://github.com/allotropia/zetajs/blob/v1.2.0/LICENSE
[zeta-example]: https://github.com/allotropia/zetajs/blob/v1.2.0/examples/web-office/index.html
[zeta-faq]: https://zetaoffice.net/#faq
[zeta-readme]: https://github.com/allotropia/zetajs/blob/v1.2.0/README.md#using-with-an-own-build
[zeta-core]: https://github.com/LibreOffice/core/commit/efaf0670b4d055f838a2849becb10f08aa06a257
[ems-license]: https://github.com/allotropia/emscripten/blob/949ee1d40467b80e90a9fdc67155d443426fef2d/LICENSE
[noto-sans-license]: https://github.com/notofonts/noto-cjk/blob/Sans2.004/LICENSE
[noto-serif-license]: https://github.com/notofonts/noto-cjk/blob/Serif2.003/Serif/LICENSE
[ofl]: https://openfontlicense.org/open-font-license-official-text/
[ofl-faq]: https://openfontlicense.org/ofl-faq/
