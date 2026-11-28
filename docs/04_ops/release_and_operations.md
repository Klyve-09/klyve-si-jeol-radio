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
- libVLC 등 외부 재생 엔진 사용 시 대상 OS·CPU용 라이브러리 포함

## 초기 운영 기준

| 항목 | 기준 |
|---|---|
| Static Assets | 직접 제공 요청 무료. [Static Assets 요금](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) |
| Worker | 요청 하루 10만 건, Cron Trigger 실행당 CPU 10ms. [Workers 한도](https://developers.cloudflare.com/workers/platform/limits/) |
| Workers KV | 쓰기 하루 1,000건. [KV 한도](https://developers.cloudflare.com/kv/platform/limits/) |
| Google Play 계정 | 미화 25달러 1회. [Google Play 등록](https://support.google.com/googleplay/android-developer/answer/6112435) |
| Apple Developer Program | 미화 99달러 연간. [Apple 멤버십](https://developer.apple.com/programs/whats-included) |

## 첫 배포 검증

1. 웹과 공통 API 먼저 배포
2. Android·iOS·Desktop·웹 배포용 빌드에서 동일 채널로 목록 조회 → 재생 주소 조회 → 방송사 스트림 직접 청취
3. 플랫폼별 스모크 테스트

| 플랫폼 | 확인 항목 |
|---|---|
| Android 9 실기기·최신 Android 기기 | 잠금 후 재생, 알림 재생 제어, 네트워크 전환 후 재연결 |
| iOS 15·iOS 26 이상 | iOS 15 기본 SwiftUI·재생, iOS 26 이상 Liquid Glass·재생 |
| Desktop | Java 별도 설치 없이 설치 → 실행 → 청취 |
| 웹 | 채널별 HTTPS 재생. hls.js 사용 시 HLS 리소스 CORS |
