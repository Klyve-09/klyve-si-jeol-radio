# Android·iOS 인터랙티브 컴포넌트에 Rive Runtime 적용

승인 · 2026-12-03

## 배경

- 라디오 튜너·오디오 비주얼라이저·재생 상태 전환 등 인터랙티브 모션을 Android·iOS에서 일관되게 제공 필요
- Android는 Material 3 Expressive, iOS는 Liquid Glass(iOS 26+)·기본 SwiftUI로 플랫폼 네이티브 UI 셸 유지 필요
- Rive는 공식 `rive-android`(minSdk 21+)·`rive-ios`(iOS 14+) 런타임 제공. 반면 Desktop JVM 공식 SDK는 없고, 웹은 WASM 번들·호스팅 부담 존재
- 전 플랫폼 DI + MVI 단방향 흐름에서 Rive 내부 State Machine이 비즈니스 상태의 진실의 원천이 되는 문제 방지 필요

## 결정

- **적용 플랫폼** · Android·iOS 전용. Desktop은 Compose 기본 그래픽/Canvas, 웹은 React 기본 UI·CSS·SVG 사용
- **적용 범위** · 네이티브 UI 셸(내비게이션·목록·폼·시트·접근성)은 각 플랫폼 프레임워크 유지. Rive는 인터랙티브 그래픽·모션 컴포넌트에만 적용
- **단방향 MVI 연동** · MVI `State`를 Rive 입력/ViewModel에 단방향 투영. Rive 사용자 이벤트는 콜백으로 MVI `Intent`로 변환. Rive 내부 상태를 비즈니스 상태의 진실의 원천으로 사용 금지
- **래퍼 격리** · Android는 `:feature:core:ui`, iOS는 `iosApp/DesignSystem/`에 Rive 래퍼 컴포넌트 배치. feature·화면 코드는 래퍼 슬롯만 사용
- **에셋 관리** · `.riv` 파일은 Android·iOS 각 플랫폼 리소스 폴더에 개별 배치. 포함된 폰트·리소스는 [AGENTS.md §2](../../AGENTS.md#2-문서와-디자인-규칙)의 출처·사용 권한 기준 적용

## 대안

- 앱 전체 화면을 Rive로 구성 · Material 3 Expressive·Liquid Glass·시스템 접근성·목록 가상화 상실 및 이중 구현 부담
- Desktop·웹까지 Rive 일괄 적용 · Desktop은 실험적 JNI/C++ 네이티브 빌드·서명 부담, 웹은 WASM 용량·자체 호스팅 관리 비용 증가
- 루트 공통 폴더에 `.riv` 단일 원본 배치 후 빌드 스크립트 복사 · 동기화 스크립트 유지 부담. 소수 에셋 단계에서는 플랫폼별 개별 배치가 단순

## 영향 범위

- **Android** · `:feature:core:ui`에 `app.rive:rive-android`와 Compose 래퍼 배치. `minSdk = 28` 충족. Startup Initializer 등록. Compose API(Beta) 변경 영향은 래퍼에 격리
- **iOS** · `iosApp/DesignSystem/`에 `rive-ios`와 SwiftUI 래퍼 배치. `iOS 15.0` 충족. iOS 26 이상 Liquid Glass 위 투명 배경·Metal 블렌딩 검증 필요
- **Desktop** · Rive 의존성 없음. 동일한 MVI `State`/`Intent` 계약을 받는 Compose Canvas/Vector 슬롯으로 대체
- **웹** · Rive·WASM 의존성 없음. 기존 Vite + React 번들 크기 유지

## 적용 계획

1. Android `:feature:core:ui`에 `rive-android` 의존성과 `RiveInitializer` 설정, 래퍼 컴포넌트 작성
2. iOS `iosApp`에 `rive-ios` 패키지 연결, `DesignSystem/`에 SwiftUI 래퍼 작성
3. Android API 28·최신 기기, iOS 15·iOS 26(Liquid Glass)에서 재생 상태 전환·메모리·배경 블렌딩 검증
4. Desktop·웹의 동일 컴포넌트 슬롯은 네이티브 그래픽으로 구현해 상태 전이 일관성 확인

## 롤백 계획

- Rive 런타임 호환성·성능 문제 발생 시 `:feature:core:ui` 또는 `iosApp/DesignSystem/`의 래퍼 내부를 Compose Canvas·SwiftUI 네이티브 애니메이션으로 교체
- feature 화면·MVI ViewModel·`:shared` 계약은 래퍼 경계 뒤에 있으므로 수정 불필요
