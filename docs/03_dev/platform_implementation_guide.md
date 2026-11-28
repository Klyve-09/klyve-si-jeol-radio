# 플랫폼 구현 예제

- [적용 범위와 검증 기준](../../AGENTS.md)
- 예제의 `UserDto`·`UserSwift`·`LoginApi`·`Xxx*`는 해당 피처의 타입·API로 교체

## KMP Repository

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

## Swift Export 설정

`shared/build.gradle.kts`의 `kotlin` 블록에서 iOS 타겟과 Swift 모듈 이름 설정

```kotlin
kotlin {
    iosArm64()
    iosSimulatorArm64()

    swiftExport {
        moduleName = "Shared"
    }
}
```

- Xcode Run Script에서 저장소 루트로 이동한 뒤 `./gradlew :shared:embedSwiftExportForXcode` 실행
- Swift 패키지 이름은 생성된 API 기준. [Xcode 연동과 패키지 매핑](https://kotlinlang.org/docs/native-swift-export.html)

## Android ViewModel

```kotlin
@HiltViewModel
class XxxViewModel @Inject constructor(
    private val repo: XxxRepository,   // KMP Repository 인터페이스
) : ViewModel() {

    private val _state = MutableStateFlow(XxxState())
    val state = _state.asStateFlow()

    private val _effect = Channel<XxxEffect>()
    val effect = _effect.receiveAsFlow()

    fun onEvent(event: XxxEvent) = viewModelScope.launch {
        // State 갱신, Repository 호출, Effect 처리
    }
}
```

## Android Repository

- `CancellationException` 재전파로 호출자 취소 유지
- 복구 가능한 네트워크 I/O 오류를 도메인 결과로 변환. [Kotlin 코루틴 취소](https://kotlinlang.org/docs/exception-handling.html#cancellation-and-exceptions)

```kotlin
import java.io.IOException
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException

class LoginRepositoryImpl @Inject constructor(
    private val api: LoginApi,
) : LoginRepository {
    override suspend fun login(request: LoginRequest): LoginResult {
        return try {
            val response = api.login(request)
            LoginResult.Success(response.user)
        } catch (exception: CancellationException) {
            throw exception
        } catch (_: IOException) {
            LoginResult.Failure(LoginError.Network)
        }
    }
}
```

## iOS Repository와 Adapter

### Swift Repository 프로토콜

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

### Swift Repository 구현

```swift
final class DefaultLoginRepository: LoginRepositoryProtocol {
    func login(id: String, password: String) async throws -> LoginResultSwift {
        // iOS native implementation
        // URLSession, Keychain, OSLog 등 iOS 네이티브 API 사용 가능
        fatalError("Implement platform-specific logic")
    }
}
```

### KMP 타입 매핑

- KMP 타입을 쓰는 `iosApp/Adapter`·`iosApp/Mapping` 파일에서만 `import Shared`
- 아래 예시는 공유 타입이 Swift 모듈 최상위에 노출된 경우. Kotlin 패키지가 유지되면 생성된 패키지 경로 사용. [KMP Repository 예제](#kmp-repository)

```swift
import Shared

extension LoginResult {
    func toSwift() -> LoginResultSwift {
        switch self.sealedType() {
        case .success(let value):
            return .success(UserSwift(from: value.user))
        case .failure(let value):
            return .failure(value.error.toSwift())
        }
    }
}

extension LoginError {
    func toSwift() -> LoginErrorSwift {
        switch self.sealedType() {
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

### 경계 위반 예시

```swift
// 금지: ViewModel에서 KMP 직접 import
import Shared

final class LoginViewModel: ObservableObject { ... }

// 금지: SwiftUI View에서 KMP 타입 직접 사용
struct LoginView: View {
    let result: LoginResult
}

// Swift에서 KMP Repository 인터페이스 직접 구현 금지
final class IosLoginRepository: LoginRepository { ... }
```

## iOS ViewModel과 View

### ViewModel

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
        // State 갱신, Repository 호출, Effect 처리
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

### View

ViewModel을 소유하는 View는 `@StateObject`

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

ViewModel을 참조하는 자식 View는 `@ObservedObject`

```swift
struct XxxChildView: View {
    @ObservedObject var viewModel: XxxViewModel

    var body: some View {
        Text("TODO")
    }
}
```

값 바인딩은 `@Binding`

```swift
struct XxxToggleView: View {
    @Binding var isOn: Bool

    var body: some View {
        Toggle("Enabled", isOn: $isOn)
    }
}
```

### AppContainer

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

## Desktop ViewModel

- `main()`에서 Repository 생성 후 창에서 ViewModel에 주입
- `DesktopRadioRepository`는 `:shared`의 `RadioRepository` 구현
- `RadioViewModel`은 읽기 전용 `StateFlow` 노출. [Compose Desktop 창 관리](https://kotlinlang.org/docs/multiplatform/compose-desktop-top-level-windows-management.html) · [ViewModel 초기화](https://kotlinlang.org/docs/multiplatform/compose-viewmodel.html#using-viewmodel-in-common-code)

```kotlin
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.application
import androidx.lifecycle.viewmodel.compose.viewModel

fun main() {
    val repository: RadioRepository = DesktopRadioRepository()
    application {
        Window(onCloseRequest = ::exitApplication) {
            val radioViewModel = viewModel { RadioViewModel(repository) }
            val state by radioViewModel.state.collectAsState()

            RadioScreen(
                state = state,
                onEvent = { event -> radioViewModel.onEvent(event) },
            )
        }
    }
}
```

## 웹 스토어

- Vite 진입점에서 HTTP Repository를 스토어에 주입
- `getSnapshot()`은 상태 변경 전까지 동일한 읽기 전용 객체 반환
- 화면 제거 시 구독 해제 함수 호출
- React는 `subscribe`·`getSnapshot`을 `useSyncExternalStore`에 전달 가능. [React 스토어 구독](https://react.dev/reference/react/useSyncExternalStore)

```typescript
export function mountRadioApp() {
  const repository = createHttpRadioRepository("/api/v1")
  const store = createRadioStore(repository)

  const render = () => {
    renderRadioScreen(store.getSnapshot(), (event) => store.onEvent(event))
  }

  const unsubscribe = store.subscribe(render)
  render()
  return unsubscribe
}
```

## 코드 가독성

> Boswell·Foucher의 원칙 · 코드를 이해하는 시간 최소화

- Kotlin(`shared`·`androidApp`·`feature/*`)·Swift(`iosApp`) 작성·수정·리뷰에 적용
- 예제는 Kotlin, 원칙은 언어 공통
- [프로젝트 아키텍처 규칙](../../AGENTS.md) 준수

### 표면적 수준의 개선

#### 이름 짓기

- 역할과 값이 드러나는 이름 사용
- 나쁜 예 — `get`, `process`, `handle`, `data`, `result`, `temp`, `flag`
- 좋은 예 — `fetchUserProfile`, `parseInvoiceLines`, `isPaymentOverdue`
- 불리언 이름은 참·거짓 질문 형태
- 나쁜 예 — `checked`, `done`, `status`
- 좋은 예 — `isLoading`, `hasPermission`, `wasEmailSent`
- 범위가 넓을수록 구체적인 이름 사용
- 자료구조와 맞는 이름 사용
  - 나쁜 예 — `Map`에 `userList` 사용

#### 미학적 코드

- 관련 로직은 묶고 단락은 빈 줄로 구분
- 비교하기 쉽게 유사 블록 정렬
- 중요하거나 추상적인 코드를 먼저 배치
- 한 줄 최대 100자. 논리 단위로 줄바꿈

#### 주석

- 동작은 코드로, 구현 이유는 주석으로 표현
- 나쁜 예 — `// i를 증가시킨다` (동작 반복)
- 좋은 예 — `// 첫 번째 바이트는 더 이상 사용하지 않는 레거시 체크섬이므로 건너뜀` (이유 설명)
- 예상하기 어려운 결정·로직·트레이드오프에 주석 작성
- 코드 동작을 반복하는 주석 삭제
- `TODO`, `FIXME`에 이유와 맥락 필수

### 루프와 논리 단순화

#### 조건문과 루프

- 가능하면 긍정 조건 우선 (`if (!isInvalid)`보다 `if (isValid)`)
- 가드 절로 오류·예외 먼저 처리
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

- 한 번만 쓰이는 자명한 중간 변수 제거
- 변수 범위는 좁게, 선언은 첫 사용 위치 근처
- Kotlin은 `var`보다 `val`, Swift는 `var`보다 `let` 우선
- 변수를 다른 용도로 재사용 금지

### 코드 재구성

#### 관계없는 하위 문제 추출

- 함수 역할과 다른 로직은 별도 함수로 추출
- 추출한 함수는 단독으로 이해할 수 있게 작성
- 공통으로 쓰는 로직은 유틸리티 함수로 추출 가능

#### 한 함수, 한 가지 일

- 함수 설명에 ‘그리고(and)’가 필요하면 분리
- 나쁜 예 — `validateAndSaveUser()`에 두 역할 혼합
- 좋은 예 — `validateUser()`와 `saveUser()`를 분리해 순서대로 호출
- 스크롤 없이 읽을 길이로 작성
- 함수 이름에 드러나지 않는 부작용 금지

#### 코드를 글처럼 쓰기

- 함수를 훑을 때 자연스러운 문장으로 읽히는 흐름
- 고수준 단계 먼저 배치, 구현 세부 사항은 하위 함수로 분리
- 호출부만 읽어도 동작을 알 수 있는 이름 사용

  ```kotlin
  if (user.hasExpiredSubscription()) notifyUser(user, reason = SubscriptionExpired)
  ```

#### Compose / SwiftUI 가독성

- `@Composable`·SwiftUI `View`마다 역할 하나. 긴 화면은 섹션별로 분리
- 한 함수에서 UI와 상태·로직 처리 혼합 금지
- Compose 매개변수 순서 — 데이터 → 이벤트 콜백(`onXxx`) → `Modifier`

#### 테스트 코드 가독성

- 테스트 이름에 상황과 기대 결과 명시
- 나쁜 예 — `test_login()` (상황과 기대 결과 불명확)
- 좋은 예 — `비밀번호가_비어있으면_로그인에_실패한다()`
- 가능하면 테스트당 단언 하나
- 테스트 본문에 전체 시나리오 표현
- 매직 넘버는 이름 있는 상수나 인라인 주석으로 설명

### 커밋 전 가독성 체크리스트

- [ ] 구현을 읽기 전에 이름으로 역할 파악 가능
- [ ] 중첩 최대 2단계
- [ ] 주석은 구현 이유만 설명
- [ ] 함수마다 역할 하나
- [ ] 변수 용도 하나
- [ ] 테스트 동작을 쉬운 말로 설명

### 절대 하지 말아야 할 패턴

아래 패턴은 수정 필수

| 안티패턴 | 이유 |
|---|---|
| `data`·`result`·`temp`·`flag` 등 모호한 로컬 변수명 | 변수 용도 파악 어려움 |
| 가드 절 없이 3단계 이상 중첩 | 실행 흐름 파악 어려움 |
| 코드를 그대로 반복하는 주석 | 읽을 분량 증가 |
| 이름에 ‘And’가 들어간 함수 | 두 가지 역할 혼합 |
| 루프 인덱스 외 한 글자 변수 | 변수 용도 추적 불가 |
| 이름 없는 매직 넘버 | 값의 의미 불명 |

## 아키텍처 결정 이력

| 결정 | 선택 | 제거된 대안 | 사유 |
|------|------|-------------|------|
| 지원 OS | iOS 15+ / Android 9+ | iOS 14 최소 지원 | Xcode·Kotlin/Native 지원 범위와 일치 |
| KMP 전략 | 계약 계층만 공유 | Full KMP 로직 공유 | 모듈 경계 문제 최소화, Agent 동작 예측성 |
| KMP 로거 | 공통 로거 제거, 플랫폼별 독립 운영 | Kermit commonMain | `commonMain` 구현 코드 최소화 |
| Android 아키텍처 | ViewModel + Flow UDF | — | Agent 훈련 데이터와 Android 표준 관행 |
| iOS 아키텍처 | MVVM + `ObservableObject` / `@Published` | `@Observable` | iOS 15 호환성, Agent 동작 예측성 |
| iOS View 보유 방식 | `@StateObject` / `@ObservedObject` / `@Binding` | @State / @Bindable | iOS 15 호환성 |
| 라우팅 | 플랫폼 네이티브 | — | 1인 개발 오버헤드 감소 |
| iOS 브리지 | JetBrains Swift Export | Objective-C export | Kotlin 내장 기능으로 공유 타입 연동. [Swift Export ADR](../01_adr/ios_swift_export_adr.md) |
| iOS KMP 소비 | Swift Repository 프로토콜 사용, KMP 타입은 Adapter/Mapping에 격리 | KMP 타입 직접 소비 | 생성된 Swift API 변경의 영향 범위 제한 |
| Feature 구조 | Android 전용 `feature/*` Gradle 모듈 | shared feature KMP 모듈 | Android UI 구현과 KMP 계약 분리 |
