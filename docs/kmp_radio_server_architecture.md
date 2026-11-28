# KMP 라디오 서버 추천 구성

iOS·macOS·Windows·Linux·Android·Web에서 **공통 HTTPS API 하나**로 채널 목록, 재생 주소, 편성표를 조회하는 구성. 각 플랫폼의 플레이어가 방송사 스트림 서버에 직접 연결해 음원을 재생.

초기 배포는 **Cloudflare Worker + Static Assets + Workers KV** 권장. 웹 앱과 API는 같은 도메인에 두고, 채널 카탈로그는 버전 관리되는 JSON으로 시작. 아래 내용은 구축 제안이며, 실제 제공 채널은 방송 스트림과 편성표 원본을 확보할 수 있는 범위로 결정. [Cloudflare Static Assets](https://developers.cloudflare.com/workers/static-assets/)

## C4 모델 구성도

청취자와 방송사의 관계에서 시작해, 앱·서버·저장소의 연결과 Worker 내부 역할 순으로 확대. [C4 모델 다이어그램](https://c4model.com/diagrams)

### C1 · 시스템 컨텍스트

청취자가 이용하는 KMP 라디오와 외부 방송 시스템의 관계. 방송사 주소 API는 재생 주소를, 편성표 공급처는 방송 편성 원본을, 방송 스트림 서버는 실제 음원을 제공.

![C1 시스템 컨텍스트. 청취자에서 KMP 라디오로, 이어서 방송사 주소 API와 편성표 공급처, 방송 스트림 서버로 이어지는 연결](diagrams/kmp-radio-c4-context.svg)

### C2 · 컨테이너

네이티브 앱과 웹 앱은 공통 HTTPS API를 사용. 웹 빌드 파일은 Static Assets에서 제공하고, Worker는 재사용 가능한 동적 재생 주소와 수집한 편성표를 각각 Workers KV에 저장. **초록색 선**은 두 앱의 플레이어가 방송 스트림 서버에 직접 연결하는 경로.

![C2 컨테이너. 네이티브 앱과 웹 앱에서 공통 API Worker로 연결. 웹 앱은 Static Assets에서 빌드 파일을 받고, 두 앱은 방송 스트림 서버에 직접 연결. Worker는 두 KV 저장소와 방송사 데이터 공급처를 사용](diagrams/kmp-radio-c4-containers.svg)

### C3 · Worker 컴포넌트

HTTP 요청은 API 라우터에서 채널 목록, 재생 주소, 편성표 조회 로직으로 분기. Cron Trigger는 편성표 수집기를 별도로 실행. 수집기는 채널 ID와 한국 시간 날짜에 맞춰 정상본을 저장하고, 편성표 조회기는 앱 요청에 맞는 캐시를 읽음.

![C3 컴포넌트. Worker 라우터에서 채널 카탈로그와 재생 주소 조회기, 편성표 조회기로 분기. Cron Trigger에서 시작한 편성표 수집기는 방송 편성 원본을 가져와 EPG 캐시에 저장](diagrams/kmp-radio-c4-worker.svg)

## 전체 구조

![KMP 라디오 전체 구조. 위에서 아래로 사용자 기기, Cloudflare, 방송사 및 공급처 순서. 오른쪽 초록색 선은 앱에서 방송 스트림 서버로 직접 이어지는 재생 경로](diagrams/kmp-radio-system-overview.svg)

초록색 세로선은 앱이 방송 스트림 서버에 직접 연결하는 재생 경로. 웹 라디오의 주소 조회 서버와 모디오의 클라이언트 주소 갱신 방식 참고. [웹 라디오 배포도](../reference/radio.bsod.kr-c4.drawio) · [모디오 앱 구성도](../reference/modio-c4.drawio)

| 구성 요소 | 초기 역할 |
|---|---|
| 서비스 도메인 | 예시 `radio.example.com`. 웹 빌드 파일과 `/api/v1/*`를 같은 도메인에서 제공 |
| 채널 카탈로그 | 공통 `channelId`를 기준으로 이름, 지역, 웹 지원 여부 관리. 서버에서 방송사별 재생 코드와 편성표 코드를 매핑 |
| 공통 API Worker | 채널 목록과 편성표 제공. 고정 재생 주소는 설정에서 반환하고 동적 주소는 방송사별로 조회 |
| 재생 주소 캐시 | 다른 요청에도 재사용할 수 있는 동적 URL을 유효 시간 안에서 저장 |
| 편성표 캐시 | 채널 ID와 한국 시간 날짜를 키로 수집한 프로그램 목록 저장 |
| 방송 스트림 서버 | 플레이어에 HLS 재생 목록과 음원 조각, 또는 연속 오디오 전송 |

## 공통 API

| 요청 | 응답과 용도 |
|---|---|
| `GET /api/v1/channels` | 채널 ID, 이름, 지역, 검증된 웹 재생 지원 여부. 공개 목록 캐시와 `ETag` 사용 가능 |
| `GET /api/v1/channels/{id}/stream` | `url`, `format`, `expiresAt`. 형식 예시는 `hls`, `mp3`, `aac`. 만료 시각은 ISO 8601, 확인할 수 없으면 `null` |
| `GET /api/v1/channels/{id}/schedule?date=2026-11-28` | 한국 시간 기준 날짜의 편성표. `timeZone`, `updatedAt`, `stale`, `programs` 반환 |
| `GET /stream/{id}` | VLC 등 외부 플레이어 연동 시 선택적으로 제공하는 `302 Location` 경로 |

앱은 같은 `channelId`로 재생과 편성표를 조회. 등록되지 않은 채널은 `404`, 상위 서비스에 일시적으로 접근할 수 없으면 `503`과 오류 코드 반환. 실제 편성이 비어 있는 날에는 빈 프로그램 목록 반환.

## 재생 주소 조회와 갱신

아래는 방송사 API에서 주소가 발급되는 채널의 재생 순서.

```mermaid
sequenceDiagram
    participant P as 플랫폼 플레이어
    participant W as 공통 API Worker
    participant K as 재생 주소 캐시
    participant B as 방송사 주소 API
    participant S as 방송 스트림 서버

    P->>W: GET /api/v1/channels/{id}/stream
    W->>K: 주소와 만료 시각 확인
    alt 갱신 여유가 있는 캐시 적중
        K-->>W: 기존 주소와 만료 시각
    else 캐시 미스 또는 만료 임박
        W->>B: 동적 재생 주소 조회
        B-->>W: 재생 주소와 확인 가능한 만료 시각
        opt 공유 가능한 URL과 충분한 저장 시간
            W->>K: 실제 만료보다 짧게 저장
        end
    end
    W-->>P: URL, 형식, 만료 시각
    P->>S: HLS 재생 목록 또는 오디오 요청
    S-->>P: 미디어 데이터
    opt 만료 전 갱신 시점 도달
        P->>W: 같은 채널의 재생 주소 재조회
        W-->>P: 갱신한 주소
    end
```

- **서버 캐시** · 캐시 만료를 원본 URL 만료보다 앞당기고, 읽을 때도 남은 유효 시간 확인. 계산된 TTL이 KV 최소값인 60초보다 짧으면 KV 쓰기 생략. 만료 시각을 모르는 동적 주소나 사용자별로 발급되는 주소에는 공용 캐시 미사용. [Workers KV 만료 규칙](https://developers.cloudflare.com/kv/api/write-key-value-pairs/#expiring-keys)
- **HTTP 응답** · 토큰이 포함된 주소 응답에는 `Cache-Control: no-store` 적용. Worker 내부 주소 캐시와 별도로 관리. [HTTP 캐시 규칙](https://www.rfc-editor.org/rfc/rfc9111.html#section-5.2.2.5)
- **앱 갱신** · 확인된 만료 시각 전에 재조회하고 새 URL을 플레이어에 적용. 자동 갱신과 별도로 재생 중 만료가 의심될 때 한 번 재조회, 반복 실패 시 이용 불가 표시. [모디오 주소 갱신 구현](../reference/modio-apk/MODIO_APK_ANALYSIS.md)

## 편성표 수집과 조회

편성표(EPG)는 방송사나 데이터 공급처의 원본을 공통 형식으로 변환해 제공. 초기 범위는 오늘과 내일 편성표. 수집 간격은 제공처의 업데이트 주기와 호출 조건에 맞춰 조정. Cloudflare Cron Trigger는 UTC로 실행되므로, 수집용 날짜는 Worker에서 `Asia/Seoul`로 계산. [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) · [모디오 편성표 제공 구조](../reference/modio-apk/MODIO_APK_ANALYSIS.md#서버-구성과-재생-흐름도)

```mermaid
sequenceDiagram
    participant T as 정기 수집 작업
    participant W as 공통 API Worker
    participant F as 방송사 편성표 공급처
    participant K as 편성표 캐시
    participant A as KMP 앱

    T->>W: 편성표 갱신
    W->>F: 한국 시간 기준 오늘과 내일 편성표 요청
    F-->>W: 방송사별 원본 편성
    W->>K: 공통 채널 ID와 날짜별 정상 데이터 저장

    A->>W: GET /api/v1/channels/{id}/schedule?date=2026-11-28
    W->>K: 채널 ID와 날짜로 편성표 조회
    K-->>W: 프로그램 목록과 갱신 시각
    W-->>A: 편성표 JSON
    Note over A: 시작·종료 시각으로 현재와 다음 방송 표시
```

| 편성표 필드 | 의미 |
|---|---|
| `date`, `timeZone` | 조회 날짜와 `Asia/Seoul` |
| `updatedAt`, `stale` | 마지막 정상 수집 시각과 오래된 데이터 표시 여부 |
| `programs[]` | `title`, `startAt`, `endAt`. 시간은 ISO 8601로 반환 |

갱신에 실패하면 설정된 최대 보관 시간 안에서 마지막 정상본을 `stale: true`와 함께 반환. 자정을 넘는 프로그램은 방송 시간이 겹치는 양쪽 날짜에 포함. 공급처가 시작 날짜로만 편성을 분류하면 전날 원본을 함께 확인.

## 플랫폼별 재생

| 플랫폼 | 재생 구성 |
|---|---|
| iOS·macOS 네이티브 | AVPlayer |
| Android | Media3 ExoPlayer |
| Windows·Linux | 데스크톱 앱에 연동한 libVLC 계열 플레이어 |
| Web | 브라우저의 네이티브 HLS 또는 hls.js. 일반 MP3·AAC는 브라우저가 지원하는 경우 미디어 요소로 재생 |

KMP 공유 계층에 채널·편성표 모델과 API 계약 정의. 플레이어 연결과 재생 중 주소 교체는 각 환경의 어댑터에서 처리. [Apple AVPlayer](https://developer.apple.com/documentation/avfoundation/avplayer) · [Android HLS](https://developer.android.com/media/media3/exoplayer/hls) · [libVLC JVM 연동 예시](https://github.com/caprica/vlcj)

**웹 재생은 채널별 검증 필요.** HTTPS를 기준으로 적용하고, hls.js 경로에서는 재생 목록·미디어 조각·사용되는 키 등 모든 HLS 리소스에 대해 브라우저의 CORS 접근 허용 확인. 직접 재생 조건을 충족하지 못하는 필수 채널은 방송사가 허용하는 범위에서 별도 HTTPS 미디어 릴레이 검토. [hls.js CORS 요구사항](https://github.com/video-dev/hls.js#cors) · [혼합 콘텐츠 규칙](https://www.w3.org/TR/mixed-content/)

## 초기 구축 순서

1. **공통 경로 배포** · 서비스 도메인에 웹 정적 파일과 채널 목록·주소 조회 API 배치.
2. **재생 검증** · HTTPS HLS 채널 몇 개로 여섯 환경의 최초 재생, 채널 전환, 만료 전 갱신 확인.
3. **편성표 연결** · 원본을 확보한 채널부터 오늘·내일 목록과 현재·다음 방송 표시. 자정 경계와 갱신 실패도 확인.
4. **지원 채널 확대** · 실제 재생 결과를 채널별로 기록하고 웹 지원 여부 반영. 필요한 채널만 릴레이 검토.
