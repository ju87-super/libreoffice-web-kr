# Writer 인라인 IME 실험

`/writer`에서 본문에 커서를 놓거나 텍스트를 선택한 뒤 **커서 근처에서 한글 입력**을 누르면 HTML 입력란이 그 근처에 뜬다. OS 입력기는 그 입력란에서 조합을 처리한다. 브리지는 확정 문자열을 문서 ID와 함께 Worker에 보내고, Writer 현재 프레임의 `.uno:InsertText`가 본문을 편집한다. 별도 **대체 입력란**은 제품 셸에서 열 수 있으며, 기존 검증 셸 `/?ime=1`도 유지한다.

## 접근 비교

| 접근 | 결과 | 남은 제약 |
| --- | --- | --- |
| A · HTML에서 조합 후 Writer에 확정 | 부분 성공. 캔버스 클릭으로 배치 기준을 잡고, UNO 커서의 문서 좌표 차이와 편집기 확대율로 후속 위치를 추정한다. 조합 중 한글과 밑줄은 입력란에 표시된다. | Writer의 인라인 preedit·선택 모델을 사용하지 않는다. 스크롤, 화면 배율, RTL·표·페이지 경계에서 정확한 CSS 위치와 후보창 좌표를 보장하지 않는다. |
| B · Qt WASM 입력 컨텍스트 | 미구현. 브라우저의 조합 시작·갱신·확정을 Qt의 `QInputMethodEvent`로 전달하고 Qt가 조회하는 caret 사각형을 OS 후보창에 연결하는 경로다. | 현재 고정 배포본에서 이 경로를 추가할 공개 JS 인터페이스를 찾지 못했다. Qt 플러그인 수정과 Writer WASM 재링크를 검토한다. |
| C · LibreOffice VCL 입력 계층 | 미구현. VCL의 확장 텍스트 입력 이벤트와 문서 preedit를 직접 연결하는 경로다. | Core 수정 범위가 넓다. Qt 경로가 VCL로 필요한 정보를 전달하지 못할 때 비교할 대안이다. |

UNO `getPosition()`이 반환하는 좌표는 페이지 스타일 여백이 반영된 문서 좌표다. 브라우저에서 보이는 포인터 위치와 일치하는 절대 caret 좌표를 제공하지 않는다. 캔버스의 키 입력, 스크롤, 크기 변경은 기존 오버레이 위치를 무효화한다. 조합 중과 수락한 요청의 응답 대기 중에는 캔버스 입력을 제한해 확정 문자열이 다른 커서나 문서로 이동하는 것을 방지한다. [Core의 좌표 구현](https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/sw/source/uibase/uno/unotxvw.cxx) · [Qt 계층](https://github.com/LibreOffice/core/blob/efaf0670b4d055f838a2849becb10f08aa06a257/vcl/qt5/QtFrame.cxx)

## 검증

- Chromium 자동 시험에서 조합 중 Writer 본문을 바꾸지 않는 경로, 연속 `한` 두 번의 수락, 뒤따르는 중복 이벤트 제거, 백스페이스, 줄바꿈, 다운로드 순서를 확인했다. 저장한 ODT의 두 문단은 `한한`과 `다음`이다.
- 기존 대체 입력란 시험에서 서식 있는 선택 영역 교체, 실행 취소·다시 실행, 보기 커서 이동, 라틴 글자와 한글 혼용을 계속 검사한다. ODT XML의 원래 문자 스타일도 확인한다.
- 실제 Linux 입력에서는 기존 IBus의 조합, 받침, Backspace 취소, 한영 전환을 실행했다. 다른 입력기의 Escape·후보창·키보드 이벤트 순서는 별도 판정한다.
- 구체적인 후보창 위치, 보조 기술과 인라인 입력의 연동, Windows·macOS 실제 IME는 검증이 남았다. [결과와 재현](PHASE_4_REPORT.md)

## 로컬에서 따라 하기

```sh
python3 tools/writer/validate.py serve --qt-font-probe
```

`http://127.0.0.1:8765/writer`에서 **새 문서** 또는 **ODT 열기**로 합성 문서를 연다. 문장에 커서를 두고 **커서 근처에서 한글 입력**을 누른다. 두벌식으로 `gksrmf`를 입력해 확정한 다음, `rkqt`에서 받침을 지워 보고, 한영 상태를 바꿔 동일 문장에 입력한다. 이어 같은 글자를 두 번 확정하고 Enter·Backspace와 실행 취소·다시 실행을 시험한다. ODT를 내려받아 다시 열어 확인한다. Windows에는 Microsoft IME, macOS에는 두벌식을 사용한다. Playwright의 키 이벤트는 OS IME 결과와 별도로 기록한다. [OS별 절차](IME_TEST_GUIDE.md)
