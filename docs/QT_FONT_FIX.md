# Qt WASM 한국어 UI 글꼴

Phase 2에서 Writer 번역 문자열과 본문 글꼴은 적용됐지만 Qt 메뉴에는 한글이 네모로 표시됐다. Phase 3 로컬 실험에서는 Qt가 시작할 때 읽는 글꼴 경로 하나를 가상 파일 시스템으로 연결했다.

| 순서 | 방법 | 결과 |
| --- | --- | --- |
| 1 | 기존 Qt WASM의 등록 인터페이스 | 실패. WASM 내보내기 290개에 이름이 드러난 Qt·글꼴 등록 함수가 없었다. |
| 2 | `QFontDatabase::addApplicationFont` | 부분 성공. Qt WASM 네이티브 구현을 확인했다. 현재 JavaScript·UNO에서 직접 호출할 인터페이스는 확인되지 않았다. |
| 3 | Qt 기본 애플리케이션 글꼴 | 미검증. 패키지에서 `QApplication::setFont`를 호출하는 인터페이스를 확인하지 못했다. |
| 4 | 한국어 폴백 | 성공. Qt 초기 목록에 Noto Sans CJK KR이 로드된 뒤 메뉴의 한글이 표시됐다. 명시적 폴백 API 호출은 미검증이다. |
| 5 | 가상 파일 시스템과 Qt 리소스 | 성공. 고정된 WASM에서 UTF-16LE `:/fonts/Vera.ttf` 한 곳을 같은 길이의 `//fonts/Vera.ttf`로 바꾼 로컬 파생본을 사용했다. VFS에는 OFL 원본 Noto Sans CJK KR OTF 바이트를 넣었다. |
| 6 | LibreOffice VCL 초기화 | 부분 성공. 기존 VCL 문서 글꼴 등록은 유지됐다. Qt 후보 소스의 `AddTempDevFont`가 `false`를 반환해 이 경로는 UI 등록에 사용하지 못했다. |

[Qt WASM 글꼴 코드](https://github.com/allotropia/qtbase/blob/bfa6bd454173ec133b70a195d6adf930d3053a3a/src/plugins/platforms/wasm/qwasmfontdatabase.cpp) · [VCL Qt 글꼴 코드](https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/vcl/qt5/QtGraphics_Text.cxx)

서버는 원본 SHA-256과 패치 대상 해시를 검사한다. 대상 문자열의 길이와 유일성을 확인한 뒤 별도 임시 파일을 만든다. 시험 파생본의 SHA-256은 `dcc4ed10955ed3998a3845cab1f7895112720431c04f17dcdf99c953206f1c53`이다. 원본과 파생본은 로컬에만 둔다. [패치 코드](../tools/writer/qt_font.py) · [원본 매니페스트](../tools/writer/assets.json)

## 실제 화면

Debian 13의 Chromium 156.0.8078.79에서 합성 ODT를 열어 비교했다.

- [실험 전 상단 메뉴](evidence/phase-3/before.png)에는 한글 네모가 보인다.
- [실험 후 상단 메뉴](evidence/phase-3/menu.png)에서 파일·편집·보기·서식을 읽을 수 있다.
- [내보내기 하위 메뉴](evidence/phase-3/submenu.png)의 `PDF로 내보내기`가 표시된다. 새로 만들기 하위 메뉴의 기존 미번역 항목은 영어로 남았다.
- [문서 속성 대화상자](evidence/phase-3/dialog.png)에서 일반·설명·보안 탭, 위치·크기, 취소·확인 버튼의 한글이 표시된다. 일부 미번역 항목은 영어다.

```sh
npm ci
CHROMIUM_PATH=/usr/bin/chromium bash tests/run-browser.sh qt
```

수동 확인은 `python3 tools/writer/validate.py serve --qt-font-probe`로 시작한다. `http://127.0.0.1:8765/`에서 `tests/fixtures/korean-writer.odt`를 연다. 자동 캡처는 `.phase2/evidence/phase3-qt/`에 저장된다.

## 제품 적용 시 빌드 범위

이번 실험은 전체 LibreOffice 빌드 없이 통과했다. 파생본은 특정 바이너리 내부 문자열에 의존한다. 제품에서는 확인된 Qt 소스의 초기화에 글꼴 등록과 폴백을 추가하는 경로를 검토한다. 정적으로 연결된 Qt 플랫폼 플러그인을 바꾸려면 Qt 대상과 Writer WASM의 재링크가 필요할 수 있다. Qt·SDK 출처 확인이 먼저다. Phase 1 콜드 빌드 계획치는 8~16 vCPU에서 4~12시간, RAM 32~64 GB, SSD 80~150 GB였다. Qt 부분 빌드 비용은 실측하지 않았다. [빌드 계획](PROJECT_ANALYSIS.md#빌드와-배포) · [라이선스 분석](LICENSE_ANALYSIS.md)
