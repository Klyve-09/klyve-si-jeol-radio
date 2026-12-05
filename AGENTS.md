# AGENTS.md — 프로젝트 아키텍처 규칙

- 작업 전 이 파일과 해당 문서 확인
- 하위 `AGENTS.md`에서 상위 규칙 완화 금지
- 용어와 약어는 [프로젝트 용어집](docs/glossary.md) 참고

| 작업 | 확인할 문서 |
|---|---|
| KMP·Android·iOS·Desktop·웹 구현 | [플랫폼 구현 예제](docs/03_dev/platform_implementation_guide.md) |
| 웹·Worker 설치·로컬 실행·폴더 구조 | [웹·Worker 설치 가이드](docs/03_dev/web_worker_installation_guide.md) |
| iOS 브리지·지원 버전 | [Swift Export ADR](docs/01_adr/ios_swift_export_adr.md) · [iOS 최소 지원 버전 ADR](docs/01_adr/ios_minimum_version_adr.md) |
| Desktop 앱·Android 데이터·Rive·진공관 DSP | [Desktop 앱 ADR](docs/01_adr/desktop_app_adr.md) · [Android 데이터 모듈 ADR](docs/01_adr/android_data_module_adr.md) · [Rive UI 런타임 ADR](docs/01_adr/rive_ui_runtime_adr.md) · [진공관 오디오 DSP ADR](docs/01_adr/tube_audio_dsp_adr.md) |
| 채널·편성표·재생 주소 API, 웹·Worker | [라디오 서버 설계와 공통 API 계약](docs/02_api/kmp_radio_server_architecture.md#공통-api) |
| 빌드 산출물·첫 배포·운영 한도 | [배포와 운영](docs/04_ops/release_and_operations.md) |

## 목차

1. [환경](#1-환경)
2. [문서와 디자인 규칙](#2-문서와-디자인-규칙)
3. [프로젝트 모듈 구조](#3-프로젝트-모듈-구조)
4. [아키텍처](#4-아키텍처)
   - [4.1 KMP 경계 규칙](#41-kmp-경계-규칙)
   - [4.2 Repository 인터페이스 규칙](#42-repository-인터페이스-규칙)
   - [4.3 iOS 브리지와 JetBrains Swift Export](#43-ios-브리지와-jetbrains-swift-export)
   - [4.4 Android 아키텍처 규칙](#44-android-아키텍처-규칙)
   - [4.5 iOS 아키텍처 규칙](#45-ios-아키텍처-규칙)
   - [4.6 클라이언트 공통 MVI와 Desktop·웹 아키텍처](#46-클라이언트-공통-mvi와-desktop웹-아키텍처)
   - [4.7 로깅](#47-로깅)
5. [작업별 완료 조건과 검증](#5-작업별-완료-조건과-검증)
6. [ADR 필요 조건](#6-adr-필요-조건)
7. [의사결정 이력](#7-의사결정-이력)
8. [코드 가독성](#8-코드-가독성)
9. [배포와 운영](#9-배포와-운영)

## 1. 환경

| 항목 | 기준 |
|---|---|
| Kotlin / Compose Compiler | 2.4.20 |
| AGP | 9.2.0 |
| Gradle Wrapper | 9.4.1 |
| JDK | 17 |
| Android | Android 9.0 이상 · `minSdk = 28`, `targetSdk = 36`, `compileSdk = 37` |
| iOS | iOS 15.0 이상 · 출시 빌드 검증은 Xcode 26.4 계열 |
| Desktop | macOS·Windows·Linux · Compose Multiplatform JVM 앱 |
| 웹·Worker | Node.js 24 LTS · `npm` · Vite + React / Cloudflare Workers + Wrangler |
| Rive Runtime | Android·iOS 인터랙티브 컴포넌트 전용 · 네이티브 UI 셸 유지 |
| 진공관 오디오 DSP | `native/tube_dsp/` C++17 코어 · Android Media3 AudioProcessor / iOS AVAudioEngine(2차) |
| 차량용 | 미지원 · Android Auto·Android Automotive OS·CarPlay |
| Mac | M 시리즈 · 빌드 서버 Mac Mini M1 |

### 1.1 출시 및 SDK 호환성

- 스토어 제출 전 대상 API와 Xcode·SDK 요건 확인. [Google Play](https://support.google.com/googleplay/android-developer/answer/11926878) · [App Store Connect](https://developer.apple.com/news/upcoming-requirements/)
- Compose BOM·AndroidX 추가 또는 갱신 시 AAR의 SDK 요구 사항과 AGP 지원 범위 확인. [AGP 9.2 지원 범위](https://developer.android.com/build/releases/agp-9-2-0-release-notes#compatibility)

### 1.2 빌드 도구 변경 시 검증

- Kotlin·AGP·Gradle 조합은 KMP 호환성 표 기준. Compose Compiler는 Kotlin과 같은 버전. [KMP 호환성 표](https://kotlinlang.org/docs/multiplatform/multiplatform-compatibility-guide.html#version-compatibility) · [Compose Compiler 설정](https://developer.android.com/develop/ui/compose/setup-compose-dependencies-and-compiler)
- Kotlin·AGP·Gradle 변경 시 `:shared`, `:androidApp`, `:feature:*`, `iosApp` 빌드 검증
- Kotlin·Gradle 변경 시 등록된 `:desktopApp`도 검증
- Xcode 변경 시 iOS 15 배포 타겟과 Swift concurrency 검증
- Android SDK Build Tools·NDK·Xcode 버전 변경은 PR에 기록

### 1.3 최초 Gradle 설정

- `:androidApp`과 `:feature:*`는 AGP 내장 Kotlin 사용. `org.jetbrains.kotlin.android` 적용 금지
- Hilt·Room 어노테이션 프로세서는 KSP(`com.google.devtools.ksp`) 사용. `org.jetbrains.kotlin.kapt` 적용 금지
- 루트 `plugins`에서 Kotlin 플러그인 버전 2.4.20을 `apply false`로 명시. 예시 `org.jetbrains.kotlin.multiplatform`, `org.jetbrains.kotlin.plugin.compose`
- AGP 9.2 기본 KGP는 2.2.10. 루트 플러그인으로 KGP를 2.4.20에 맞춤. [AGP 내장 Kotlin과 KGP 버전](https://developer.android.com/build/migrate-to-built-in-kotlin#kotlin-version)
- Gradle 의존성·플러그인 버전은 `gradle/libs.versions.toml`을 단일 출처로 관리

## 2. 문서와 디자인 규칙

- 루트 지침은 `AGENTS.md`에 작성. 변경 사유는 PR에 기록
- 문서 파일·폴더 이름은 ASCII `snake_case`
- 문서 규칙·설명은 한 항목에 한 가지 요점만 작성. `확인`·`사용`·`금지` 등 짧은 말로 마무리
- KMP 경계·iOS 브리지·DI·Gradle 모듈 구조·지원 OS 변경은 §6에 따라 ADR 기록
- 코드·문서에 실제 API 키 등 인증 정보 금지. 환경 변수 예시는 자리표시자 사용
- 로컬 환경 변수 파일·keystore·provisioning profile·서명 키는 커밋 제외
- Firebase 설정 파일 `google-services.json`·`GoogleService-Info.plist`는 비공개 저장소에서만 커밋. 공개 전환 시 제외
- 공통 브랜드·색상·타이포그래피·레이아웃 적용. 단위·컴포넌트 크기·플랫폼 제약은 플랫폼 디자인 문서(추후 추가) 우선
- 디자인 토큰 변경은 별도 구현 작업. 디자인 문서 규칙만 갱신할 때는 문서만 수정
- 출처·사용 권한을 확인한 폰트·`.riv` 리소스만 사용. 폰트 추가·교체 정책은 ADR 기록

## 3. 프로젝트 모듈 구조

목표 구조. AGP 9.x에서 KMP 계약과 Android 앱 진입점 분리

### 3.1 `shared`

- 플러그인 `org.jetbrains.kotlin.multiplatform`, `com.android.kotlin.multiplatform.library`
- Android 타겟에 `minSdk = 28`, `compileSdk = 37` 명시
- `:desktopApp`용 JVM 타겟 추가. iOS 사용 범위는 §4.3 적용
- 계약 모델·Repository 계약·핵심 도메인 전이 순수 Reducer는 `src/commonMain/kotlin`, 공통 계약 테스트는 `src/commonTest/kotlin`
- 플랫폼 소스 세트는 `src/androidMain/kotlin`·`src/iosMain/kotlin`·`src/jvmMain/kotlin`
- `com.android.application`, Activity·Application 등 앱 진입점, Repository 구현체, NDK·JNI 코드 금지
- HTTP·JSON 디코딩·미디어 플레이어·네트워크 상태·백그라운드 생명주기는 각 플랫폼 모듈에서 구현

### 3.2 `androidApp`

- `com.android.application` 적용. `:shared`, `:feature:core:data`, 모든 feature 모듈에 의존해 Hilt 그래프 조립
- `org.jetbrains.kotlin.multiplatform` 적용 금지
- `@HiltAndroidApp` Application·`MainActivity`·`AndroidNavigationRoot` 배치
- 내비게이션은 Navigation Compose(type-safe 라우트) 사용
- `AndroidNavigationRoot`가 Scaffold 하단에 `:feature:playback` 미니 플레이어를 배치하고, feature 간 재생 요청은 콜백·상태 파라미터로 연결
- `defaultConfig.minSdk = 28`, `defaultConfig.targetSdk = 36`, `compileSdk = 37` 명시
- `targetSdk = 36` 기준에 맞춰 `AndroidNavigationRoot`에서 edge-to-edge inset과 predictive back 처리

### 3.3 `feature/*`

- 목표 모듈 `:feature:core:ui`·`:feature:core:data`·`:feature:main`·`:feature:playback`·`:feature:info`·`:feature:settings`
- 모든 feature 모듈을 `settings.gradle.kts`에 등록
- Android 라이브러리 `com.android.library`, `minSdk = 28`, `compileSdk = 37` 적용
- KMP 플러그인 적용과 iOS 코드 생성 금지
- ViewModel·Screen·전용 Hilt 바인딩은 해당 feature에 배치
- KMP Repository의 Android 구현·Android 전용 Repository 인터페이스·HTTP 클라이언트·JSON DTO·Hilt 바인딩은 `:feature:core:data`. [Android 데이터 모듈 ADR](docs/01_adr/android_data_module_adr.md)
- `BuildConfig` 등 앱 전용 값의 계약은 사용 모듈(예: API 주소 계약은 `:feature:core:data`), 구현과 DI 조립은 `androidApp` composition root
- 화면 UI 셸은 Jetpack Compose와 Material 3 Expressive. 테마와 Rive 래퍼·`.riv` 리소스는 `:feature:core:ui`. [Rive UI 런타임 ADR](docs/01_adr/rive_ui_runtime_adr.md)
- 재생과 백그라운드 재생 제어는 `:feature:playback`에서 Media3 사용. 진공관 DSP는 `native/tube_dsp/`(C++17)를 CMake·JNI와 Media3 커스텀 `BaseAudioProcessor`로 연동. [진공관 오디오 DSP ADR](docs/01_adr/tube_audio_dsp_adr.md)
- `:feature:playback` manifest에 `MediaSessionService`(`foregroundServiceType="mediaPlayback"`), `FOREGROUND_SERVICE_MEDIA_PLAYBACK` 권한 선언. 서비스에 `@AndroidEntryPoint`로 Repository 주입

| 모듈 | 의존 허용 |
|---|---|
| `androidApp` | `:shared`, `:feature:core:data`, 모든 feature |
| `:feature:{main,playback,info,settings}` | `:shared`, `:feature:core:ui` |
| `:feature:core:data` | `:shared` |
| `:feature:core:ui` | 없음 (필요 시 `:shared`) |
| feature ↔ feature | 금지 |

### 3.4 `iosApp`

- SwiftUI 앱 진입점, `IPHONEOS_DEPLOYMENT_TARGET = 15.0` 명시. 테스트 타깃 `iosAppTests` 구성
- UI 셸은 iOS 26 이상 Liquid Glass, 이전 지원 버전은 기본 SwiftUI. `#available(iOS 26, *)` 분기와 Rive 래퍼·`.riv` 리소스는 `DesignSystem/`에 집중. [Rive UI 런타임 ADR](docs/01_adr/rive_ui_runtime_adr.md)
- `Playback/`에 1차 AVPlayer 어댑터, `AVAudioSession`, `MPNowPlayingInfoCenter`, `MPRemoteCommandCenter` 배치. `Info.plist`에 `UIBackgroundModes: audio` 선언
- 2차 진공관 DSP는 HLS 미지원인 `MTAudioProcessingTap` 금지. FFmpeg(LGPL) 또는 경량 HLS 파서 + `AudioToolbox` → `AVAudioEngine` → Objective-C++(`.mm`)로 `native/tube_dsp/` 연동. [진공관 오디오 DSP ADR](docs/01_adr/tube_audio_dsp_adr.md)
- `Repository/`는 공통 API JSON을 Codable로 Swift 타입에 디코딩
- `Adapter/`·`Mapping/`에서 공유 `enum`·`sealed` 타입과 순수 함수를 Swift 타입으로 감싸 제공
- 화면별 MVI 코드는 `Features/{Main,Playback,Info,Settings}/`에 배치. `Repository/`·`Playback/`·`Features/`·`DesignSystem/`·`AppContainer.swift`는 Swift 타입만 사용
- Debug·Release API 주소 등 환경별 설정은 `.xcconfig`로 분리
- 브리지는 §4.3, Repository·MVI·DI는 §4.5 적용

### 3.5 `desktopApp`

- Compose Multiplatform JVM 앱 하나로 macOS·Windows·Linux 지원. `:shared`의 계약 모델·Repository 계약·순수 Reducer 사용
- 창·화면·API 클라이언트·재생 어댑터 배치. 재생 엔진은 개발 중 결정. [Desktop 앱 ADR](docs/01_adr/desktop_app_adr.md)
- Rive Runtime 미사용. 동일 MVI 상태를 받는 Compose 기본 그래픽·Canvas 컴포넌트 사용
- 화면 상태·DI는 §4.6.2 적용

### 3.6 `web`과 `worker`

- 설치·로컬 실행·폴더 구조는 [웹·Worker 설치 가이드](docs/03_dev/web_worker_installation_guide.md) 기준
- 웹은 TypeScript + Vite + React. 채널 목록·편성표·재생 화면 제공. Rive Runtime 미사용
- 웹은 같은 도메인의 `/api/v1/*` 사용. Vite 결과물은 Static Assets로 `/`에서 제공
- 웹 화면 상태·DI는 §4.6.3 적용
- Worker는 Cloudflare Workers 무료 플랜의 TypeScript 백엔드. `/api/v1/*`로 채널 목록·편성표·재생 주소 제공
- Cron Trigger로 편성표 수집. Workers KV에 편성표와 재사용 가능한 재생 주소 보관
- 플레이어는 방송 스트림 서버에 직접 연결. [플랫폼별 재생](docs/02_api/kmp_radio_server_architecture.md#플랫폼별-재생)
- 웹은 채널별 HTTPS 재생과 hls.js 사용 시 HLS 리소스 CORS 검증
- 제공 채널은 HTTPS 스트림으로 재생 가능한 채널만. 앱의 cleartext 허용·ATS 예외 추가 금지

## 4. 아키텍처

### 4.1 KMP 경계 규칙

- `shared/commonMain`은 Android·iOS·Desktop의 계약과 순수 도메인 규칙 계층
- 허용 범위는 채널·편성표·재생 주소·진공관 톤 프리셋 계약 모델, `interface`·`data class`·`sealed class`·`sealed interface`·`enum class`, 오류·결과 타입, 부작용 없는 순수 mapper·validator 및 핵심 도메인 전이 순수 Reducer
- 핵심 도메인 전이 순수 Reducer는 `enum`·`sealed`·원시 타입 중심의 동기 순수 함수로 작성
- `kotlinx.serialization` 등 JSON 직렬화 라이브러리·어노테이션 금지 (JSON DTO는 각 플랫폼 데이터 계층에 배치)
- Repository·UseCase·ViewModel 구현, 네트워크·DB·파일 시스템·Keychain·SharedPreferences 구현 금지
- 플랫폼 API·DI·UI 프레임워크·로거 구현 금지
- 공개 인터페이스에 `Flow`·`StateFlow`·`SharedFlow` 노출 금지

#### 4.1.1 `expect/actual`

- 플랫폼 브리지에 불가피한 경우 ADR 승인 후 수동 작성
- 같은 PR에 Android·iOS actual과 테스트 포함. Desktop 적용 시 해당 actual과 테스트도 포함
- 라이브러리·빌드 도구가 생성한 코드는 예외 가능

### 4.2 Repository 인터페이스 규칙

- 공통 인터페이스는 `shared/commonMain`의 `repository` 패키지
- 계약 추가·변경과 Android 구현, Swift 프로토콜·iOS 구현, 양 플랫폼 테스트를 같은 PR에 포함. Desktop에서 사용 시 Desktop 구현·테스트도 포함
- 일회성 API 기본. 일회성 비동기 호출은 Kotlin `suspend fun`과 Swift Repository 프로토콜의 `async` 사용 가능
- 실패는 sealed 오류 타입 또는 `XxxResult` sealed class·sealed interface. `Result<T>`·Flow 계열 직접 노출 금지
- [KMP Repository 예제](docs/03_dev/platform_implementation_guide.md#kmp-repository)

### 4.3 iOS 브리지와 JetBrains Swift Export

#### 4.3.1 브리지 경계

- iOS 공유 타입은 Kotlin 2.4.20 내장 Swift Export 사용
- 생성된 `Shared`는 `iosApp/Adapter`·`iosApp/Mapping`에서만 import. 해당 경로에는 KMP 타입 처리 파일만 배치
- SwiftUI View·ViewModel·Repository 구현체·Playback·DesignSystem·AppContainer의 KMP 모듈 import 금지 (CI 또는 SwiftLint 검사 권장)
- iOS의 `Shared` 사용 범위는 `enum`·`sealed` 타입과 순수 mapper·validator·도메인 전이 Reducer
- 공통 API JSON 디코딩은 Swift Repository의 Codable 사용. KMP 계약 모델로 디코딩 금지
- `sealed class`·`sealed interface`는 생성된 `sealedType()`으로 모든 경우 분기. 타입 이름·시그니처는 생성 모듈에서 확인. [Kotlin 2.4.20의 sealed 타입 지원](https://kotlinlang.org/docs/whatsnew2420.html#sealed-classes)
- Swift에서 KMP Repository 생성·호출·구현 금지
- Adapter/Mapping에서는 동기 순수 함수만 호출. Kotlin `suspend fun` 호출 필요 시 ADR
- Swift Export 공개 API에 `Flow`·`StateFlow`·`SharedFlow` 노출 금지

#### 4.3.2 iOS 15 Swift concurrency

- Swift concurrency와 SwiftUI `.task` 사용 가능
- View 로드 시 비동기 작업은 자동 취소되는 `.task` 우선 사용
- `Task { await ... }`는 버튼 탭 등 명시적 사용자 액션에서 사용
- ViewModel은 `@MainActor`

#### 4.3.3 빌드 연동과 검증

- iOS 기기·Apple Silicon 시뮬레이터 타겟 구성. Swift 모듈 이름은 `Shared`
- Xcode Run Script에서 저장소 루트의 `./gradlew :shared:embedSwiftExportForXcode`로 직접 연동. [Gradle과 Xcode 설정 예제](docs/03_dev/platform_implementation_guide.md#swift-export-설정)
- Swift Export는 Alpha. Kotlin 변경 시 Gradle DSL·Xcode 연동·생성 Swift API·Adapter/Mapping 컴파일 확인
- 생성 API 변경에 따른 Swift 수정은 Adapter/Mapping에서 처리. [Swift Export ADR](docs/01_adr/ios_swift_export_adr.md)
- 초기 연동 시 Apple Silicon 시뮬레이터 빌드·Adapter/Mapping 컴파일 확인
- 출시 전 Xcode 26.4 계열로 시뮬레이터 빌드와 iOS 기기용 Release Archive 확인
- iOS 15에서 Adapter/Mapping 동작·채널 조회·재생 검증

### 4.4 Android 아키텍처 규칙

#### 4.4.1 Android 9 호환성

- `minSdk = 28` 유지. API 29 이상 기능은 `Build.VERSION.SDK_INT` 분기 또는 AndroidX 호환 API 사용
- 런타임 변경 시 API 28 기기 또는 에뮬레이터에서 스모크 테스트
- 호환성을 이유로 AndroidX·Compose·Material 의존성 임의 하향 금지

#### 4.4.2 ViewModel과 UI

- Hilt 사용. ViewModel은 Repository 인터페이스에 의존. 구현체·Retrofit·Room·DataStore 직접 참조 금지
- DI + MVI 단방향(`State`·`Intent`·`Effect`·`Reducer`) 적용. State 갱신은 `_state.update { ... }` 우선
- Flow는 Android presentation·data 계층에 한정
- 화면 이동·토스트·스낵바 등 일회성 UI 동작은 `Effect` 사용
- 토스트·스낵바 표시는 `AndroidNavigationRoot` 담당. feature는 `ShowToast` Effect 또는 라우트 콜백으로 요청
- 대화상자·바텀 시트 표시 여부와 사용자 결정 상태는 `State`로 관리. 입력 검증 메시지는 해당 필드 근처에 표시
- [Android ViewModel 예제](docs/03_dev/platform_implementation_guide.md#android-viewmodel)

#### 4.4.3 Repository 구현

- `:feature:core:data`에서 KMP Repository 인터페이스 구현. Hilt 바인딩도 같은 모듈에 배치
- Retrofit·Room·DataStore·Firebase 등 Android/JVM 의존성 사용 가능
- `CancellationException` 재전파. 복구 가능한 예외는 도메인 결과로 변환
- HTTP 오류는 상태와 `error.code`로 변환. [Android Repository 예제](docs/03_dev/platform_implementation_guide.md#android-repository)

### 4.5 iOS 아키텍처 규칙

- DI + MVI 단방향(`State`·`Intent`·`Effect`·`Reducer`) 적용. `@MainActor final class XxxViewModel: ObservableObject`
- `State`·`Effect`는 `@Published private(set) var`, 입력 진입점은 `onIntent(_:)`
- ViewModel 소유 View는 `@StateObject`, 참조하는 자식 View는 `@ObservedObject`, 값 바인딩은 `@Binding`
- iOS 16 이상 전용 API는 가용성 분기와 iOS 15 fallback 적용
- iOS 17 Observation·`@Observable`·`@Bindable` 금지. 최소 iOS 17 이상으로 변경 시 ADR 승인과 별도 마이그레이션 PR로 전환 검토
- Repository는 `URLSession` 등 iOS API와 Codable 사용. ViewModel과는 Swift 타입만 교환
- Repository의 도메인 실패는 `XxxResultSwift` enum으로 반환. `throws`는 취소 전파에만 사용
- SwiftUI App 진입점의 `AppContainer`에서 Repository 조립. ViewModel 생성자에 Swift Repository 프로토콜 타입으로 주입
- Preview·테스트는 Mock Repository 주입
- Swinject·Resolver 등 DI 프레임워크 금지
- `@Environment`·`@EnvironmentObject`를 통한 ViewModel 공유 금지. `@Environment`는 필요한 경우 `AppContainer` 전달에만 사용
- [iOS Repository와 Adapter 예제](docs/03_dev/platform_implementation_guide.md#ios-repository와-adapter) · [iOS ViewModel·View·AppContainer 예제](docs/03_dev/platform_implementation_guide.md#ios-viewmodel과-view)

### 4.6 클라이언트 공통 MVI와 Desktop·웹 아키텍처

#### 4.6.1 공통 DI·MVI와 Rive 단방향 연동

- Android·iOS·Desktop·웹은 모두 DI + MVI 단방향(`State`·`Intent`·`Effect`·`Reducer`) 적용
- 앱 진입점에서 Repository를 조립해 ViewModel·스토어에 주입. 화면은 `Intent` 전달과 읽기 전용 `State` 표시 담당
- 공통 동작의 초기 상태·`Intent` 의미·상태 전이·오류 처리·재시도 조건 통일
- 재생 주소 갱신·재시도 수치는 [재생 주소 조회와 갱신](docs/02_api/kmp_radio_server_architecture.md#재생-주소-조회와-갱신) 기준
- 구현된 클라이언트의 공통 `State`·`Intent`·`Effect` 이름과 의미 통일. `State` 필드명·기본값·null 허용 의미 일치. 공통 필드 변경은 같은 PR에 반영
- Android·iOS Rive 컴포넌트는 `MVI State`를 단방향 투영하고 사용자 이벤트는 `MVI Intent`로 변환. Rive 내부 상태를 비즈니스 상태의 진실의 원천으로 사용 금지
- 진공관 DSP의 프리셋·바이패스·예열 상태는 `MVI State`로 관리. 매직아이·레벨 미터용 고빈도 오디오 RMS/피크(초당 30~60회)는 `MVI State`와 분리된 전용 경량 스트림·콜백으로 Rive에 전달
- UI 타입은 각 앱에서 정의. 네이티브 공통 계약 모델·핵심 도메인 전이 순수 Reducer는 `shared/commonMain` 배치
- iOS View·ViewModel에 공유 타입 직접 노출 금지. 웹은 공통 HTTPS JSON 계약 사용
- 공통 필드명 우선 사용 · `isLoading`, `isRefreshing`, `isEmpty`, `error`, `errorMessage`, `items`, `selectedItem`
- `error`는 도메인 오류, `errorMessage`는 표시 문구. 표시만 필요하면 `errorMessage` 사용. 재시도 판단·로깅이 필요하면 두 필드 분리
- 공통 API 오류는 HTTP 상태와 `error.code`로 해석. [공통 API 오류 응답](docs/02_api/kmp_radio_server_architecture.md#오류-응답)

#### 4.6.2 Desktop 아키텍처

- `:desktopApp`의 `main()`에서 Repository 구현체 생성. `viewModel { ... }`에서 생성자로 Repository 인터페이스 주입
- MVI `State`를 읽기 전용 `StateFlow`로 노출. 창·화면 생명주기에 맞춰 구독
- 기본 `viewModelScope` 또는 `Lifecycle.coroutineScope` 사용 시 Desktop JVM에 `kotlinx-coroutines-swing` 적용. [Compose ViewModel](https://kotlinlang.org/docs/multiplatform/compose-viewmodel.html#set-up-dependencies) · [Desktop 생명주기](https://kotlinlang.org/docs/multiplatform/compose-lifecycle.html)
- [Desktop ViewModel 예제](docs/03_dev/platform_implementation_guide.md#desktop-viewmodel)

#### 4.6.3 웹 아키텍처

- Vite 진입점에서 `/api/v1/*` 클라이언트를 쓰는 Repository 생성. TypeScript MVI 스토어 팩토리에 주입
- Repository는 공통 계약에 맞춰 JSON 해석
- 스토어는 `onIntent` 처리 함수와 읽기 전용 `State` 조회·구독 API 제공
- React 화면은 `useSyncExternalStore`로 스토어 구독. 제거 시 구독 해제. [React 스토어 구독](https://react.dev/reference/react/useSyncExternalStore)
- 웹 빌드 검증에 TypeScript 타입 검사 포함. [Vite 타입 검사](https://vite.dev/guide/features#transpile-only) · [웹 스토어 예제](docs/03_dev/platform_implementation_guide.md#웹-스토어)

### 4.7 로깅

- Debug는 Android `Timber.DebugTree` → Logcat, iOS `OSLog`의 `Logger` → 시스템 로그. Crashlytics 전송 비활성화
- Android·iOS Release는 Crashlytics로 크래시와 선별한 비치명 오류 보고. 커스텀 로그는 오류 진단에 필요한 정보만 포함. [Android Crashlytics](https://firebase.google.com/docs/crashlytics/android/customize-crash-reports) · [iOS Crashlytics](https://firebase.google.com/docs/crashlytics/ios/customize-crash-reports)
- Desktop은 JVM 로거, 웹은 브라우저 콘솔. 배포 빌드는 진단에 필요한 오류만 기록. 웹 Crashlytics는 Preview로 별도 검토. [웹 Crashlytics](https://firebase.google.com/docs/crashlytics/web/get-started)
- Worker의 API·Cron 오류는 Workers Logs에 구조화해 기록. [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/)
- 인증 정보·개인정보·토큰 포함 재생 URL은 로그와 오류 보고서에서 제외
- `shared/commonMain`에 공통 로거 인터페이스·구현체 금지

## 5. 작업별 완료 조건과 검증

### 5.1 구현과 테스트 범위

해당 작업 유형의 완료 조건 모두 적용

- **공통 KMP Repository·순수 Reducer 추가·변경** · 같은 PR에 아래 항목 포함
  - 공통 계약·필요 계약 모델·오류/결과 타입·`commonTest` 단위 테스트
  - Android 구현·Hilt 바인딩
  - iOS Swift 프로토콜·구현·필요 Adapter/Mapping
  - 양 플랫폼 Repository 계약 테스트와 변경한 ViewModel 테스트
  - Desktop에서 계약 사용 시 Desktop 구현·테스트
- **공통 UI 피처**
  - 해당 앱의 ViewModel 또는 스토어 테스트로 §4.6.1 MVI 상태 전이 검증
  - 구현된 클라이언트에 공통 상태 변경 반영. Android·iOS는 API 28·iOS 15 호환성 확인
- **플랫폼 단독 변경**
  - 변경 플랫폼 구현과 영향받는 빌드·테스트 확인
  - 런타임 변경 시 Android API 28 또는 iOS 15에서 해당 플랫폼 검증
  - Liquid Glass·Rive 변경 시 iOS 26 이상도 확인
- **웹·Worker 변경**
  - 영향받는 웹·Worker 타입 검사·빌드·테스트 실행
  - `/api/v1/*` 계약 변경 시 성공·실패 JSON과 해당 API를 쓰는 앱·웹 호환성 확인
  - 초기 Worker 응답은 [공통 API 계약](docs/02_api/kmp_radio_server_architecture.md#공통-api) 예시로 검증
- **빌드 도구 변경** · §1.2 플랫폼·타겟 검증. Swift Export 변경 시 §4.3.3 검증
- **문서·Git 제외 규칙 변경**
  - 문서 링크·예시·지침 일관성 확인. `AGENTS.md`는 32 KiB 이내
  - 제외 규칙은 `git check-ignore`로 검증

### 5.2 검증 진입점

| 대상 | 검증 |
|---|---|
| 공통 계약·순수 Reducer | `./gradlew :shared:build` |
| Android | `./gradlew :androidApp:assembleDebug`와 영향받는 feature 모듈 테스트 |
| iOS | 프로젝트 또는 워크스페이스와 대상 시뮬레이터를 지정해 `xcodebuild test -scheme iosApp` 실행 |
| Desktop | `./gradlew :desktopApp:build`와 모듈 테스트 |
| 웹 | `npm --prefix web run build`(TypeScript 타입 검사 포함)와 테스트 |
| Worker | `npm --prefix worker` 타입 검사·테스트와 로컬 `wrangler` 응답 확인 |

모듈 미구성 또는 테스트 환경 부족 시 미실행 항목과 사유 기록

## 6. ADR 필요 조건

- iOS·Android 최소 지원 버전 변경
- `ObservableObject`에서 `@Observable`로 전환
- iOS 브리지 변경 또는 SwiftUI View·iOS ViewModel의 KMP 타입 직접 사용 허용
- `suspend fun` 허용 범위 변경 또는 `expect/actual` 허용 범위 확대
- `commonMain`에 구현 계층 추가 또는 `shared`에 Android 앱 진입점 추가
- iOS DI 프레임워크 도입 또는 Android DI 프레임워크 변경
- Gradle 모듈 구조 변경
- 폰트 추가·교체 정책 변경, Rive 적용 플랫폼 확장, 또는 진공관 DSP 파이프라인 변경(iOS HLS 디코더 확정 포함)

ADR 필수 항목 · 배경, 결정, 대안, 영향 범위, 마이그레이션·롤백 계획, Android·iOS 영향

## 7. 의사결정 이력

지원 OS·KMP 공유 범위·MVI·라우팅·Rive·진공관 DSP·iOS 브리지·Desktop·서버·웹·제공 채널의 선택 근거는 [아키텍처 결정 이력](docs/03_dev/platform_implementation_guide.md#아키텍처-결정-이력) 참고

## 8. 코드 가독성

- Kotlin·Swift·TypeScript는 역할이 드러나는 이름, 좁은 변수 범위, 가드 절 사용
- 제어문 중첩 최대 2단계, 한 줄 최대 100자
- 함수·UI 컴포넌트마다 역할 하나. 주석은 구현 이유, 테스트명은 상황과 기대 결과 명시
- [코드 가독성 가이드](docs/03_dev/platform_implementation_guide.md#코드-가독성)

## 9. 배포와 운영

- 웹과 공통 API 먼저 배포
- 첫 배포에서 동일 채널로 목록 조회 → 재생 주소 조회 → 방송사 스트림 직접 재생을 플랫폼별 검증
- [배포 산출물·운영 한도·플랫폼별 스모크 테스트](docs/04_ops/release_and_operations.md)
