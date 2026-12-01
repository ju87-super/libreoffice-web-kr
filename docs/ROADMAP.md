# LibreOffice Web KR 로드맵

Writer와 ODT를 첫 출시 대상으로 삼는다. 사용자 문서는 브라우저에서 처리하며, 공식 소스와 재현 가능한 배포 파일을 우선 사용한다.

| 단계 | 상태와 다음 판단 |
| --- | --- |
| Phase 1 · 조사와 설계 | LibreOffice·ZetaOffice·Qt 소스 비교, 합성 ODT 시험, 무료 호스팅과 라이선스 조건을 정리했다. [프로젝트 분석](PROJECT_ANALYSIS.md) |
| Phase 2 · Writer 기술 검증 | 해시 기반 실행 환경, 한국어 메뉴 문자열, Noto 문서 글꼴과 합성 ODT 왕복을 검증했다. [Phase 2 보고서](PHASE_2_REPORT.md) |
| Phase 3 · Qt 글꼴과 IME 브리지 | Qt 글꼴 로컬 파생 실험, 실제 Linux IBus, 선택 영역 교체와 CI를 검증했다. [Phase 3 보고서](PHASE_3_REPORT.md) |
| Phase 4 · Writer 제품화 기반 | 제품 셸, 커서 근처 HTML 오버레이, 순서 보장·미저장 보호, 매크로·Worker 실패 시험을 구현했다. 네이티브 인라인 조합, 제품용 Qt 글꼴과 공개 배포 여부는 남아 있다. [Phase 4 보고서](PHASE_4_REPORT.md) |
| 후속 · 네이티브 IME와 Writer 검증 | 실제 Windows·macOS와 기본 설정 Firefox에서 ODT·한글 입력을 확인한다. Qt 입력 컨텍스트와 VCL의 변경 범위를 선택하고, 재현 가능한 툴체인으로 Qt 초기화·Writer 재링크 범위를 산정한다. [인라인 IME](INLINE_IME.md) · [빌드 전략](BUILD_STRATEGY.md) |
| 후속 · 복구 및 정적 배포 | 선택형 복구를 설계·검증한다. 아티팩트 대응 소스와 배포 의무를 확인한 뒤 HTTPS·격리·캐시·용량·비용을 측정한다. [제품 아키텍처](PRODUCT_ARCHITECTURE.md) · [배포 검토](LICENSE_ANALYSIS.md#배포-전-검토) |
| 장기 · Calc·Impress | 공용 파일 입출력을 재사용하고 ODS 수식·한글 편집, ODP 텍스트·레이아웃을 브라우저와 데스크톱에서 양방향으로 검증한다. [모듈 설계](ARCHITECTURE.md#배포와-확장) |
