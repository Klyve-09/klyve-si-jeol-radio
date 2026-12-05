# 프로젝트 용어집

Android·iOS·Desktop·웹·공통 서버 용어. [모듈 경계와 버전 기준](../AGENTS.md)

## 아키텍처와 플랫폼

| 용어 | 뜻과 쓰임 |
|---|---|
| ADR | Architecture Decision Record. 결정·이유·대안·영향·적용·롤백 기록 |
| KMP | Kotlin Multiplatform. Android·Desktop에 채널·편성표·재생 주소 계약 모델·Repository 계약·순수 Reducer, iOS에 `enum`·`sealed`·순수 함수 공유 |
| `shared/commonMain` | KMP 공통 소스 세트. 계약 모델·Repository 계약·오류/결과 타입·순수 변환/검증·핵심 도메인 전이 순수 Reducer 배치 |
| JSON DTO | 플랫폼 데이터 계층의 JSON 직렬화·역직렬화 전용 타입. `:shared` 계약 모델과 분리 |
| Repository 인터페이스 | 데이터 조회·처리 계약. Android 구현체는 KMP 인터페이스 사용 |
| Swift Repository 프로토콜 | 공통 Repository 계약에 대응하는 Swift 선언. iOS 구현체와 ViewModel의 연결 계약 |
| 일회성 API | 호출당 결과 하나. 비동기는 Kotlin `suspend fun`·Swift `async` 사용 가능 |
| Swift Export | Kotlin 선언을 Swift로 내보내는 기능. 이 프로젝트의 생성 모듈은 `Shared` |
| Adapter/Mapping | 생성된 `Shared`의 `enum`·`sealed` 타입과 순수 함수를 Swift 타입으로 감싸는 경계 |
| Codable | Swift의 JSON 인코딩·디코딩 프로토콜. iOS Repository의 공통 API 응답 해석 |
| DI | Dependency Injection, 의존성 주입. Android는 Hilt(KSP), iOS는 `AppContainer`, Desktop·웹은 진입점에서 조립 후 생성자 주입 |
| Hilt | Android DI 라이브러리. AGP 9 내장 Kotlin에서 KSP 사용. Repository 바인딩은 `:feature:core:data` |
| KSP | Kotlin Symbol Processing. AGP 9 내장 Kotlin에서 Hilt·Room 코드 생성에 사용 |
| `AppContainer` | iOS SwiftUI 앱 진입점에서 Repository를 조립하고 ViewModel을 만드는 객체 |
| `AndroidNavigationRoot` | Android 화면 이동, 미니 플레이어 조립, 토스트·스낵바 표시를 담당하는 최상위 Composable |
| Compose Multiplatform | JetBrains의 Kotlin UI 프레임워크. `:desktopApp`의 macOS·Windows·Linux 화면 |
| Liquid Glass | iOS 26 이상의 시스템 디자인. iOS 15~25는 기본 SwiftUI |
| Rive | 상태 머신 기반 인터랙티브 벡터 그래픽 런타임. Android·iOS 인터랙티브 컴포넌트 전용 |
| UI | User Interface, 화면과 사용자 조작 요소 |
| MVI | Model–View–Intent. 전 플랫폼 공통 단방향 상태 관리 패턴(`State`·`Intent`·`Effect`·`Reducer`) |
| ViewModel | `Intent`를 처리하고 순수 `Reducer`·Repository로 `State`·`Effect`를 갱신하는 플랫폼별 MVI 컨테이너 |
| UDF | Unidirectional Data Flow, 단방향 데이터 흐름. 전 클라이언트 화면 → `Intent` → ViewModel/스토어 → `State` → 화면 |
| `State`·`Intent`·`Effect`·`Reducer` | `State`는 화면 상태, `Intent`는 사용자 입력, `Effect`는 이동·토스트 등 일회성 UI 동작, `Reducer`는 순수 상태 전이 함수 |
| DB | Database, 데이터베이스. 저장 구현은 플랫폼 계층 |
| C4 | Context·Containers·Components·Code. 서버 설계에는 C1 시스템·C2 컨테이너·C3 Worker 구성도 포함. [C4 모델](https://c4model.com/diagrams) |

## 서버와 API

| 용어 | 뜻과 쓰임 |
|---|---|
| API | Application Programming Interface. 앱·웹에서 `/api/v1/*`로 채널 목록·편성표·재생 주소 조회 |
| HTTP / HTTPS | Hypertext Transfer Protocol / Hypertext Transfer Protocol Secure. 공통 API·웹은 HTTPS 사용 |
| JSON | JavaScript Object Notation. 채널 목록·편성표·재생 주소·오류 응답의 데이터 형식 |
| URL | Uniform Resource Locator. 네트워크 리소스 주소. `url` 필드는 방송사 재생 주소 |
| Worker | Cloudflare Workers의 TypeScript 백엔드. 공통 API·편성표 수집 처리 |
| wrangler | Cloudflare Workers 개발·배포 CLI. `wrangler deploy`로 웹·Worker 배포 |
| Static Assets | Worker와 같은 도메인의 `/`에서 Vite 정적 파일 제공 |
| Workers KV | Cloudflare 키-값 저장소. `RADIO_CACHE` 재생 주소, `EPG_CACHE` 편성표 |
| 방송사 재생 주소 API | 동적 재생 주소 발급. Worker가 필요할 때 조회 |
| 편성표 공급처 | 채널별 편성 원본을 제공하는 방송사·데이터 공급처 |
| Cron Trigger | 예약된 시각에 Worker 실행. 편성표 수집 날짜는 `Asia/Seoul` 기준 |
| TTL | Time to Live, 캐시 보관 기간. 재생 주소의 남은 유효 시간보다 짧게 설정 |
| ETag | Entity Tag, 응답 버전 식별 값. 미변경 채널 목록의 조건부 요청에 `304` 반환 가능 |
| UTC | Coordinated Universal Time, 협정 세계시. Cron 일정은 UTC, 편성표 조회 날짜는 한국 시간 |
| ISO 8601 | 날짜·시각 표기 표준. API 시각에 UTC 오프셋 또는 `Z` 포함 |

## 채널·편성표·재생

| 용어 | 뜻과 쓰임 |
|---|---|
| 채널 카탈로그 | Worker 채널 설정. ID·이름·지역·웹 재생·편성표 지원 여부와 방송사 재생·편성표 코드 관리 |
| 채널 ID | 고정 식별자. 목록의 `channelId`로 편성표·재생 주소 조회 |
| `supportsWebPlayback` / `supportsSchedule` | 웹 재생 가능 여부 / 편성표 제공 여부. `false`이면 해당 기능 미제공 |
| EPG | Electronic Program Guide, 방송 편성표. 한국 시간 날짜별로 제목·시작/종료 시각 조회 |
| 편성표 정상본 | 수집에 성공한 편성표. Worker가 채널 ID·한국 시간 날짜별로 캐시에 저장 |
| `updatedAt` / `stale` | 마지막 정상 수집 시각 / 갱신 실패로 보관 기간 내 정상본 반환 여부 |
| 재생 주소 / `expiresAt` | 플레이어가 직접 요청할 방송사 URL / 확인된 만료 시각. 알 수 없으면 `null` |
| 방송 스트림 서버 | 플레이어의 직접 요청에 HLS 리소스·연속 오디오 제공 |
| HLS | HTTP Live Streaming. 재생 목록·미디어 조각 기반 스트리밍. `format` 값 `hls` |
| MP3 | MPEG Audio Layer III. 오디오 압축 형식, `format` 값 `mp3` |
| AAC | Advanced Audio Coding. 오디오 압축 형식, `format` 값 `aac` |
| FM | Frequency Modulation, 주파수 변조. 채널 이름의 방송 방식 표기 |
| CORS | Cross-Origin Resource Sharing, 교차 출처 리소스 공유. hls.js 사용 시 재생 목록·미디어 조각·키의 접근 허용 확인 |
| hls.js | 브라우저 내장 HLS가 없을 때 쓰는 JavaScript HLS 재생 라이브러리 |
| AVPlayer | Apple의 미디어 재생 API. iOS 재생 |
| Media3 ExoPlayer | AndroidX 미디어 재생 라이브러리. Android 재생·백그라운드 제어·커스텀 `BaseAudioProcessor` DSP 연결 |
| DSP | Digital Signal Processing. `native/tube_dsp/` C++17 코어로 60년대 독일 진공관 라디오 음색 처리 |
| `AVAudioEngine` | Apple의 저수준 오디오 그래프 API. iOS 2차 진공관 DSP 파이프라인의 실시간 PCM 처리에 사용 |
| 재생 어댑터 | 플랫폼 플레이어 연결과 재생 중 주소 교체를 맡는 플랫폼 코드 |

## 빌드와 배포

| 용어 | 뜻과 쓰임 |
|---|---|
| AGP | Android Gradle Plugin. Android 앱·라이브러리 빌드 |
| KGP | Kotlin Gradle Plugin. Kotlin 컴파일·타겟 구성 연결 |
| Gradle Wrapper | 저장소가 지정한 Gradle 버전으로 실행. 진입점은 `./gradlew` |
| DSL | Domain-Specific Language. Gradle에서 빌드·플러그인 설정에 쓰는 문법 |
| JVM | Java Virtual Machine. Compose Desktop 앱 실행 환경 |
| JDK | Java Development Kit. Gradle 실행·JVM 빌드용 개발 도구 |
| SDK | Software Development Kit. 플랫폼 API·빌드 도구 모음 |
| AAR | Android Archive, Android 라이브러리 패키지. 요구 SDK 수준 등을 메타데이터에 포함 가능 |
| BOM | Bill of Materials. Compose 라이브러리 버전 조합 관리. [Android Developers](https://developer.android.com/develop/ui/compose/bom) |
| NDK | Native Development Kit. Android C·C++ 등 네이티브 빌드 도구 |
| OS | Operating System, 운영체제. 앱 지원 범위·Desktop 빌드 대상 구분 |
| CPU | Central Processing Unit, 중앙 처리 장치. Desktop 대상 아키텍처·Worker 실행 시간 기준 |
| `minSdk` / `targetSdk` / `compileSdk` | 최소 지원 API / 대상 API / 컴파일 API |
| iOS 배포 타겟 | 최소 지원 iOS 버전. Xcode의 `IPHONEOS_DEPLOYMENT_TARGET` |
| AAB | Android App Bundle. Google Play 제출 파일 |
| Xcode Archive | iOS 앱과 배포 산출물 묶음. App Store Connect 업로드에 사용 |
| TestFlight | App Store 출시 전 테스트 빌드 배포 |
| CI | Continuous Integration, 지속적 통합. 빌드·테스트 자동화 |
| Vite | 웹 빌드 도구. 결과물을 Static Assets로 제공 |
| Crashlytics | Firebase 크래시 보고 서비스. Android·iOS Release 빌드에서 사용 |
| 스모크 테스트 | 배포 빌드에서 핵심 흐름만 빠르게 확인하는 테스트 |
| PR | Pull Request. 코드·문서 변경의 검토·병합 요청 |

## 코드와 문서 표기

| 용어 | 뜻과 쓰임 |
|---|---|
| I/O | Input/Output, 입출력. Android Repository 예제에서 네트워크 I/O 오류를 도메인 결과로 변환 |
| UUID | Universally Unique Identifier. iOS 예제의 Effect 식별자 |
| `TODO` / `FIXME` | 남은 작업 / 수정할 문제. 이유·맥락 함께 기록 |
| ASCII | American Standard Code for Information Interchange. 문서 파일·폴더 이름의 문자 범위 |
| KiB | Kibibyte, 1,024바이트. `AGENTS.md` 분량 단위 |
| SVG | Scalable Vector Graphics. 서버 구성도에 쓰는 벡터 이미지 형식 |

## 문서 폴더 약어

| 폴더 | 약어의 뜻 | 문서 |
|---|---|---|
| `01_adr/` | Architecture Decision Record · 아키텍처 결정 기록 | [iOS 최소 지원 버전](01_adr/ios_minimum_version_adr.md) · [Swift Export](01_adr/ios_swift_export_adr.md) · [Desktop 앱](01_adr/desktop_app_adr.md) · [Android 데이터 모듈](01_adr/android_data_module_adr.md) · [Rive UI 런타임](01_adr/rive_ui_runtime_adr.md) · [진공관 오디오 DSP](01_adr/tube_audio_dsp_adr.md) |
| `02_api/` | Application Programming Interface · 애플리케이션 프로그래밍 인터페이스 | [서버 설계·C4 구성도](02_api/kmp_radio_server_architecture.md) · [공통 API 계약](02_api/kmp_radio_server_architecture.md#공통-api) |
| `03_dev/` | Development · 개발 | [플랫폼 예제·코드 가독성](03_dev/platform_implementation_guide.md) · [웹·Worker 설치](03_dev/web_worker_installation_guide.md) |
| `04_ops/` | Operations · 운영 | [플랫폼별 배포·운영 기준](04_ops/release_and_operations.md) |
