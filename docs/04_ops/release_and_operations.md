# 배포와 운영

- [지원 버전과 도구](../../AGENTS.md#1-환경)
- [공통 API와 초기 구축 순서](../02_api/kmp_radio_server_architecture.md)

## 플랫폼별 배포

| 플랫폼 | 배포 산출물과 경로 |
|---|---|
| Android | 서명한 AAB(`.aab`) → Play Console 내부 테스트 → Google Play |
| iOS | Xcode Archive → App Store Connect → TestFlight → App Store |
| Desktop | JVM·네이티브 런처 포함. macOS `.dmg`·`.pkg`, Windows `.msi`·`.exe`, Linux `.deb`·`.rpm` |
| 웹·Worker | `wrangler deploy`로 같은 도메인에 배포. Vite 결과물 `/`, API `/api/v1/*` |

- Desktop은 대상 OS에서 빌드. macOS Apple Silicon은 Mac Mini M1, Windows·Linux는 해당 OS 머신·CI. [Compose Desktop 패키징](https://kotlinlang.org/docs/multiplatform/compose-native-distribution.html)
- macOS 직접 공개 배포 시 Developer ID 서명·공증. [Apple 공증](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)
- 외부 재생 엔진 사용 시 대상 OS·CPU용 라이브러리 포함. 재생 엔진은 [Desktop 앱 ADR](../01_adr/desktop_app_adr.md)에 따라 개발 중 결정

## 스토어 제출 준비

- 방송사 스트림·편성표 이용 근거 자료 준비. App Review Guideline 5.2.2 Third-Party Sites/Services. [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- Crashlytics 수집 항목을 Play Console 데이터 보안 양식과 App Store 개인정보 라벨에 신고. [Google Play 데이터 보안](https://support.google.com/googleplay/android-developer/answer/10787469) · [Firebase 데이터 공개 안내](https://firebase.google.com/docs/android/play-data-disclosure) · [App Store 개인정보 라벨](https://developer.apple.com/app-store/app-privacy-details/)

## 초기 운영 기준

Cloudflare 무료 플랜 기준

| 항목 | 기준 |
|---|---|
| Static Assets | 직접 제공 요청 무료. [Static Assets 요금](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) |
| Worker 요청 | 하루 10만 건. UTC 자정 초기화. 초과 시 Cloudflare `1027` 오류. [일일 요청 한도](https://developers.cloudflare.com/workers/platform/limits/#daily-requests) |
| Worker 실행 | HTTP 요청·Cron Trigger 모두 호출당 CPU 10ms, 하위 요청 50개. [CPU 한도](https://developers.cloudflare.com/workers/platform/limits/#cpu-time) · [하위 요청 한도](https://developers.cloudflare.com/workers/platform/limits/#subrequests) |
| Cron Trigger | 계정당 5개. [Workers 한도](https://developers.cloudflare.com/workers/platform/limits/) |
| Workers KV | 쓰기 하루 1,000건, 읽기 하루 10만 건, 같은 키 쓰기 초당 1회. [KV 한도](https://developers.cloudflare.com/kv/platform/limits/) · [쓰기 예산](../02_api/kmp_radio_server_architecture.md#편성표-수집과-조회) |
| Google Play 계정 | 미화 25달러 1회. [Google Play 등록](https://support.google.com/googleplay/android-developer/answer/6112435) |
| Apple Developer Program | 미화 99달러 연간. [Apple 멤버십](https://developer.apple.com/programs/whats-included) |

## 첫 배포 검증

1. 웹과 공통 API 먼저 배포
2. Android·iOS·Desktop·웹 배포용 빌드에서 동일 채널로 목록 조회 → 재생 주소 조회 → 방송사 스트림 직접 청취
3. 플랫폼별 스모크 테스트

| 플랫폼 | 확인 항목 |
|---|---|
| Android 9 실기기·최신 Android 기기 | 잠금 후 재생, 알림 재생 제어, 전화 등 오디오 중단 후 복귀, 네트워크 전환 후 재연결, 만료 전 재생 주소 갱신 |
| iOS 15·iOS 26 이상 | 잠금 후 재생, 잠금 화면·제어 센터 재생 제어, 전화 등 오디오 중단 후 복귀, 네트워크 전환 후 재연결, 만료 전 재생 주소 갱신. iOS 15 기본 SwiftUI, iOS 26 이상 Liquid Glass |
| Desktop | Java 별도 설치 없이 설치 → 실행 → 청취, 네트워크 전환 후 재연결 |
| 웹 | 채널별 HTTPS 재생, 탭 전환 후 재생 유지, 네트워크 전환 후 재연결. hls.js 사용 시 HLS 리소스 CORS |
