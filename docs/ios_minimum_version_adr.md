# iOS 출시 최소 버전과 빌드 도구 ADR

상태 승인 · 결정일 2026-11-28

## 배경

- 기존 프로젝트 최소 지원 버전은 iOS 14.0. App Store Connect의 빌드 요건은 Xcode 26 이상과 iOS 26 SDK 이상. 프로젝트에서 사용하는 Xcode 26.4 계열의 공식 배포 타겟과 Kotlin/Native 기본 최소 버전은 iOS 15.0부터. [App Store 제출 요건](https://developer.apple.com/news/upcoming-requirements/) · [Xcode 지원 범위](https://developer.apple.com/xcode/system-requirements/) · [Kotlin/Native 지원 버전](https://kotlinlang.org/docs/native-target-support.html#supporting-lower-apple-target-versions)
- 기존 Kotlin `2.3.20`의 공식 지원 상한은 AGP `9.0.0`과 Gradle `9.3.0`. Kotlin `2.4.20`은 기존 AGP `9.2.0`과 Gradle `9.4.1`을 지원하고, SKIE `0.10.15` 릴리스에서 해당 Kotlin 버전 지원 확인. [KMP 호환성 표](https://kotlinlang.org/docs/multiplatform/multiplatform-compatibility-guide.html#version-compatibility) · [AGP 9.2 요구 사항](https://developer.android.com/build/releases/agp-9-2-0-release-notes#compatibility) · [SKIE 0.10.15 릴리스](https://github.com/touchlab/SKIE/releases/tag/0.10.15)

## 결정

- 프로젝트 출시 최소 버전은 iOS `15.0`, Xcode 설정은 `IPHONEOS_DEPLOYMENT_TARGET = 15.0`.
- 출시 빌드 검증 기준은 Xcode `26.4` 계열, Kotlin `2.4.20`, SKIE `0.10.15`. SwiftUI와 AVPlayer, Adapter 경계 유지. iOS 26 이상에서 Liquid Glass 적용, 그 이전 지원 버전에서 기본 SwiftUI 사용. [Liquid Glass 적용 가이드](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass)

## 대안

- iOS 14 유지. Kotlin/Native의 하위 버전 설정을 사용하면 프레임워크 타겟을 조정할 수 있으나, Xcode 26.4의 공식 배포 타겟 범위 밖이라 iOS 14 실기기 실행과 App Store 제출 경로 검증 필요. [Kotlin/Native 하위 버전 설정](https://kotlinlang.org/docs/native-target-support.html#supporting-lower-apple-target-versions) · [Xcode 지원 범위](https://developer.apple.com/xcode/system-requirements/)

## 영향 범위

- **iOS** — 신규 출시 빌드의 설치 지원 범위는 iOS 15 이상. 최소 버전, Xcode 빌드 설정, iOS 호환성 테스트 기준 갱신.
- **Android** — `minSdk = 28`, `targetSdk = 36`, `compileSdk = 37` 적용. 공통 Kotlin 버전 갱신 후 `shared`, `androidApp`, Android feature 빌드와 API 28 재생 확인.

## 적용과 롤백

1. Xcode 프로젝트 구성 시 `AGENTS.md` 기준에 맞춰 최소 지원 버전 `15.0` 설정. Kotlin/Native 프레임워크 배포 타겟 확인.
2. `shared` 빌드와 Android 앱 빌드·feature 테스트 실행. Mac 빌드 환경에서 Xcode 26.4 계열을 선택해 iOS 테스트·릴리스 Archive 검증. iOS 15에서 기본 SwiftUI 화면과 방송 재생, iOS 26에서 Liquid Glass와 방송 재생 확인.
3. 배포용 빌드 또는 재생 검증 실패 시 출시 보류. iOS 14 지원을 다시 검토할 경우 실기기 실행과 App Store 제출 경로 확인 후 새 ADR로 결정.
