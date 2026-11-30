# Android 데이터 계층을 `:feature:core:data` 모듈로 분리

승인 · 2026-11-29

## 배경

- 기존 AGENTS.md는 Repository 구현 위치를 "같은 feature 또는 data 모듈"로 기술. 모듈 목록에 data 모듈 없음
- `RadioRepository`는 `:feature:main`·`:feature:playback`·`:feature:info`가 함께 사용. 백그라운드 재생 서비스는 재생 주소 갱신에 사용
- Gradle 모듈 구조 변경은 [AGENTS.md §6](../../AGENTS.md#6-adr-필요-조건)의 ADR 대상

## 결정

- `:feature:core:data` 추가. `com.android.library`, `implementation(project(":shared"))`, `minSdk = 28`
- KMP Repository 인터페이스의 Android 구현·HTTP 클라이언트·JSON DTO·Hilt 바인딩 배치
- 다른 feature는 `:shared`의 Repository 인터페이스에만 의존. `:feature:core:data` 의존 금지
- `androidApp`이 `:feature:core:data`에 의존해 Hilt 그래프 조립

## 대안

- `androidApp`에 구현·바인딩 · 모듈 수 유지. composition root에 데이터 구현이 섞이고 Repository 테스트가 앱 모듈에 위치
- 각 feature에 구현 · 같은 Repository 중복 구현

## 영향 범위

- **Android** · Gradle 모듈 1개 추가. `androidApp` 의존성 추가. feature 모듈은 인터페이스 의존 유지
- **iOS** · 변경 없음
- **Desktop·웹** · 변경 없음

## 적용 계획

1. `:feature:core:data` 생성·`settings.gradle.kts` 등록
2. `RadioRepository` Android 구현과 Hilt 바인딩 작성
3. Repository 계약 테스트 작성. `./gradlew :androidApp:assembleDebug`와 모듈 테스트 실행

## 롤백 계획

- 모듈 분리로 빌드 문제 발생 시 구현·바인딩을 `androidApp`으로 이동
- 인터페이스는 `:shared`에 유지되므로 feature 모듈 수정 불필요
