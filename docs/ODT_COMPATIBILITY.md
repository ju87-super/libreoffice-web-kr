# 한국어 ODT 호환성 기초 검증

합성 문서 [korean-writer.fodt](../tests/fixtures/korean-writer.fodt)와 그 ODT [korean-writer.odt](../tests/fixtures/korean-writer.odt)를 사용했다. 정규 ODT는 설치된 LibreOfficeDev 26.8.0.0.alpha0의 `writer8` 필터로 생성했다. 웹은 ZetaOffice 24.2.8.0.beta1의 Writer였다.

## 왕복 결과

| 기능 | 판정 | XML과 렌더링 근거 |
| --- | --- | --- |
| 제목 3단계 | 성공 | `content.xml`의 `text:h`과 수준 1·2·3을 확인했다. 변경한 제목을 웹과 데스크톱 PDF에서도 읽었다. |
| 문단·문자 스타일 | 성공 | `ValidationBody`, `ValidationSerif`가 각각 문단·문자 스타일이며 본문 요소가 참조한다. 브라우저 캔버스와 데스크톱 PDF에서 본문과 세리프 문장의 글꼴 차이가 보였다. |
| 3단계 번호 | 성공 | 중첩 목록과 번호 스타일을 확인했다. 웹 캔버스와 데스크톱 PDF에 `1.`, `1.1.`, `1.1.1.`이 나타났다. |
| 자동 목차 | 성공 | UNO의 인덱스 업데이트 호출 후 자리표시자가 세 제목과 페이지 번호로 바뀌었다. 저자 편집 명령은 실험에서 UNO를 통해 보냈다. 목차는 저장 ODT의 `text:index-body`와 PDF, 데스크톱 출력 및 웹 재열기 화면에서 확인했다. |
| 페이지 스타일·용지·여백 | 성공 | `ValidationPage`에서 A4 210 × 297 mm, 위 20·아래 23·왼쪽 21·오른쪽 22 mm를 확인했다. 단위 변환 허용 오차는 0.15 mm였다. PDF는 한 페이지 A4였다. |
| 한글·한자·영문·문장부호 | 성공 | `한글 가나다, 漢字 한자, English ABC 123! [괄호] “인용”.`과 세리프 문장을 캔버스와 데스크톱 PDF에서 확인했다. 웹·데스크톱 PDF의 글꼴 목록에 `NotoSansCJKkr-Regular`, `NotoSerifCJKkr-Regular`가 포함되고 ODT의 일반·아시아 글꼴 참조가 유지됐다. |
| 양방향 재열기 | 성공 | 데스크톱이 만든 ODT를 웹에서 열어 `WebWriter-`를 입력해 저장했다. 이 파일을 데스크톱에서 ODT로 다시 저장하고 웹에서 열어 `RoundTrip-`을 추가했다. 마지막 ODT와 PDF에서 두 표식을 확인했다. |
| 추가 포맷 및 안정판 비교 | 미검증 | 수동 IME 입력, 복수 페이지, 색인·복합 표, DOCX와 LibreOffice 안정판의 동작은 시험하지 않았다. |

`content.xml`, `styles.xml`, PDF 텍스트·포함 글꼴을 의미 단위로 검사했다. 브라우저 캔버스 PNG와 데스크톱 PDF를 PNG로 변환한 화면도 비교했다. 글자와 배치의 시각 검토는 같은 합성 문서에 한정한다.

## 재현

[서버 시작](PHASE_2_REPORT.md#재현-명령) 후 다음을 실행한다. `soffice`는 데스크톱 Writer의 명령줄 실행 파일이다. PDF에 두 Noto 가족이 포함되는지 확인할 때는 데스크톱 OS에 해당 글꼴을 설치한다.

```sh
python3 tests/check_odt.py tests/fixtures/korean-writer.odt --initial
CHROMIUM_PATH=/usr/bin/chromium npm test
python3 tests/check_odt.py .phase2/evidence/web/saved.odt \
  --pdf .phase2/evidence/web/writer.pdf --marker WebWriter-

mkdir -p .phase2/evidence/desktop
soffice --headless --convert-to odt --outdir .phase2/evidence/desktop \
  .phase2/evidence/web/saved.odt
soffice --headless --convert-to pdf --outdir .phase2/evidence/desktop \
  .phase2/evidence/desktop/saved.odt
python3 tests/check_odt.py .phase2/evidence/desktop/saved.odt \
  --pdf .phase2/evidence/desktop/saved.pdf --marker WebWriter-
pdftoppm -f 1 -l 1 -r 110 -png -singlefile .phase2/evidence/desktop/saved.pdf \
  .phase2/evidence/desktop/page

CHROMIUM_PATH=/usr/bin/chromium WRITER_MARKER=RoundTrip- npm test -- \
  .phase2/evidence/desktop/saved.odt .phase2/evidence/reopened
python3 tests/check_odt.py .phase2/evidence/reopened/saved.odt \
  --pdf .phase2/evidence/reopened/writer.pdf --marker WebWriter- --marker RoundTrip-
```

브라우저 PNG는 `.phase2/evidence/web/writer-edited.png` 및 `.phase2/evidence/reopened/writer-edited.png`에, 데스크톱 문서 화면은 `.phase2/evidence/desktop/page.png`에 있다. 원본 FODT를 다시 변환하려면 별도 출력 폴더에 `soffice --headless --convert-to odt --outdir <폴더> tests/fixtures/korean-writer.fodt`를 실행한다.
