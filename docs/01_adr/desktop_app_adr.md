# Desktop 앱을 Compose Multiplatform JVM 앱 하나로 구성

승인 · 2026-11-29

## 배경

- 지원 환경은 Android·iOS·웹과 macOS·Windows·Linux
- `:desktopApp` 추가는 [AGENTS.md §6](../../AGENTS.md#6-adr-필요-조건)의 ADR 대상
- 기존 문서에서 macOS 재생 주체가 불일치. 서버 문서는 AVPlayer, AGENTS.md·배포 문서는 Compose Desktop 기준

## 결정

- `:desktopApp` 하나로 macOS·Windows·Linux 지원. Compose Multiplatform JVM 앱
- `:shared`에 JVM 타겟 추가. 모델과 Repository 계약 사용
- Repository 구현·ViewModel·창·화면·재생 어댑터는 `:desktopApp`에 배치
- 재생 엔진은 개발 중 결정. 선택 결과는 [아키텍처 결정 이력](../03_dev/platform_implementation_guide.md#아키텍처-결정-이력)에 기록

## 대안

- macOS는 iOS 앱을 Apple Silicon Mac에서 실행 · AVPlayer 재사용, 추가 작업 적음. Mac App Store·Apple Silicon 한정, Windows·Linux 앱 별도 필요
- macOS 전용 SwiftUI 타겟 · 네이티브 재생·UI. macOS 전용 코드 추가 유지 필요

## 영향 범위

- **Desktop** · 대상 OS별 패키징과 서명. [배포와 운영](../04_ops/release_and_operations.md#플랫폼별-배포)
- **Android** · `:shared`의 JVM 타겟 추가로 공통 계약 빌드 대상 증가. Android 구현 변경 없음
- **iOS** · 변경 없음. Swift Export·`iosApp` 구성 유지

## 적용 계획

1. `:shared`에 JVM 타겟 추가. `./gradlew :shared:build` 확인
2. `:desktopApp` 생성·`settings.gradle.kts` 등록. `kotlinx-coroutines-swing` 적용
3. Desktop Repository 구현과 계약 테스트 작성
4. 재생 엔진 후보를 macOS·Windows·Linux에서 HLS·MP3·AAC 재생, 설치 크기, 라이선스, 서명·공증 기준으로 비교 후 결정
5. 대상 OS별 패키지에서 Java 별도 설치 없이 설치 → 실행 → 청취 확인

## 롤백 계획

- 특정 OS에서 재생·패키징 불가 시 해당 OS 배포 보류. 다른 OS 배포 유지
- macOS만 불가 시 iOS 앱의 Apple Silicon Mac 실행 대안 검토 후 새 ADR 작성
