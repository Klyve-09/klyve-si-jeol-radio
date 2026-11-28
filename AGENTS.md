# AGENTS.md — 프로젝트 아키텍처 규칙

이 프로젝트에서 OpenAI Codex가 따라야 할 규칙

- Codex 규칙 파일명 `AGENTS.md`
- 하위 디렉터리의 `AGENTS.md`에서 상위 규칙 완화 금지

---

## 1. 환경

- Kotlin 2.4.20 사용
- SKIE 0.10.15 사용
- AGP 9.2.0 사용
- Gradle Wrapper 9.4.1 고정
- JDK 17 사용
- iOS 15.0 이상 지원. [iOS 최소 버전 ADR](docs/ios_minimum_version_adr.md)
- iOS 출시 빌드 검증 기준은 Xcode 26.4 계열
- Android 9.0 이상 지원
- Android `minSdk`는 28
- macOS는 M 시리즈 Mac에서 사용
- 빌드 서버는 Mac Mini M1 사용

### 1.1 지원 버전 해석 규칙

- `app supports iOS 15 or higher`는 `IPHONEOS_DEPLOYMENT_TARGET = 15.0`으로 해석
- `app supports Android 9.0 or higher`는 `minSdk = 28`로 해석
- Android `minSdk`, `targetSdk`, `compileSdk` 구분
- Android 9.0 지원을 이유로 `targetSdk`를 28로 낮추는 변경 금지
- Android 일반 모바일 앱 출시 설정은 `targetSdk = 36`. Google Play 신규 출시·업데이트 최소 요건은 API 36, 제출 시점에 재확인. [Google Play 대상 API 요건](https://support.google.com/googleplay/android-developer/answer/11926878)
- Android `compileSdk = 37`을 초기 기준으로 사용. Compose BOM 및 AndroidX 의존성 추가 시 AAR 메타데이터와 AGP 지원 범위 확인. Compose UI `1.13` 계열의 SDK `37.1` 요구는 AGP `9.2.0`의 공식 범위(`37.0`까지)를 초과. [AGP 9.2 지원 범위](https://developer.android.com/build/releases/agp-9-2-0-release-notes#compatibility) · [Compose UI 릴리스](https://developer.android.com/jetpack/androidx/releases/compose-ui#1.13.0-alpha03)
- Android API 29+ 기능은 `Build.VERSION.SDK_INT` 분기 또는 AndroidX 호환 API 사용
- App Store Connect 제출 시 Xcode 26 이상과 iOS 26 SDK 이상 사용. [App Store 제출 요건](https://developer.apple.com/news/upcoming-requirements/)
- iOS 16+ 전용 SwiftUI API에는 가용성 분기와 iOS 15 fallback 필수
- Liquid Glass는 iOS 26 이상에서 적용, 이전 지원 버전은 기본 SwiftUI 화면 사용
- SwiftUI Observation(`@Observable`, `@Bindable`) 사용 금지

### 1.2 빌드 환경 고정 규칙

- Gradle Wrapper 버전은 저장소에 고정
- Kotlin·AGP·Gradle 조합은 KMP 지원표 및 SKIE 릴리스 기준으로 선택. Compose Compiler 플러그인 버전은 Kotlin과 동일하게 사용. [KMP 호환성 표](https://kotlinlang.org/docs/multiplatform/multiplatform-compatibility-guide.html#version-compatibility) · [SKIE 0.10.15](https://github.com/touchlab/SKIE/releases/tag/0.10.15) · [Compose Compiler 설정](https://developer.android.com/develop/ui/compose/setup-compose-dependencies-and-compiler)
- Xcode 버전 변경 시 iOS 15 deployment target과 Swift concurrency 동작 검증
- Android SDK Build Tools, NDK, Xcode 버전 변경 시 PR 설명에 명시
- Kotlin, AGP, Gradle 중 하나라도 변경하면 `shared`, `androidApp`, `feature/*`, `iosApp` 빌드 모두 검증
- Kotlin 또는 Gradle 변경 시 등록된 `desktopApp` 빌드도 검증

---

## 2. 관리 파일 운영 규칙

루트 디렉터리에 `AGENTS.md` 배치

### 2.1 변경 규칙

- Agent 규칙 변경 PR에 변경 사유 필수
- 상위 규칙과 충돌하는 하위 `AGENTS.md` 규칙 금지
- KMP 경계, SKIE, DI, Gradle 모듈 구조, 지원 OS 버전 변경 시 ADR 작성
- `.env`, keystore, provisioning profile, API key 커밋 금지
- 실제 인증 정보를 코드나 문서에 삽입 금지

### 2.2 디자인 시스템 문서 적용 규칙

- UI/UX 작업에 프로젝트 공통 브랜드, 색상, 타이포그래피, 레이아웃 원칙 적용
- 플랫폼별 디자인 문서가 있으면 단위, 컴포넌트 크기, 플랫폼 제약은 해당 문서 우선 적용

- Android·iOS 화면 코드에 색상·크기 값 직접 사용 금지, 기존 디자인 토큰 레이어 사용
- 디자인 토큰 변경은 별도 구현 작업으로 처리
- 문서 규칙 변경만으로 앱 코드·리소스 수정 금지

- 폰트 추가·교체 전 출처와 사용 권한 확인, 정책은 ADR로 확정
- Android 폰트는 `:feature:core:ui` typography 토큰으로 적용
- iOS 폰트는 SwiftUI typography wrapper로 적용
- 디컴파일 APK에서 추출했거나 출처·사용 권한이 불명확한 폰트 사용 금지

---

## 3. 프로젝트 모듈 구조

- AGP 9.x 기준 KMP shared 모듈과 Android 앱 진입점 모듈 분리 필수
- 코드 공유 최대화보다 **명확한 모듈 경계와 플랫폼 안정성** 우선
- `shared/commonMain`은 Android·iOS·Desktop의 채널·편성표·재생 주소 모델과 API 계약 공유, 구현은 각 플랫폼 계층에 배치
- 웹과 Worker는 공통 HTTPS API의 JSON 계약 사용. [라디오 서버 설계](docs/kmp_radio_server_architecture.md)
- 아래는 구현 목표 구조. Desktop Gradle 모듈 추가는 §14의 ADR 대상

```text
repository-root/
├── shared/                     ← KMP 계약 레이어
│   ├── src/commonMain/kotlin/
│   │   ├── model/              ← DTO, data class, sealed Error/Result
│   │   └── repository/         ← Repository interface
│   ├── src/commonTest/kotlin/
│   ├── src/androidMain/kotlin/
│   ├── src/iosMain/kotlin/
│   └── build.gradle.kts        ← org.jetbrains.kotlin.multiplatform + com.android.kotlin.multiplatform.library + SKIE
│
├── androidApp/                 ← Android 앱 진입점
│   ├── src/main/kotlin/        ← Application, MainActivity, navigation root
│   └── build.gradle.kts        ← com.android.application, minSdk 28
│
├── feature/                    ← Android 전용 feature Gradle 모듈 집합
│   ├── core/ui/
│   ├── main/
│   ├── playback/
│   ├── info/
│   └── settings/
│
├── iosApp/                     ← Xcode / SwiftUI 앱, iOS 15+
│   ├── Adapter/                ← shared import 허용 구역, KMP 타입 → Swift 매핑 필요 시 사용
│   ├── Repository/             ← Swift-native Repository protocol/implementation
│   ├── ViewModel/              ← ObservableObject ViewModel, KMP import 금지
│   ├── View/                   ← SwiftUI View, KMP import 금지
│   └── AppContainer.swift      ← Swift DI composition root, import shared 금지
│
├── desktopApp/                 ← Compose Multiplatform JVM 앱, OS별 재생 어댑터
├── web/                        ← TypeScript + Vite 웹 앱
├── worker/                     ← Cloudflare Workers API, Cron, KV
│
├── build.gradle.kts
├── settings.gradle.kts
└── AGENTS.md
```

### 3.1 `shared` 모듈

- KMP 계약 모듈
- `org.jetbrains.kotlin.multiplatform` 적용
- Android target에 `com.android.kotlin.multiplatform.library` 적용
- Desktop에서 `:shared`를 사용할 때 JVM target 구성
- `com.android.application` 적용 금지
- Android 앱 진입점, Activity, Application 클래스 배치 금지
- Repository 구현체 배치 금지
- HTTP, TCP 소켓, 미디어 플레이어, Wi-Fi, 백그라운드 생명주기 구현 금지

### 3.2 `androidApp` 모듈

- Android 앱 진입점 모듈
- `com.android.application` 적용
- `org.jetbrains.kotlin.multiplatform` 적용 금지
- `implementation(project(":shared"))`로 shared 모듈 의존
- Android navigation root, Application 클래스, MainActivity를 `androidApp`에 배치
- `defaultConfig.minSdk = 28`, `defaultConfig.targetSdk = 36`, `compileSdk = 37` 명시

### 3.3 `feature/*` 모듈

Android 전용 Gradle 라이브러리 모듈 집합

- 각 feature 모듈에 `com.android.library` 적용
- `org.jetbrains.kotlin.multiplatform` 적용 금지
- `implementation(project(":shared"))`로 shared 모듈 의존
- `minSdk`는 앱과 동일한 28
- ViewModel, Screen, feature 전용 Android DI binding은 해당 feature 모듈에 배치
- 화면은 Jetpack Compose + Material 3 Expressive, 테마는 `:feature:core:ui`에서 관리
- 재생 및 백그라운드 재생 제어는 `:feature:playback`에서 Media3 사용
- `BuildConfig`처럼 앱 모듈에서만 생성되는 값은 구현체와 DI 조립만 `androidApp` composition root에 허용, 계약은 feature에 배치
- `settings.gradle.kts`에 모든 feature 모듈 명시
- feature 모듈에서 iOS 코드 생성 금지

`settings.gradle.kts` 모듈 등록 예시

```kotlin
include(":shared")
include(":androidApp")
include(":feature:login")
include(":feature:home")
```

### 3.4 `iosApp`

- SwiftUI 앱 진입점, 방송 재생은 AVPlayer 사용
- `IPHONEOS_DEPLOYMENT_TARGET = 15.0` 명시
- SwiftUI View와 iOS ViewModel에서 KMP 타입 직접 import 금지
- `import shared`는 `iosApp/Adapter` 또는 명시적으로 허용된 mapping 파일에서만 허용
- `AppContainer.swift`에서 `import shared` 금지
- AppContainer는 DI composition root로서 Swift-native protocol 구현체 조립만 담당
- iOS ViewModel은 Swift-native Repository protocol에만 의존
- iOS 16+ 전용 SwiftUI modifier 또는 API는 가용성 분기와 iOS 15 fallback 없이 사용 금지
- iOS 17 Observation API 사용 금지

### 3.5 `desktopApp`

- Compose Multiplatform JVM 앱. Gradle 모듈 경로는 `:desktopApp`, `:shared`의 모델과 계약 사용
- 창·화면·API 클라이언트와 macOS·Windows·Linux별 재생 어댑터는 `desktopApp`에 배치

### 3.6 `web`

- TypeScript + Vite 웹 앱. React는 선택
- 채널 목록·편성표·재생 화면 구성, 같은 도메인의 `/api/v1/*` 사용
- Vite 정적 빌드 결과물을 Cloudflare Workers Static Assets의 `/`로 제공

### 3.7 `worker`

- Cloudflare Workers 무료 플랜의 TypeScript 백엔드. 웹 정적 파일과 같은 도메인에 배포
- `/api/v1/*`에서 채널 목록·편성표·재생 주소 제공
- Cron Trigger로 편성표 수집, KV로 편성표와 재사용 가능한 재생 주소 캐시
- 각 플랫폼 플레이어는 방송사 스트림에 직접 연결. 웹은 채널별 HTTPS 및 hls.js 사용 시 HLS 리소스의 CORS 지원 확인. [재생 구성](docs/kmp_radio_server_architecture.md#플랫폼별-재생)

---

## 4. KMP 경계 규칙

- `shared/commonMain`은 플랫폼 간 계약 계층
- 공유 범위를 DTO, Result, Error, interface와 순수 변환 로직으로 제한
- 구현 안정성이 필요한 네트워크, 미디어, 스토리지, 생명주기 코드는 각 플랫폼 계층에 배치

### 4.1 허용

`shared/commonMain`에서 아래 항목만 허용

- `interface`, `data class`, `sealed class`, `sealed interface`, `enum class`
- Error와 Result 계층
- Request와 Response DTO
- 부작용이 없는 순수 타입
- 플랫폼 API를 호출하지 않는 순수 mapper 또는 validator

### 4.2 금지

`shared/commonMain`에서 아래 항목 금지

- Repository, UseCase, ViewModel 구현체
- 네트워크, DB, 파일 시스템, Keychain, SharedPreferences 구현
- Android·iOS·Desktop 플랫폼 API 직접 참조
- DI 또는 UI 프레임워크 의존
- Logger 구현체
- public interface에 `Flow`, `StateFlow`, `SharedFlow` 노출

### 4.3 State/Event/Effect 정책

- UI State, Event, Effect는 기본적으로 Android와 iOS에서 각각 정의
- 양 플랫폼 타입의 이름, 필드명, 기본값, 의미 일치
- 공통 계약에 필요한 State, Event, Effect는 `shared/commonMain`에 배치 가능
- SwiftUI View와 iOS ViewModel에서 해당 KMP 타입 직접 노출 금지

### 4.4 `expect/actual` 정책

- `expect/actual`은 원칙적으로 금지
- 플랫폼 bridge가 불가피한 경우 ADR 승인 후 허용
- `expect/actual` 사용 시 Android·iOS actual과 양 플랫폼 테스트를 같은 PR에 포함. Desktop에도 적용되면 해당 actual과 테스트 추가
- 라이브러리나 빌드 도구가 생성한 코드는 예외 가능, 수동 작성 시 ADR 필수

---

## 5. Repository Interface 규칙

### 5.1 기본 원칙

- Repository interface는 `shared/commonMain/repository`에 배치
- Repository interface 추가·변경 시 Android 구현, iOS Swift protocol과 구현체, 양 플랫폼 테스트를 같은 PR에 포함
- 변경한 계약을 Desktop에서 사용하면 해당 구현과 테스트도 같은 PR에 포함
- KMP interface는 one-shot API 중심으로 설계
- `suspend fun`은 SKIE 적용 시에만 허용
- SKIE 미적용 시 `suspend fun` 추가 금지
- `Flow`, `StateFlow`, `SharedFlow` 반환 금지
- Kotlin `Result<T>` 직접 노출 금지
- 실패는 sealed Error 또는 `XxxResult` sealed class로 표현

### 5.2 KMP Repository 예시

```kotlin
interface LoginRepository {
    suspend fun login(request: LoginRequest): LoginResult
}

data class LoginRequest(
    val id: String,
    val password: String,
)

sealed class LoginResult {
    data class Success(val user: UserDto) : LoginResult()
    data class Failure(val error: LoginError) : LoginResult()
}

sealed class LoginError {
    data object InvalidCredential : LoginError()
    data object Network : LoginError()
    data class Unknown(val message: String?) : LoginError()
}
```

---

## 6. iOS Bridge 규칙: SKIE

§1에 고정한 SKIE 버전을 표준 iOS bridge로 사용

### 6.1 SKIE 적용 목적

SKIE 사용 목적을 아래 항목으로 제한

- `suspend fun`의 안정적인 Swift `async` 호출
- Swift에서 Kotlin `sealed class`와 `sealed interface`의 모든 경우 분기 지원
- SKIE Transparent Enums로 Kotlin `enum class`의 모든 경우를 Swift enum처럼 분기
- iOS bridge 코드 생성 방식 표준화, Agent의 임의 생성 금지

### 6.2 iOS 15 지원 시 SKIE 사용 규칙

- Swift concurrency와 SwiftUI `.task` 사용 가능
- `Task { await ... }`는 View의 `.onAppear` 또는 명시적 사용자 액션에서 사용
- ViewModel은 `@MainActor`로 고정
- SKIE가 생성한 Swift `async` API는 Repository implementation 또는 Adapter 경계에서만 사용
- SwiftUI View에서 KMP suspend 함수 직접 호출 금지

### 6.3 SKIE 사용 금지 범위

- `Flow`, `StateFlow`, `SharedFlow`의 AsyncSequence 변환 금지
- SKIE 적용을 Flow 공유 허가로 해석 금지
- SKIE default argument 생성 기능 사용 금지
- SKIE annotation으로 FlowInterop 개별 활성화 금지

### 6.4 SKIE 설정 예시

`shared/build.gradle.kts`에 아래 설정 명시

```kotlin
import co.touchlab.skie.configuration.DefaultArgumentInterop
import co.touchlab.skie.configuration.EnumInterop
import co.touchlab.skie.configuration.FlowInterop
import co.touchlab.skie.configuration.SealedInterop
import co.touchlab.skie.configuration.SuspendInterop

skie {
    features {
        coroutinesInterop.set(true)

        group {
            SuspendInterop.Enabled(true)
            SealedInterop.Enabled(true)
            EnumInterop.Enabled(true)

            FlowInterop.Enabled(false)
            DefaultArgumentInterop.Enabled(false)
        }
    }
}
```

### 6.5 전환 정책

- KMP-NativeCoroutines 전환은 ADR 승인 후에만 허용
- JetBrains Swift Export 전환은 ADR 승인 후에만 허용
- Swift Export가 `suspend`와 `sealed class`를 production 수준으로 공식 지원하면 SKIE 제거 검토 가능
- SKIE 제거·대체 시 iOS Adapter/Mapping 계층만 수정하도록 설계

---

## 7. iOS Repository / Adapter 규칙

### 7.1 기본 원칙

- iOS ViewModel에서 Kotlin Repository interface 직접 사용 금지
- iOS ViewModel은 Swift-native Repository protocol에만 의존
- iOS에서 Kotlin Repository interface 직접 구현 금지
- 일반 피처는 Swift Repository protocol과 Swift 구현체를 기본으로 사용
- iOS Repository 구현체는 URLSession, NWConnection, VLCKit, AVPlayer 등 iOS native API로 작성
- KMP 타입을 사용하는 파일만 `iosApp/Adapter` 또는 `iosApp/Mapping`에 배치
- ViewModel, View 등 Adapter 경계 밖에서 KMP 모듈 import 금지
- AppContainer에서 Swift-native Repository 구현체 조립

### 7.2 iOS 계층 구조

```text
shared/commonMain DTO/Error/Result/Repository interface
    ↓ 계약 기준
Android RepositoryImpl                  iOS Swift RepositoryProtocol
    ↓                                    ↓
Android ViewModel                       iOS Swift-native Repository implementation
                                         ↓ 순수 Swift 타입 반환
                                         iOS ViewModel (ObservableObject, KMP import 금지)
                                         ↓
                                         SwiftUI View (KMP import 금지)
```

### 7.3 Swift Repository Protocol 템플릿

```swift
protocol LoginRepositoryProtocol {
    func login(id: String, password: String) async throws -> LoginResultSwift
}

enum LoginResultSwift: Equatable {
    case success(UserSwift)
    case failure(LoginErrorSwift)
}

enum LoginErrorSwift: Equatable {
    case invalidCredential
    case network
    case unknown(String?)
}
```

### 7.4 Swift Repository 구현 템플릿

```swift
final class DefaultLoginRepository: LoginRepositoryProtocol {
    func login(id: String, password: String) async throws -> LoginResultSwift {
        // iOS native implementation
        // URLSession, Keychain, OSLog 등 iOS 네이티브 API 사용 가능
        fatalError("Implement platform-specific logic")
    }
}
```

### 7.5 KMP 타입 매핑 템플릿

KMP 타입을 실제로 사용하는 경우에만 `iosApp/Adapter` 또는 `iosApp/Mapping` 파일에서 `import shared` 허용

```swift
import shared

extension LoginResult {
    func toSwift() -> LoginResultSwift {
        switch onEnum(of: self) {
        case .success(let value):
            return .success(UserSwift(from: value.user))
        case .failure(let value):
            return .failure(value.error.toSwift())
        }
    }
}

extension LoginError {
    func toSwift() -> LoginErrorSwift {
        switch onEnum(of: self) {
        case .invalidCredential:
            return .invalidCredential
        case .network:
            return .network
        case .unknown(let value):
            return .unknown(value.message)
        }
    }
}
```

### 7.6 금지 예시

```swift
// 금지: ViewModel에서 KMP 직접 import
import shared

final class LoginViewModel: ObservableObject { ... }

// 금지: SwiftUI View에서 KMP 타입 직접 사용
struct LoginView: View {
    let result: LoginResult
}

// 금지: Swift에서 Kotlin Repository interface 직접 구현
final class IosLoginRepository: LoginRepository { ... }
```

---

## 8. Android 아키텍처 규칙

### 8.1 Android 버전 호환성 규칙

- Android 9.0+ 지원을 위해 `minSdk = 28` 유지
- API 29+ 기능은 `Build.VERSION.SDK_INT` 분기 또는 AndroidX 호환 API 사용
- Android 9 기기 또는 API 28 emulator에서 smoke test 수행
- `targetSdk`는 Google Play 제출 요건, `compileSdk`는 AGP와 의존성 지원 범위에 맞춰 관리
- Android 9 지원을 이유로 최신 AndroidX·Compose·Material 의존성 임의 하향 금지

### 8.2 Android ViewModel 템플릿

```kotlin
@HiltViewModel
class XxxViewModel @Inject constructor(
    private val repo: XxxRepository,   // KMP interface
) : ViewModel() {

    private val _state = MutableStateFlow(XxxState())
    val state = _state.asStateFlow()

    private val _effect = Channel<XxxEffect>()
    val effect = _effect.receiveAsFlow()

    fun onEvent(event: XxxEvent) = viewModelScope.launch {
        // state update + repository call + effect
    }
}
```

### 8.3 Android ViewModel 규칙

- Android DI 표준은 Hilt
- ViewModel은 Repository interface에만 의존
- ViewModel에서 Repository 구현체, Retrofit, Room, DataStore 직접 참조 금지
- State 변경 시 `_state.update { ... }` 사용 우선
- Effect는 navigation, toast, dialog 등 one-shot 이벤트에만 사용
- Android toast와 snackbar는 `AndroidNavigationRoot`에서 표시
- Feature screen과 ViewModel의 표시 요청은 `ShowToast` effect 또는 route callback 사용
- 사용자 결정이 필요한 dialog와 bottom sheet의 UI 상태는 각 screen에서 관리
- 필드별 입력 검증 메시지는 해당 필드 근처에 표시
- KMP interface에 Flow 노출 금지
- Flow는 Android presentation/data 계층 내부에서만 사용 가능

### 8.4 Android Repository 구현 규칙

- Android Repository 구현체는 Android 전용 모듈에 배치
- KMP Repository interface 구현
- Retrofit, Room, DataStore, Firebase 등 Android/JVM 의존성 사용 가능
- Hilt binding module은 같은 feature 또는 data 모듈에 배치

Android Repository 구현 예시

```kotlin
class LoginRepositoryImpl @Inject constructor(
    private val api: LoginApi,
) : LoginRepository {
    override suspend fun login(request: LoginRequest): LoginResult {
        return try {
            val response = api.login(request)
            LoginResult.Success(response.user)
        } catch (e: IOException) {
            LoginResult.Failure(LoginError.Network)
        } catch (e: Throwable) {
            LoginResult.Failure(LoginError.Unknown(e.message))
        }
    }
}
```

---

## 9. iOS 아키텍처 규칙

### 9.1 iOS 15 상태관리 결정

- iOS 15 지원을 위해 SwiftUI Observation(`@Observable`, `@Bindable`) 사용 금지
- iOS ViewModel 표준은 `ObservableObject`
- ViewModel 상태는 `@Published`로 노출
- View가 ViewModel을 소유하면 `@StateObject` 사용
- Child View가 ViewModel을 참조하면 `@ObservedObject` 사용
- Child View에서 값 binding이 필요하면 `@Binding` 사용
- `@EnvironmentObject`를 통한 ViewModel 전역 공유 금지

### 9.2 iOS ViewModel 템플릿

```swift
import Combine

@MainActor
final class XxxViewModel: ObservableObject {
    @Published private(set) var state = XxxState()
    @Published private(set) var effect: XxxEffectEnvelope? = nil

    private let repo: any XxxRepositoryProtocol

    init(repo: any XxxRepositoryProtocol) {
        self.repo = repo
    }

    func onEvent(_ event: XxxEvent) async {
        // state update + repository call + effect
    }

    func consumeEffect() {
        effect = nil
    }
}

struct XxxEffectEnvelope: Identifiable, Equatable {
    let id = UUID()
    let value: XxxEffect
}
```

### 9.3 iOS View 템플릿

View가 ViewModel을 소유할 때 `@StateObject` 사용

```swift
struct XxxView: View {
    @StateObject private var viewModel: XxxViewModel

    init(viewModel: XxxViewModel) {
        _viewModel = StateObject(wrappedValue: viewModel)
    }

    var body: some View {
        content
            .onAppear {
                Task {
                    await viewModel.onEvent(.onAppear)
                }
            }
    }

    private var content: some View {
        Text("TODO")
    }
}
```

Child View가 ViewModel을 참조만 할 때 `@ObservedObject` 사용

```swift
struct XxxChildView: View {
    @ObservedObject var viewModel: XxxViewModel

    var body: some View {
        Text("TODO")
    }
}
```

값 binding이 필요할 때 `@Binding` 사용

```swift
struct XxxToggleView: View {
    @Binding var isOn: Bool

    var body: some View {
        Toggle("Enabled", isOn: $isOn)
    }
}
```

### 9.4 iOS 금지 규칙

- `@Observable`, `@Bindable` 사용 금지
- iOS 17 Observation 프레임워크 의존 금지
- iOS 16+ 전용 SwiftUI API는 가용성 분기와 iOS 15 fallback 없이 사용 금지
- `AppContainer.swift`, Repository 구현체, ViewModel, SwiftUI View에서 `import shared` 금지
- ViewModel에서 KMP DTO, Error, Result 타입 직접 노출 금지

### 9.5 iOS DI 규칙

- iOS DI 기본은 생성자 주입
- ViewModel 생성자 매개변수는 Swift protocol 타입 사용
- Swinject, Resolver 등 DI 컨테이너 프레임워크 사용 금지
- SwiftUI App 진입점에서 실제 구현체 생성 및 전달
- `@Environment`로 ViewModel 공유 금지
- `@EnvironmentObject`로 ViewModel 공유 금지
- `@Environment`는 필요할 때 AppContainer 전달에만 사용
- Preview와 Test에서 생성자로 Mock Repository 주입

### 9.6 AppContainer 예시

```swift
@MainActor
final class AppContainer {
    let loginRepository: any LoginRepositoryProtocol

    init() {
        self.loginRepository = DefaultLoginRepository()
    }

    func makeLoginViewModel() -> LoginViewModel {
        LoginViewModel(repo: loginRepository)
    }
}
```

### 9.7 iOS 17+ 전환 후보

iOS 최소 지원 버전이 17.0 이상으로 올라가면 ADR 승인 후 아래 전환 검토 가능

- `ObservableObject` → `@Observable`
- `@Published` → Observation 자동 추적
- `@StateObject`와 `@ObservedObject` → `@State`와 `@Bindable`

자동 전환 금지, ADR과 마이그레이션 PR 필수

---

## 10. 양 플랫폼 State 동기화

### 10.1 기본 원칙

- State, Event, Effect 이름은 Android와 iOS에서 동일하게 유지
- State 필드명 일치
- 기본값 일치
- null 허용 여부의 의미 일치
- 같은 Event 입력에 같은 State 전이
- State 필드 추가·삭제·이름 변경 시 양 플랫폼을 같은 PR에서 수정

### 10.2 공통 필드명

아래 필드명 우선 사용

```text
isLoading
isRefreshing
isEmpty
error
errorMessage
items
selectedItem
```

### 10.3 Error 표현

- `error`는 도메인 에러 타입
- `errorMessage`는 사용자에게 표시할 문자열

- `errorMessage`만 사용 가능
- 재시도 판단이나 로깅이 필요한 피처에서는 `error`와 `errorMessage` 분리

---

## 11. 로깅

KMP 공통 로거 사용 금지, 플랫폼별 네이티브 로거 사용

- Android는 Timber 사용
- iOS는 OSLog 사용

### 11.1 규칙

- `shared/commonMain`에 logger interface 또는 구현체 배치 금지
- Android Repository/ViewModel은 Android 로깅 정책 준수
- iOS Repository/ViewModel은 iOS 로깅 정책 준수

---

## 12. 피처 추가 체크리스트

새 피처 생성 또는 Repository interface 추가 시 아래 순서 준수

### 12.1 shared/commonMain 계약 생성

- `XxxRepository` interface 정의
- `XxxRequest` 정의
- `XxxResponse` 또는 DTO 정의
- `XxxResult` 정의
- `XxxError` 정의
- 계약에 필요한 모델 타입 정의

### 12.2 Android 구현 생성

- `XxxRepositoryImpl` 구현
- Hilt binding module 작성
- `XxxViewModel` 구현
- `XxxState` 정의
- `XxxEvent` 정의
- `XxxEffect` 정의
- `XxxScreen` 구현
- ViewModel 단위 테스트 작성
- Repository 단위 테스트 또는 fake·mock 테스트 작성
- API 28 호환성 확인

### 12.3 iOS 구현 생성

- Swift `XxxRepositoryProtocol` 정의
- Swift `DefaultXxxRepository` 구현
- 필요 시 KMP 타입을 Swift 타입으로 변환하는 mapper 작성
- Swift `XxxState` 정의
- Swift `XxxEvent` 정의
- Swift `XxxEffect` 정의
- `@MainActor final class XxxViewModel: ObservableObject` 구현
- state와 effect를 `@Published`로 노출
- `XxxView`에서 `@StateObject` 사용
- Child View가 있으면 `@ObservedObject` 또는 `@Binding` 사용
- Mock Repository 작성
- ViewModel 단위 테스트 작성
- iOS 15 호환성 확인

### 12.4 State 동기화 확인

- Android와 iOS의 State 필드명 일치 확인
- 기본값 일치 확인
- null 허용 여부의 의미 일치 확인
- `error`와 `errorMessage`의 의미 일치 확인

### 12.5 빌드 검증

- `./gradlew :shared:build`
- `./gradlew :androidApp:assembleDebug`
- 변경한 feature 모듈 테스트 실행
- `xcodebuild test -scheme iosApp`
- Desktop·웹·Worker 변경 시 해당 빌드·테스트와 영향받는 API 계약 검증

### 12.6 완료 금지 조건

완료 전 아래 조건 모두 충족 필수

- Android와 iOS 모두 구현
- Repository interface 변경 시 양 플랫폼 구현과 테스트 포함
- 양 플랫폼의 State, Event, Effect 모두 포함
- `suspend fun` 추가 전 SKIE 설정 확인
- iOS AppContainer, Repository, ViewModel, View에서 `import shared` 금지
- Swift에서 Kotlin Repository 생성·호출·구현 금지
- KMP public interface에 Flow 계열 타입 노출 금지
- iOS ViewModel에서 `@Observable` 사용 금지
- iOS View에서 `@Bindable` 사용 금지
- iOS 16+ 전용 API는 가용성 분기와 iOS 15 fallback 없이 사용 금지
- Android API 29+ 기능은 guard 없이 사용 금지

---

## 13. PR 리뷰 기준

### 13.1 Architecture

- `commonMain`에 구현 코드가 없는지 확인
- KMP public interface에 `Flow`, `StateFlow`, `SharedFlow`가 노출되지 않았는지 확인
- `expect/actual` 추가 시 ADR 확인
- Repository interface의 Android·iOS 반영 여부 확인

### 13.2 Android

- `minSdk = 28` 유지 확인
- `targetSdk = 36` 이상 및 `compileSdk = 37` 설정 확인
- Android API 29+ 기능 직접 호출 시 guard 확인
- ViewModel의 Hilt 주입 확인
- ViewModel이 Repository interface에만 의존하는지 확인
- StateFlow/Channel 사용이 템플릿과 일치하는지 확인
- ViewModel에 Repository 구현체나 플랫폼 API 직접 참조가 없는지 확인
- feature 모듈에 KMP plugin 미적용 확인

### 13.3 iOS

- `IPHONEOS_DEPLOYMENT_TARGET = 15.0` 확인
- ViewModel의 `@MainActor final class XxxViewModel: ObservableObject` 선언 확인
- ViewModel state/effect의 `@Published` 노출 확인
- View가 ViewModel을 소유할 때 `@StateObject` 사용 확인
- Child View가 ViewModel을 참조할 때 `@ObservedObject` 사용 확인
- `@Observable`, `@Bindable` 미사용 확인
- SwiftUI View와 ViewModel에서 KMP 타입을 직접 import하지 않는지 확인
- ViewModel의 Swift protocol 의존 확인
- iOS 16+ 전용 API 사용 시 가용성 분기와 iOS 15 fallback 확인

### 13.4 Build/Test

- shared build/test 통과 확인
- Android build/test 통과 확인
- iOS build/test 통과 확인
- 변경된 Desktop·웹·Worker 빌드와 공통 API 계약 검증 확인
- Android API 28 smoke test 수행 여부 확인
- iOS 15 smoke test 수행 여부 확인
- 명령 실패 시 PR 설명에 실패 사유와 미해결 항목 명시

---

## 14. ADR 필요 조건

아래 변경은 ADR 필수

- iOS 또는 Android 최소 지원 버전 변경
- `ObservableObject`에서 `@Observable`로 전환
- SKIE 제거 또는 KMP-NativeCoroutines로 전환
- iOS bridge를 Swift Export로 전환
- `suspend fun` 금지·허용 정책 변경
- `expect/actual` 허용 범위 확대
- KMP `commonMain`에 구현 계층 추가
- iOS DI 프레임워크 도입 또는 Android DI 프레임워크 변경
- Gradle 모듈 구조 변경
- `shared` 모듈에 Android 앱 진입점 추가
- SwiftUI View 또는 iOS ViewModel의 KMP 타입 직접 사용을 허용하는 정책 변경

ADR 필수 항목은 배경, 결정 내용, 대안, 영향 범위, 마이그레이션 계획, 롤백 계획, Android 영향, iOS 영향

---

## 15. 의사결정 이력

| 결정 | 선택 | 제거된 대안 | 사유 |
|------|------|-------------|------|
| 지원 OS | iOS 15+ / Android 9+ | iOS 14 최소 지원 | Xcode·Kotlin/Native 지원 범위와 일치 |
| KMP 전략 | 계약 계층만 공유 | Full KMP 로직 공유 | 모듈 경계 문제 최소화, Agent 동작 예측성 |
| KMP 로거 | 공통 로거 제거, 플랫폼별 독립 운영 | Kermit commonMain | `commonMain` 구현 코드 최소화 |
| Android 아키텍처 | ViewModel + Flow UDF | Orbit MVI | Agent 훈련 데이터와 Android 표준 관행 |
| iOS 아키텍처 | MVVM + `ObservableObject` / `@Published` | @Observable / TCA | iOS 15 호환성, Agent 동작 예측성 |
| iOS View 보유 방식 | `@StateObject` / `@ObservedObject` / `@Binding` | @State / @Bindable | iOS 15 호환성 |
| 라우팅 | 플랫폼 네이티브 | Uber RIBs | 1인 개발 오버헤드 감소 |
| iOS Bridge | SKIE 제한 사용 | KMP-NativeCoroutines | suspend, sealed, enum interop 표준화 |
| iOS KMP 소비 | Swift protocol 사용, KMP 타입은 Adapter/Mapping에 격리 | KMP 타입 직접 소비 | SKIE 교체 시 영향 범위 최소화 |
| Feature 구조 | Android 전용 `feature/*` Gradle 모듈 | shared feature KMP 모듈 | Android UI 구현과 KMP 계약 분리 |

---

## 16. Agent 최종 지시문

이 저장소에서 Agent는 아래 규칙 준수 필수

### 16.0 코드 작성 전 문서 확인

코드 작성 전 이 파일과 작업 관련 프로젝트 문서 확인

### 16.1 아키텍처 규칙

1. `commonMain`은 계약 계층으로만 사용, 구현 계층 금지
2. Repository interface 추가·변경 시 Android 구현, iOS 구현, 양 플랫폼 테스트를 같은 작업에 포함
3. KMP public interface에 `Flow`, `StateFlow`, `SharedFlow` 노출 금지
4. `suspend fun`은 SKIE 설정을 유지하는 경우에만 허용
5. SKIE Flow interop과 default argument interop 사용 금지
6. iOS에서 `import shared`는 Adapter/Mapping에만 허용, AppContainer, Repository, ViewModel, View에서는 금지
7. iOS ViewModel은 `@MainActor final class XxxViewModel: ObservableObject`로 작성
8. iOS ViewModel state/effect는 `@Published`로 노출
9. iOS View가 ViewModel을 소유하면 `@StateObject` 사용
10. iOS Child View가 ViewModel을 참조하면 `@ObservedObject` 사용
11. iOS에서 `@Observable`, `@Bindable` 사용 금지
12. iOS 16+ 전용 API는 가용성 분기와 iOS 15 fallback 없이 사용 금지
13. Android `minSdk = 28` 유지
14. Android API 29+ 기능은 guard 없이 사용 금지
15. iOS Repository는 Swift-native protocol과 구현체를 기본으로 사용, Kotlin Repository 호출 금지
16. iOS DI 기본은 생성자 주입과 AppContainer
17. Android DI 기본은 Hilt
18. `shared`, `androidApp`, `feature/*`, `iosApp`, `desktopApp`, `web`, `worker` 역할 구분
19. 완료 전 shared, Android, iOS와 변경된 Desktop·웹·Worker 검증 실행, 미실행 시 사유 명시
20. 문서 파일·폴더 이름은 ASCII `snake_case` 사용

---

## 17. 코드 가독성 가이드라인

> Boswell과 Foucher의 원칙을 바탕으로 작성 — 읽기 쉬운 코드가 좋은 코드
> **다른 사람이 코드를 이해하는 데 걸리는 시간 최소화**

- Kotlin(`shared`, `androidApp`, `feature/*`)과 Swift(`iosApp`) 코드 작성·수정·리뷰에 적용
- 예시는 Kotlin, 원칙은 언어와 관계없이 적용
- §3~§16의 아키텍처 규칙을 준수하면서 가독성 개선

### 17.1 표면적 수준의 개선

#### 이름 짓기

- 구체적이고 명확한 단어 사용, 모호한 단어 금지
- 나쁜 예 — `get`, `process`, `handle`, `data`, `result`, `temp`, `flag`
- 좋은 예 — `fetchUserProfile`, `parseInvoiceLines`, `isPaymentOverdue`
- 변수에 담긴 내용이 드러나는 이름 사용
- 참·거짓으로 답할 수 있는 문장처럼 읽히는 불리언 이름
- 나쁜 예 — `checked`, `done`, `status`
- 좋은 예 — `isLoading`, `hasPermission`, `wasEmailSent`
- 스코프가 넓을수록 길고 구체적인 이름 사용
- 오해를 부르는 이름 금지
  - 나쁜 예 — `Map`에 `userList` 사용

#### 미학적 코드

- 관련 로직은 함께 묶고 논리적 단락은 빈 줄로 구분
- 유사한 블록은 쉽게 비교할 수 있도록 정렬
- 중요하거나 추상적인 코드는 위에, 세부 구현은 아래에 배치
- 한 줄은 최대 100자, 논리 흐름에 맞춰 줄바꿈

#### 주석

- 동작은 코드로 표현하고 구현 이유는 주석으로 설명
- 나쁜 예 — `// i를 증가시킨다` (동작 반복)
- 좋은 예 — `// 첫 번째 바이트는 더 이상 사용하지 않는 레거시 체크섬이므로 건너뜀` (이유 설명)
- 예상하기 어려운 결정, 직관적이지 않은 로직, 트레이드오프에 주석 작성
- 코드 동작을 반복하는 주석 삭제
- `TODO`, `FIXME`에 이유와 맥락 필수

### 17.2 루프와 논리 단순화

#### 조건문과 루프

- 가능하면 긍정 조건 우선 (`if (!isInvalid)`보다 `if (isValid)`)
- 가드 절로 오류·예외를 먼저 처리한 뒤 정상 흐름 작성
- 한 줄로 줄이면 의미가 불분명해지는 코드 지양

#### 중첩 줄이기 — 항상

- early return 또는 가드 절로 중첩 축소

```kotlin
// 나쁜 예
if (user != null) {
  if (user.isActive) {
    if (user.hasPermission) { ... }
  }
}

// 좋은 예
val user = currentUser ?: return
if (!user.isActive) return
if (!user.hasPermission) return
// 핵심 로직
```

- **중첩은 최대 2단계**, 초과 시 함수 분리

#### 변수

- 한 번만 쓰이고 명확성을 더하지 않는 변수 제거
- 의미가 명백한 중간 결과는 별도 변수 없이 사용
- 변수 스코프는 최대한 좁게 유지, 처음 사용하는 위치 근처에서 선언
- Kotlin은 `var`보다 `val`, Swift는 `var`보다 `let` 우선
- 하나의 변수를 다른 목적으로 재사용 금지

### 17.3 코드 재구성

#### 관계없는 하위 문제 추출

- 함수 이름이 나타내는 역할과 다른 로직은 별도 함수로 추출
- 외부 맥락 없이도 이해할 수 있도록 함수 추출
- 유틸리티 모듈에 둘 수 있는 함수는 적절한 추출의 예

#### 한 함수, 한 가지 일

- 함수 설명에 ‘그리고(and)’가 필요하면 분리
- 나쁜 예 — `validateAndSaveUser()`에 두 역할 혼합
- 좋은 예 — `validateUser()`와 `saveUser()`를 분리해 순서대로 호출
- 스크롤 없이 읽을 수 있는 길이로 함수 작성
- 함수 이름에 드러나지 않는 부작용 금지

#### 코드를 글처럼 쓰기

- 함수를 훑을 때 자연스러운 문장으로 읽히는 흐름
- 고수준 단계 먼저 배치, 구현 세부 사항은 하위 함수로 분리
- 호출부가 문장처럼 읽히는 이름 사용

  ```kotlin
  if (user.hasExpiredSubscription()) notifyUser(user, reason = SubscriptionExpired)
  ```

#### Compose / SwiftUI 가독성

- `@Composable`과 SwiftUI `View`도 한 가지 역할만 담당, 화면이 길면 섹션별로 분리
- UI(Composable, View)와 상태·로직(ViewModel, Repository)을 한 함수에 혼합 금지
- Compose 매개변수 순서 — 데이터 → 이벤트 콜백(`onXxx`) → `Modifier`

#### 테스트 코드 가독성

- 테스트 이름에 상황과 기대 결과 명시
- 나쁜 예 — `test_login()` (상황과 기대 결과 불명확)
- 좋은 예 — `비밀번호가_비어있으면_로그인에_실패한다()`
- 가능하면 테스트 하나에 단언(assertion) 하나
- 테스트 본문만으로 전체 시나리오를 파악할 수 있도록 작성
- 매직 넘버는 반드시 이름 있는 상수나 인라인 주석으로 설명

### 17.4 커밋 전 가독성 체크리스트

- [ ] 구현을 읽지 않아도 이름의 의미가 명확한지 확인
- [ ] 중첩이 2단계 이내인지 확인
- [ ] 모든 주석이 구현 이유를 설명하는지 확인, 동작을 반복하는 주석 삭제
- [ ] 함수마다 한 가지 역할만 맡는지 확인
- [ ] 변수를 다른 목적으로 재사용하지 않는지 확인
- [ ] 테스트가 동작을 쉬운 말로 설명하는지 확인

### 17.5 절대 하지 말아야 할 패턴

로직이 맞더라도 아래 패턴은 수정

| 안티패턴 | 이유 |
|---|---|
| `data`, `result`, `temp`, `flag` 같은 모호한 로컬 변수명 | 의미가 넓어 변수 용도 추적이 어려움 |
| 가드 절 없이 3단계 이상 중첩 | 실행 흐름 파악이 어려움 |
| 코드를 그대로 반복하는 주석 | 읽을 분량 증가 |
| 이름에 ‘And’가 들어간 함수 | 두 가지 역할 혼합 |
| 루프 인덱스 외 한 글자 변수 | 변수 용도 추적 불가 |
| 이름 없는 매직 넘버 | 값의 의미 불명 |

---

## 18. 배포와 운영

### 18.1 플랫폼별 배포

| 플랫폼 | 배포 산출물과 경로 |
|---|---|
| Android | 서명한 `.aab` → Play Console 내부 테스트 → Google Play |
| iOS | Xcode Archive → App Store Connect → TestFlight → App Store |
| Desktop | JVM과 네이티브 런처 포함 설치 파일. macOS `.dmg`·`.pkg`, Windows `.msi`·`.exe`, Linux `.deb`·`.rpm` |
| 웹·백엔드 | Vite 정적 빌드와 TypeScript Worker를 `wrangler deploy`로 같은 도메인에 배포. 웹은 `/`, API는 `/api/v1/*` |

- Desktop 설치 파일은 대상 OS에서 빌드. macOS Apple Silicon용은 Mac Mini M1, Windows·Linux용은 해당 OS 머신이나 CI 사용. macOS 직접 공개 배포 시 Developer ID 서명과 공증 적용. [Compose Desktop 패키징](https://kotlinlang.org/docs/multiplatform/compose-native-distribution.html) · [Apple 공증](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)
- Desktop 재생에 libVLC 등 외부 엔진을 사용하면 OS·CPU 아키텍처에 맞는 라이브러리를 함께 패키징

### 18.2 초기 운영 기준

- Cloudflare 정적 파일 직접 제공 요청은 무료. Worker 요청 하루 10만 건, KV 쓰기 하루 1,000건, Cron 실행당 CPU 10ms 기준으로 운영. [Static Assets 요금](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Workers 한도](https://developers.cloudflare.com/workers/platform/limits/) · [KV 한도](https://developers.cloudflare.com/kv/platform/limits/)
- 스토어 개발자 계정 비용은 Google Play 미화 25달러 1회, Apple Developer Program 미화 99달러 연간. [Google Play 등록](https://support.google.com/googleplay/android-developer/answer/6112435) · [Apple 멤버십](https://developer.apple.com/programs/whats-included)

### 18.3 첫 배포 검증

- 웹과 공통 API를 먼저 배포하고 Android·iOS·Desktop·웹의 배포용 빌드에서 같은 채널로 목록 조회 → 재생 주소 조회 → 방송사 스트림 직접 청취 확인
- Android 9 실기기와 최신 Android 기기에서 화면 잠금 후 재생, 알림 재생 제어, 네트워크 전환 후 재연결 확인
- iOS 15에서 기본 SwiftUI 화면과 재생, iOS 26 이상에서 Liquid Glass 화면과 재생 확인
- Desktop은 Java를 별도 설치하지 않은 환경에서 설치 → 앱 실행 → 방송 청취 확인
- 웹은 채널별 HTTPS 스트림 재생 및 hls.js 사용 시 HLS 리소스 CORS 확인
