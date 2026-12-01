# 한글 IME 재현 절차

## 입력 경로와 현재 결과

조사한 Allotropia QtBase의 WASM 플랫폼은 `#qtcanvas`에 Emscripten 키 눌림·떼기 콜백을 등록한다. `processKeyboard`가 Emscripten 키 값을 Qt 키 이벤트로 변환한다. 조사한 핸들러에는 브라우저 `compositionstart`, `compositionupdate`, `compositionend`를 Writer에 전달하는 구현이 확인되지 않았다. 이 소스는 CDN 게시일 이전 후보 리비전이다. 정확한 빌드 Qt SHA는 미확인 상태다. [Qt WASM 이벤트 코드](https://github.com/allotropia/qtbase/blob/bfa6bd454173ec133b70a195d6adf930d3053a3a/src/plugins/platforms/wasm/qwasmeventtranslator.cpp) · [브라우저 조합 이벤트](https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionstart_event)

| 검증 | 판정 | 확인 범위 |
| --- | --- | --- |
| 일반 키보드 입력 | 성공 | Chromium 자동화로 ASCII 표식을 입력했고 Writer 문서 모델과 저장 ODT에서 확인했다. |
| CDP 조합 대조군 | 성공 | 별도 HTML textarea에서 시작·갱신은 `isTrusted=true`, 빈 문자열로 조합을 정리할 때 종료는 `isTrusted=false`로 기록됐다. 이후 `한`의 DOM 입력 이벤트를 확인했다. |
| Writer 자동화 조합 | 실패 | Chromium DevTools 조합 입력과 캔버스에 주입한 합성 `CompositionEvent`로는 Writer 문서 모델에 한글이 추가되지 않았다. |
| Windows·macOS 실제 OS IME | 미검증 | 접근 가능한 Windows·macOS 환경이 없었다. Debian 환경에도 사용 가능한 한국어 시스템 입력기가 확인되지 않았다. 한영 전환, 받침 수정, 후보창, 커서 이동의 판정은 수동 시험에서 기록한다. |

자동 시험은 [Writer 스모크 테스트](../tests/writer-smoke.cjs)의 일부다. `.phase2/evidence/web/ime.json`에서 대상 요소와 이벤트의 `type`, `data`, `trusted`, Writer 모델 변경 여부를 확인할 수 있다.

## 실제 OS 입력기 시험

1. 대상 OS에서 서버를 시작한다. Python과 curl이 있는 Windows에서는 PowerShell에서 `py -3 tools/writer/validate.py serve --locale ko`를 실행한다. macOS에서는 `python3 tools/writer/validate.py serve --locale ko`를 실행한다. 브라우저에서 `http://127.0.0.1:8765/`를 열고 `tests/fixtures/korean-writer.odt`를 선택한다.
2. OS에서 한국어 입력기를 추가한다. Windows는 **설정 → 시간 및 언어 → 언어 및 지역**에서 한국어와 Microsoft 입력기를 선택한다. macOS는 **시스템 설정 → 키보드 → 입력 소스**에서 **두벌식**을 추가한다. 입력기 설정에서 사용하는 한영 전환 키를 확인한다.
3. 먼저 일반 웹 텍스트 입력란에서 `gksrmf`를 눌러 `한글`이 만들어지는지 확인한다. Writer의 마지막 문단을 클릭해 아래 동작을 하나씩 시험한다. 결과를 **성공**, **실패**, **미검증**으로 기록한다.

| 동작 | 기대 결과 |
| --- | --- |
| 한국어로 전환하고 `gksrmf`를 입력한 뒤 Space | 조합 중 표시가 보이고 확정 후 `한글`이 한 번만 삽입된다. |
| `rkqt`로 `값`을 조합 중 Backspace | 마지막 받침이 제거된다. 이어서 원래 키를 입력하고 확정하면 `값`이 한 번만 남는다. 조합 중 표시를 기록한다. |
| 조합 중 Esc 및 좌우 화살표를 각각 시험 | 동일 OS 입력기의 일반 입력란과 비교해 취소·확정 여부 및 커서 위치를 기록한다. 중복 삽입과 후보창 위치도 확인한다. |
| 한글 뒤 영어로 전환해 `Writer`를 입력한 다음 다시 한국어로 전환 | `한글 Writer 한글`처럼 두 언어가 올바른 순서로 남는다. |
| 가능하면 한자 변환과 문서 내려받기 | 입력기 후보창이 편집 위치에서 동작하는지 기록한다. 다운로드한 ODT를 브라우저와 데스크톱에서 다시 열어 확정 문자열을 확인한다. |

4. OS 버전, 브라우저 버전, 입력기 이름, 두벌식 설정, 누른 키, 화면의 조합 상태, 저장 후 결과를 함께 남긴다. Chrome·Edge에서 먼저 확인하고 Firefox와 macOS Safari 결과는 별도로 기록한다.

## Phase 3 브리지 및 Linux

로컬 브리지 시험은 `python3 tools/writer/validate.py serve --qt-font-probe`를 실행한 뒤 `http://127.0.0.1:8765/?ime=1`에서 진행한다. 위의 Windows·macOS 절차를 실행할 때 Writer의 문자를 선택하고 **한글 입력 실험** 입력란으로 포커스를 이동한다. 먼저 입력란으로 조합을 시험하고, 캔버스에 직접 입력한 결과는 별도로 기록한다. 코드값과 후보창은 OS 입력기 설정에 따라 달라질 수 있다.

Linux X11 자동 재현에는 IBus와 Hangul 엔진, Chromium, `xdotool`이 필요하다. 데스크톱에서 IBus 입력기에 Hangul을 등록한다. 두벌식, 시작 모드 한글, 전환 키 Shift+Space, 한글 모드 끄기 Escape를 설정한다. 이 스크립트는 IBus 엔진을 전환하고 실제 키를 보내므로 개인 작업 창과 분리한 테스트 세션에서 실행한다.

```sh
npm ci
GTK_IM_MODULE=ibus XMODIFIERS=@im=ibus CHROMIUM_PATH=/usr/bin/chromium \
  node tests/writer-system-ime.cjs
```

Debian IBus Hangul 기본 설정에서 Escape는 한글 모드를 끄는 키여서 조합이 확정됐다. 취소를 확인할 때는 같은 설정에서 조합 문자열을 Backspace로 모두 지우는 경우와 Escape의 결과를 구분한다. Windows·macOS는 이번에도 미검증이다. [IBus Hangul 설정 소스](https://github.com/libhangul/ibus-hangul/blob/1.5.5/src/engine.c) · [Phase 3 결과](PHASE_3_REPORT.md)
