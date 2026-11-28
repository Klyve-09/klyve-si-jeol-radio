# iOS 최소 지원 버전과 빌드 도구 ADR

승인 · 2026-11-28

## 배경

- 기존 최소 버전 iOS 14.0. App Store Connect 제출 요건은 Xcode 26 이상과 iOS 26 SDK 이상. [App Store 제출 요건](https://developer.apple.com/news/upcoming-requirements/)
- Xcode 26.4 공식 배포 범위와 Kotlin/Native 기본 최소 버전은 iOS 15.0부터. [Xcode 지원 범위](https://developer.apple.com/xcode/system-requirements/) · [Kotlin/Native 지원 버전](https://kotlinlang.org/docs/native-target-support.html#supporting-lower-apple-target-versions)
- Kotlin 2.3.20 지원 상한은 AGP 9.0.0·Gradle 9.3.0. Kotlin 2.4.20은 AGP 9.2.0·Gradle 9.4.1·Xcode 26.4 지원. [KMP 호환성 표](https://kotlinlang.org/docs/multiplatform/multiplatform-compatibility-guide.html#version-compatibility) · [AGP 9.2 요구 사항](https://developer.android.com/build/releases/agp-9-2-0-release-notes#compatibility)

## 결정

- 최소 iOS 15.0 · `IPHONEOS_DEPLOYMENT_TARGET = 15.0`
- 출시 빌드 검증은 Xcode 26.4 계열과 Kotlin 2.4.20
- SwiftUI·AVPlayer 유지. 공유 타입은 Swift Export와 Adapter/Mapping 사용. [iOS Swift Export ADR](ios_swift_export_adr.md)
- iOS 26 이상은 Liquid Glass, 이전 지원 버전은 기본 SwiftUI. [Liquid Glass 적용 가이드](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass)

## 대안

- iOS 14 유지 · Kotlin/Native 설정으로 프레임워크 타겟 조정 가능. Xcode 26.4 공식 범위 밖이므로 실기기 실행·스토어 제출 검증 필요. [Kotlin/Native 하위 버전 설정](https://kotlinlang.org/docs/native-target-support.html#supporting-lower-apple-target-versions) · [Xcode 지원 범위](https://developer.apple.com/xcode/system-requirements/)

## 영향 범위

- **iOS** · 신규 출시 빌드는 iOS 15 이상에 설치. Xcode 설정과 호환성 테스트 기준 갱신
- **Android** · `minSdk = 28`, `targetSdk = 36`, `compileSdk = 37`. Kotlin 갱신 후 `shared`·`androidApp`·feature 빌드와 API 28 재생 확인

## 적용과 롤백

1. Xcode에서 iOS 15.0 설정. Swift Export 산출물의 배포 타겟 확인. [환경 기준](../../AGENTS.md#1-환경)
2. `shared`·Android 앱 빌드 및 feature 테스트 실행. Xcode 26.4 계열에서 iOS 테스트·Release Archive 검증
3. iOS 15에서 기본 SwiftUI·재생, iOS 26에서 Liquid Glass·재생 확인
4. 출시 빌드·재생 검증 실패 시 출시 보류. iOS 14 재검토 시 실기기·스토어 제출 검증 후 새 ADR 작성
