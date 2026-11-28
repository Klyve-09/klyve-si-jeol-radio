# iOS Kotlin 연동에 JetBrains Swift Export 적용

승인 · 2026-11-28

## 배경

- `shared/commonMain`은 채널·편성표·재생 주소 계약 정의
- iOS는 Swift Repository로 HTTP 처리, AVPlayer로 재생. KMP 타입 참조는 Adapter/Mapping으로 제한
- Kotlin 2.4.20 Swift Export는 `suspend` → Swift `async`, `enum`, `sealedType()` 분기 지원. [Swift Export 공식 문서](https://kotlinlang.org/docs/native-swift-export.html) · [Kotlin 2.4.20 변경 사항](https://kotlinlang.org/docs/whatsnew2420.html#sealed-classes)

## 결정

- iOS 공유 타입은 Kotlin 2.4.20 내장 Swift Export 사용
- Xcode에서 `:shared:embedSwiftExportForXcode` 직접 연동. `Shared`는 Adapter/Mapping에서만 import
- iOS Repository 구현은 Swift 프로토콜 사용. KMP 계약의 일회성 비동기 호출은 `suspend fun` 허용
- Swift에서 Kotlin 비동기 함수 사용 시 Adapter/Mapping에서 생성된 `async` API·오류·취소 검증
- KMP 공개 계약에 `Flow`·`StateFlow`·`SharedFlow` 노출 금지
- Swift Export는 Alpha. Kotlin 변경 시 Gradle DSL·Xcode 연동·생성 Swift API·Adapter/Mapping 컴파일 확인. [Swift Export 설정과 제약](https://kotlinlang.org/docs/native-swift-export.html)

## 대안

- Objective-C export · 프레임워크로 Kotlin 연동. Adapter/Mapping에서 `sealed` 계층 분기와 타입 변환을 직접 구현. [Kotlin Swift/Objective-C 연동](https://kotlinlang.org/docs/native-objc-interop.html)

## 영향 범위

- **iOS** · `:shared`에서 `Shared` 생성, `iosApp`의 Xcode 빌드에 연동. iOS 15.0 배포 타겟, Xcode 26.4 계열로 출시 검증. SwiftUI·Swift Repository·AVPlayer 경계 유지. [iOS 최소 지원 버전 ADR](ios_minimum_version_adr.md)
- **Android** · 기존 KMP 모델·Repository 계약, AGP·SDK 설정 유지

## 적용 계획

1. `:shared`에 `swiftExport { moduleName = "Shared" }` 설정. Xcode Run Script에서 Gradle 연동 작업 호출. [설정 예시](../03_dev/platform_implementation_guide.md#swift-export-설정)
2. iOS에서 쓰는 채널·편성표·재생 주소의 생성 Swift API 확인. Adapter/Mapping에서 타입 변환
3. Xcode 26.4에서 Apple Silicon 시뮬레이터 빌드·기기용 Release Archive 검증
4. iOS 15 기기에서 공유 모델 변환·채널 조회·재생 확인. `:shared`·Android 앱 빌드

## 롤백 계획

- Swift Export 문제로 출시 빌드 실패 시 해당 iOS 기능의 공유 타입 연동 철회
- Swift Repository에서 동일 공통 API 응답을 Swift 타입으로 디코딩
- 브리지 방식 변경은 새 ADR로 결정
