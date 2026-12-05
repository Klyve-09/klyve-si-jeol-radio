# 플랫폼 구현 예제

- [적용 범위와 검증 기준](../../AGENTS.md)
- 예제의 `RadioRepository`·`Xxx*`는 해당 피처의 타입·API로 교체
- 필드·오류 코드는 [공통 API 계약](../02_api/kmp_radio_server_architecture.md#공통-api) 기준

## KMP Repository

- `shared/commonMain`의 계약 모델·결과 타입·순수 mapper·핵심 도메인 전이 순수 Reducer
- 편성표 조회도 같은 형식으로 추가
- 채널 모델 이름은 코루틴 `Channel`과 겹치지 않게 `RadioChannel`
- `classifyApiError`와 `reducePlayback`은 부작용 없는 동기 순수 함수로 Android·iOS·Desktop 공통 사용

```kotlin
interface RadioRepository {
    suspend fun getChannels(): ChannelListResult
    suspend fun getStream(channelId: String): StreamResult
}

data class RadioChannel(
    val channelId: String,
    val name: String,
    val region: String,
    val supportsWebPlayback: Boolean,
    val supportsSchedule: Boolean,
)

enum class StreamFormat { HLS, MP3, AAC }

data class StreamSource(
    val url: String,
    val format: StreamFormat,
    val expiresAt: String?, // ISO 8601. 만료 시각을 모르면 null
)

sealed interface ChannelListResult {
    data class Success(val channels: List<RadioChannel>) : ChannelListResult
    data class Failure(val error: RadioError) : ChannelListResult
}

sealed interface StreamResult {
    data class Success(val source: StreamSource) : StreamResult
    data class Failure(val error: RadioError) : StreamResult
}

sealed interface RadioError {
    data object ChannelNotFound : RadioError
    data object StreamUnavailable : RadioError
    data object Network : RadioError
    data class Unknown(val httpStatus: Int?) : RadioError
}

fun classifyApiError(httpStatus: Int, code: String?): RadioError = when (code) {
    "CHANNEL_NOT_FOUND" -> RadioError.ChannelNotFound
    "STREAM_UNAVAILABLE" -> RadioError.StreamUnavailable
    else -> RadioError.Unknown(httpStatus) // 모르는 code는 HTTP 상태로 판단
}

enum class PlaybackPhase { IDLE, LOADING, PLAYING, ERROR }

sealed interface PlaybackAction {
    data object PlayRequested : PlaybackAction
    data object StreamReady : PlaybackAction
    data class Failed(val error: RadioError) : PlaybackAction
}

sealed interface PlaybackCommand {
    data object FetchStream : PlaybackCommand
    data object StartPlayer : PlaybackCommand
}

data class PlaybackTransition(
    val nextPhase: PlaybackPhase,
    val command: PlaybackCommand? = null,
)

fun reducePlayback(
    current: PlaybackPhase,
    action: PlaybackAction,
): PlaybackTransition = when (action) {
    PlaybackAction.PlayRequested ->
        PlaybackTransition(PlaybackPhase.LOADING, command = PlaybackCommand.FetchStream)
    PlaybackAction.StreamReady ->
        PlaybackTransition(PlaybackPhase.PLAYING, command = PlaybackCommand.StartPlayer)
    is PlaybackAction.Failed ->
        PlaybackTransition(PlaybackPhase.ERROR, command = null)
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
    private val repo: RadioRepository,   // KMP Repository 인터페이스
) : ViewModel() {

    private val _state = MutableStateFlow(XxxState())
    val state = _state.asStateFlow()

    private val _effect = Channel<XxxEffect>()
    val effect = _effect.receiveAsFlow()

    fun onIntent(intent: XxxIntent) = viewModelScope.launch {
        _state.update { it.copy(isLoading = true) }
        // Reducer 호출, Repository 호출, State 갱신, Effect 전송
    }
}
```

## Android Repository

- `:feature:core:data`에 구현과 Hilt 바인딩 배치. [Android 데이터 모듈 ADR](../01_adr/android_data_module_adr.md)
- `CancellationException` 재전파로 호출자 취소 유지
- HTTP 오류는 상태와 `error.code`로, 네트워크 I/O 오류는 `RadioError.Network`로 변환. [Kotlin 코루틴 취소](https://kotlinlang.org/docs/exception-handling.html#cancellation-and-exceptions)
- `parseErrorCode`는 공통 오류 JSON이 아니면 `null` 반환

```kotlin
import java.io.IOException
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import retrofit2.HttpException

class DefaultRadioRepository @Inject constructor(
    private val api: RadioApi, // Retrofit 인터페이스
) : RadioRepository {
    override suspend fun getStream(channelId: String): StreamResult {
        return try {
            StreamResult.Success(api.getStream(channelId).toModel())
        } catch (exception: CancellationException) {
            throw exception
        } catch (exception: HttpException) {
            val code = exception.response()?.errorBody()?.string()?.let(::parseErrorCode)
            StreamResult.Failure(classifyApiError(exception.code(), code))
        } catch (_: IOException) {
            StreamResult.Failure(RadioError.Network)
        }
    }

    // getChannels도 같은 형식
}
```

```kotlin
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent

@Module
@InstallIn(SingletonComponent::class)
abstract class RadioDataModule {
    @Binds
    abstract fun bindRadioRepository(impl: DefaultRadioRepository): RadioRepository
}
```

## iOS Repository와 Adapter

### Swift 모델과 Repository 프로토콜

- Swift 모델은 공통 API JSON을 Codable로 디코딩
- 도메인 실패는 결과 enum으로 반환. `throws`는 취소 전파에만 사용

```swift
protocol RadioRepositoryProtocol {
    func getStream(channelId: String) async throws -> StreamResultSwift
}

enum StreamResultSwift: Equatable {
    case success(StreamSourceSwift)
    case failure(RadioErrorSwift)
}

enum RadioErrorSwift: Equatable {
    case channelNotFound
    case streamUnavailable
    case network
    case unknown(httpStatus: Int?)
}

struct StreamSourceSwift: Decodable, Equatable {
    let url: URL
    let format: StreamFormatSwift
    let expiresAt: Date?
}

enum StreamFormatSwift: String, Decodable {
    case hls, mp3, aac
}

/// 공통 API 오류 본문 `{"error": {"code": ...}}`
struct ApiErrorBody: Decodable {
    struct Detail: Decodable {
        let code: String
    }

    let error: Detail
}
```

### Swift Repository 구현

- `Shared` import 없음. 오류 해석은 Adapter 호출

```swift
final class DefaultRadioRepository: RadioRepositoryProtocol {
    private let baseURL: URL
    private let session: URLSession
    private let decoder: JSONDecoder = {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601 // API 시각은 UTC 오프셋 포함
        return decoder
    }()

    init(baseURL: URL, session: URLSession = .shared) {
        self.baseURL = baseURL
        self.session = session
    }

    func getStream(channelId: String) async throws -> StreamResultSwift {
        let url = baseURL.appendingPathComponent("channels/\(channelId)/stream")
        guard let response = try await fetch(url) else { return .failure(.network) }
        guard response.status == 200 else {
            let code = try? decoder.decode(ApiErrorBody.self, from: response.data).error.code
            return .failure(RadioErrorAdapter.classify(httpStatus: response.status, code: code))
        }
        guard let source = try? decoder.decode(StreamSourceSwift.self, from: response.data) else {
            return .failure(.unknown(httpStatus: response.status))
        }
        return .success(source)
    }

    /// 전송 실패는 nil. 취소는 호출자에게 전파
    private func fetch(_ url: URL) async throws -> HTTPResult? {
        do {
            let (data, response) = try await session.data(from: url)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            return HTTPResult(data: data, status: status)
        } catch {
            if Task.isCancelled { throw CancellationError() }
            return nil
        }
    }
}

private struct HTTPResult {
    let data: Data
    let status: Int
}
```

### KMP 타입 매핑

- `Shared`는 `iosApp/Adapter`·`iosApp/Mapping` 파일에서만 import
- Adapter는 KMP 순수 함수를 호출하고 Swift 타입만 반환. Mapping은 KMP 타입을 Swift 타입으로 변환
- 아래 예시는 공유 타입이 Swift 모듈 최상위에 노출되고 Kotlin `Int`가 `Int32`로 생성된 경우. 실제 이름·시그니처는 생성된 `Shared`에서 확인. [KMP Repository 예제](#kmp-repository)

```swift
// iosApp/Adapter/RadioErrorAdapter.swift
import Shared

enum RadioErrorAdapter {
    static func classify(httpStatus: Int, code: String?) -> RadioErrorSwift {
        classifyApiError(httpStatus: Int32(httpStatus), code: code).toSwift()
    }
}
```

```swift
// iosApp/Mapping/RadioError+Swift.swift
import Shared

extension RadioError {
    func toSwift() -> RadioErrorSwift {
        switch self.sealedType() {
        case .channelNotFound:
            return .channelNotFound
        case .streamUnavailable:
            return .streamUnavailable
        case .network:
            return .network
        case .unknown(let value):
            return .unknown(httpStatus: value.httpStatus.map { Int($0) })
        }
    }
}
```

### 경계 위반 예시

```swift
// 금지: ViewModel에서 KMP 직접 import
import Shared

final class ChannelListViewModel: ObservableObject { ... }

// 금지: SwiftUI View에서 KMP 타입 직접 사용
struct ChannelRow: View {
    let channel: RadioChannel
}

// 금지: Swift에서 KMP Repository 인터페이스 직접 구현
final class IosRadioRepository: RadioRepository { ... }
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

    func onIntent(_ intent: XxxIntent) async {
        // Reducer 호출, Repository 호출, State 갱신, Effect 처리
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
            .task {
                await viewModel.onIntent(.onAppear)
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
    let radioRepository: any RadioRepositoryProtocol

    init(apiBaseURL: URL) {
        self.radioRepository = DefaultRadioRepository(baseURL: apiBaseURL)
    }

    func makeChannelListViewModel() -> ChannelListViewModel {
        ChannelListViewModel(repo: radioRepository)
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
                onIntent = { intent -> radioViewModel.onIntent(intent) },
            )
        }
    }
}
```

## 웹 스토어

- [웹·Worker 설치와 폴더 구조](web_worker_installation_guide.md)
- Vite 진입점에서 HTTP Repository를 스토어에 주입
- `getSnapshot()`은 상태 변경 전까지 동일한 읽기 전용 객체 반환
- `subscribe`·`getSnapshot`은 스토어 생성 시 한 번 만든 함수 사용. 렌더마다 새 함수를 넘기면 매번 재구독
- React 화면은 `useSyncExternalStore`로 구독. 화면 제거 시 구독 해제는 React가 처리. [React 스토어 구독](https://react.dev/reference/react/useSyncExternalStore)

```tsx
import { useSyncExternalStore } from "react"
import { createRoot } from "react-dom/client"

export function mountRadioApp(container: HTMLElement) {
  const repository = createHttpRadioRepository("/api/v1")
  const store = createRadioStore(repository)
  createRoot(container).render(<RadioApp store={store} />)
}

function RadioApp({ store }: { store: RadioStore }) {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return <RadioScreen state={state} onIntent={store.onIntent} />
}
```

## 코드 가독성

> Boswell·Foucher의 원칙 · 코드를 이해하는 시간 최소화

- Kotlin(`shared`·`androidApp`·`feature/*`·`desktopApp`)·Swift(`iosApp`)·TypeScript(`web`·`worker`) 작성·수정·리뷰에 적용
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
val user = currentUser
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
- Kotlin은 `var`보다 `val`, Swift는 `var`보다 `let`, TypeScript는 `let`보다 `const` 우선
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

#### Compose / SwiftUI / React 가독성

- `@Composable`·SwiftUI `View`·React 컴포넌트마다 역할 하나. 긴 화면은 섹션별로 분리
- 한 함수에서 UI와 상태·로직 처리 혼합 금지
- Compose 매개변수 순서 — 데이터 → 이벤트 콜백(`onXxx`) → `Modifier`

#### 테스트 코드 가독성

- 테스트 이름에 상황과 기대 결과 명시
- 나쁜 예 — `test_stream()` (상황과 기대 결과 불명확)
- 좋은 예 — `등록되지_않은_채널이면_ChannelNotFound를_반환한다()`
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
| 차량용 | 미지원 | Android Auto·Android Automotive OS·CarPlay | 지원 범위에서 제외 |
| KMP 전략 | 계약 계층과 핵심 도메인 전이 순수 Reducer만 공유 | Full KMP 로직·ViewModel 공유 | 모듈 경계 문제 최소화, Swift Export Alpha 격리, Agent 동작 예측성 |
| KMP 로거 | 공통 로거 제거, 플랫폼별 독립 운영 | Kermit commonMain | `commonMain` 구현 코드 최소화 |
| 상태 관리 | 전 플랫폼 DI + MVI 단방향(`State`·`Intent`·`Effect`·`Reducer`) | 플랫폼별 상이한 패턴 | 클라이언트 간 상태 전이·테스트 기준 통일 |
| Android 아키텍처 | Hilt(KSP) + MVI ViewModel(`StateFlow`·`Channel`) | kapt 기반 Hilt | AGP 9 내장 Kotlin 호환, Android 표준 관행 |
| Android 내비게이션 | Navigation Compose(type-safe 라우트) | Navigation 3 | 안정성·Hilt 연동 검증 |
| Android feature 간 재생 연결 | `AndroidNavigationRoot` Scaffold 미니 플레이어·콜백 조립 | 별도 재생 계약 모듈 추가 | feature 간 직접 의존 차단, 모듈 수 유지 |
| Android 데이터 계층 | `:feature:core:data` 모듈 | `androidApp`에 구현 | feature 간 Repository 공유. [Android 데이터 모듈 ADR](../01_adr/android_data_module_adr.md) |
| iOS 아키텍처 | MVI + `ObservableObject` / `@Published` | `@Observable` | iOS 15 호환성, Agent 동작 예측성 |
| iOS View 보유 방식 | `@StateObject` / `@ObservedObject` / `@Binding` | `@State` / `@Bindable` | iOS 15 호환성 |
| Rive UI 런타임 | Android·iOS 인터랙티브 컴포넌트 전용, 네이티브 UI 셸 유지 | 전체 화면 Rive 또는 Desktop·웹 확장 | Material 3 Expressive·Liquid Glass 유지, Desktop JNI·웹 WASM 부담 회피. [Rive UI 런타임 ADR](../01_adr/rive_ui_runtime_adr.md) |
| 진공관 오디오 DSP | `native/tube_dsp/` C++17 코어 + Android Media3 `BaseAudioProcessor` / iOS `AVAudioEngine`(2차, FFmpeg LGPL 또는 경량 HLS 파서 + `AudioToolbox`) | iOS `MTAudioProcessingTap` 또는 Android `AudioEffect` 단독 | HLS에서 `MTAudioProcessingTap` 미지원 회피, 양 플랫폼 동일 음색·락-프리 처리. [진공관 오디오 DSP ADR](../01_adr/tube_audio_dsp_adr.md) |
| 라우팅 | 플랫폼 네이티브 | — | 1인 개발 오버헤드 감소 |
| iOS 브리지 | JetBrains Swift Export | Objective-C export | Kotlin 내장 기능으로 공유 타입 연동. [Swift Export ADR](../01_adr/ios_swift_export_adr.md) |
| iOS KMP 소비 | Swift Repository 프로토콜 사용, KMP 타입은 Adapter/Mapping에 격리 | KMP 타입 직접 소비 | 생성된 Swift API 변경의 영향 범위 제한 |
| iOS JSON 디코딩 | Swift Repository의 Codable. KMP는 `enum`·`sealed`·순수 함수만 사용 | KMP JSON 디코더를 Adapter에서 호출 | Alpha 기능 의존 범위 축소, 롤백 시 Repository 변경 없음 |
| Feature 구조 | Android 전용 `feature/*` Gradle 모듈 | shared feature KMP 모듈 | Android UI 구현과 KMP 계약 분리 |
| Desktop | Compose Multiplatform JVM 앱 하나로 macOS·Windows·Linux | macOS는 iOS 앱 실행 또는 SwiftUI 타겟 | Desktop 코드 하나 유지. 재생 엔진은 개발 중 결정. [Desktop 앱 ADR](../01_adr/desktop_app_adr.md) |
| 서버 | Cloudflare Worker + Static Assets + Workers KV 무료 플랜 | — | 웹·API 같은 도메인, 운영 비용 최소 |
| 웹 | TypeScript + Vite + React | 프레임워크 없는 TypeScript | `useSyncExternalStore`로 공통 스토어 구독 |
| 제공 채널 | HTTPS 스트림으로 재생 가능한 채널만 | HTTP 허용·미디어 릴레이 | 지원 가능한 채널만 제공, 플랫폼 보안 기본값 유지 |
| 편성표 지원 표시 | 채널 목록의 `supportsSchedule` | 편성표 API 오류로만 구분 | 클라이언트의 불필요한 요청·재시도 방지 |
