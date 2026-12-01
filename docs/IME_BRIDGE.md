# 한국어 IME 브리지

textarea가 조합 중 문자열과 후보창을 맡는다. 확정 문자열은 ZetaJS 메시지 포트를 거쳐 Writer의 현재 프레임에서 `.uno:InsertText`로 편집된다. 선택 영역을 교체하고 기존 스타일과 Writer 실행 취소 기록을 보존하는 경로다. [Writer 명령 정의](https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/sw/sdi/swriter.sdi) · [브리지 코드](../web/validation/ime.js)

| 항목 | 결과 |
| --- | --- |
| `compositionstart`, `compositionupdate` | 성공. 자동 시험의 `가 → 갑 → 값` 중간 단계는 textarea에 남고 Writer 본문은 확정 전 변경되지 않았다. |
| `compositionend`, `beforeinput`, `input` | 성공. 확정 문자열을 한 번 전송했다. 중복 `beforeinput`은 막고 취소할 수 없는 경로의 후속 `input`도 중복 제거했다. 일반 라틴 입력도 전달했다. |
| 선택 영역과 서식 | 성공. Writer 보기 커서에 설정한 `English XYZ`의 선택이 `값`으로 바뀌었다. 저장한 ODT의 `ValidationBody` 및 `ValidationSerif` 스팬에서 확인했다. |
| 받침 수정과 조합 취소 | 성공. 자동 시험에 더해 Linux IBus에서 `값 → 갑`과 Backspace로 조합을 모두 지우는 동작을 확인했다. 같은 엔진 기본 설정의 Escape는 조합을 확정한다. |
| 커서 이동 | 부분 성공. 조합이 끝난 입력란에서 왼쪽 방향키로 Writer 커서를 이동한 뒤 `Latin-값`을 완성했다. 조합 중에는 브라우저가 방향키를 처리한다. 표와 양방향 문자는 미검증이다. |
| 한영 입력, 실행 취소, 다시 실행 | 성공. 라틴·한글 혼용과 캔버스 Ctrl+Z·Ctrl+Y를 시험했다. Linux IBus에서 Shift+Space 한글 모드 복귀도 확인했다. 다른 Writer 단축키와 OS의 동작 범위는 미검증이다. |
| 인라인 조합 | 미지원. Writer 캔버스의 조합 밑줄이나 caret에 붙는 후보창을 제공하지 않는다. |

조사한 Qt WASM 후보는 `#qtcanvas`의 Emscripten 키 이벤트를 Qt에 전달한다. 브라우저 조합 이벤트를 Qt 입력기 이벤트로 연결하는 로직은 소스에서 확인되지 않았다. [Qt 키 이벤트 코드](https://github.com/allotropia/qtbase/blob/bfa6bd454173ec133b70a195d6adf930d3053a3a/src/plugins/platforms/wasm/qwasmeventtranslator.cpp)

| 접근 | 장점과 제약 |
| --- | --- |
| HTML 입력 요소와 UNO | 현재 WASM으로 선택을 교체하고 Writer의 undo·서식을 사용한다. 사용자가 캔버스와 입력란의 포커스를 옮기며 조합 표시는 입력란에 있다. |
| Qt 직접 수정 | 브라우저 이벤트를 Qt 입력 컨텍스트의 `QInputMethodEvent`로 전달하면 캔버스 caret와 조합 표시를 연결할 수 있다. Qt 플러그인 변경, Writer WASM 재링크와 플랫폼별 회귀 검증이 필요하다. |

```sh
python3 tools/writer/validate.py serve --qt-font-probe
```

`http://127.0.0.1:8765/?ime=1`에서 합성 ODT를 연다. Writer에서 세리프 문장의 일부를 선택하고 **한글 입력 실험** 입력란을 클릭한다. 두벌식 `gksrmf`로 `한글`을 확정한 뒤 선택 영역이 한 번만 바뀌는지 확인한다. 캔버스에 다시 포커스를 두고 Ctrl+Z·Ctrl+Y를 시험한다. [운영체제별 수동 절차](IME_TEST_GUIDE.md)
