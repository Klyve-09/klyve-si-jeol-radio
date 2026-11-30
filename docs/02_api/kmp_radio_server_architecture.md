# 라디오 서버 설계와 공통 API 계약

- iOS·macOS·Windows·Linux·Android·웹에서 공통 HTTPS API로 채널 목록·재생 주소·편성표 조회
- 플레이어는 방송사 스트림 서버에 직접 연결
- 서버 구성은 Worker + Static Assets + Workers KV. 웹·API는 같은 도메인, 채널 카탈로그는 버전 관리하는 JSON. [Cloudflare Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- 제공 채널은 HTTPS 스트림으로 재생 가능한 채널만. HTTP 전용 스트림 채널은 카탈로그에서 제외
- 편성표는 원본을 확보한 채널만 제공. 채널 목록의 `supportsSchedule`로 표시

## C4 모델 구성도

[C4 모델 다이어그램](https://c4model.com/diagrams)

### C1 · 시스템 컨텍스트

청취자·KMP 라디오·방송사 시스템의 관계. 재생 주소는 방송사 API, 편성 원본은 공급처, 실제 음원은 방송 스트림 서버에서 제공

![C1 시스템 컨텍스트 · 청취자 → KMP 라디오 → 방송사 API·편성표 공급처·스트림 서버](diagrams/kmp_radio_c4_context.svg)

### C2 · 컨테이너

앱·Worker·Static Assets·Workers KV 연결. 초록색 선은 플레이어의 직접 재생 경로

![C2 컨테이너 · 네이티브 앱과 웹 앱은 공통 API 사용, 웹 파일은 Static Assets에서 제공. Worker는 방송사 API·편성표 공급처·Workers KV 사용](diagrams/kmp_radio_c4_containers.svg)

### C3 · Worker 컴포넌트

API 라우터는 조회 요청 분기. Cron Trigger는 편성표 수집기를 별도 실행. 채널 ID와 한국 시간 날짜로 정상본 저장·조회

![C3 Worker · API 라우터에서 채널 카탈로그·재생 주소 조회기·편성표 조회기로 분기. 편성표 수집기는 공급처 원본을 캐시에 저장](diagrams/kmp_radio_c4_worker.svg)

## 전체 구조

![전체 구조 · 사용자 기기·Cloudflare·방송사 연결. 오른쪽 초록색 선은 방송 스트림 서버 직접 재생 경로](diagrams/kmp_radio_system_overview.svg)

재생 주소 조회·갱신 참고. [웹 라디오 배포도](../../reference/radio.bsod.kr-c4.drawio) · [모디오 앱 구성도](../../reference/modio-c4.drawio)

| 구성 요소 | 초기 역할 |
|---|---|
| 서비스 도메인 | 예시 `radio.example.com` · 웹 정적 파일과 `/api/v1/*` 제공 |
| 채널 카탈로그 | `channelId`별 이름·지역·웹 재생·편성표 지원 여부, 방송사 재생·편성표 코드 매핑 |
| 공통 API Worker | 채널 목록·편성표 제공. 고정 재생 주소는 설정에서, 동적 주소는 방송사 API에서 조회 |
| 재생 주소 캐시 | Workers KV `RADIO_CACHE`. 재사용 가능한 동적 재생 주소를 유효 시간 안에 보관 |
| 편성표 캐시 | Workers KV `EPG_CACHE`. 채널 ID·한국 시간 날짜별 프로그램 목록 보관 |
| 방송 스트림 서버 | HLS 재생 목록·미디어 조각 또는 연속 오디오 전송 |

## 공통 API

Worker·네이티브 앱·웹 공통 응답 형식. JSON은 `Content-Type: application/json`. 예시 기준일은 한국 시간 2026-11-29

| 요청 | 성공 응답 |
|---|---|
| `GET /api/v1/channels` | `200` 채널 목록 |
| `GET /api/v1/channels/{id}/stream` | `200` 방송사 재생 주소 |
| `GET /api/v1/channels/{id}/schedule?date=2026-11-29` | `200` 요청 날짜의 편성표 |
| `GET /stream/{id}` | 외부 플레이어용 선택 경로 · `302 Location`으로 방송사 재생 주소에 연결 |

### 채널 목록

- `channels` · 최상위 객체의 채널 배열. 등록 채널이 없으면 빈 배열
- `channelId` · 재생 주소·편성표 조회용 고정 문자열 ID
- `name`·`region` · 문자열
- `supportsWebPlayback` · 채널별 웹 재생 검증 결과를 담는 불리언
- `supportsSchedule` · 편성표 제공 여부를 담는 불리언. `false`인 채널은 편성표 요청 생략
- 공개 목록에 ETag 사용 시 조건부 요청에 `304`·빈 본문 반환 가능

```json
{
  "channels": [
    {
      "channelId": "demo-fm",
      "name": "예시 FM",
      "region": "서울",
      "supportsWebPlayback": true,
      "supportsSchedule": true
    }
  ]
}
```

### 재생 주소

- `url` · 플레이어가 직접 요청할 방송사 절대 URL
- `format` · 초기 지원 값 `hls`·`mp3`·`aac`
- `expiresAt` · 확인된 만료 시각. 알 수 없으면 `null`
- [재생 주소 만료·갱신·캐시 규칙](#재생-주소-조회와-갱신)

```json
{
  "url": "https://stream.example.com/demo-fm/live.m3u8",
  "format": "hls",
  "expiresAt": null
}
```

### 편성표

- 요청 `date` · 필수 쿼리. 유효한 달력 날짜를 `YYYY-MM-DD`로 한 번 전달
- 초기 조회 범위 · Worker가 `Asia/Seoul`에서 계산한 오늘·내일
- 응답 `date` · 요청 날짜. `timeZone` · `Asia/Seoul`
- `updatedAt` · 마지막 정상 수집 시각. `programs` · 편성 항목 배열
- `stale` · 갱신 실패로 보관 중인 정상본을 반환하면 `true`
- API 시각 `expiresAt`·`updatedAt`·`startAt`·`endAt` · 초 단위 ISO 8601 문자열, UTC 오프셋 또는 `Z` 포함

```json
{
  "date": "2026-11-29",
  "timeZone": "Asia/Seoul",
  "updatedAt": "2026-11-29T06:00:00+09:00",
  "stale": false,
  "programs": [
    {
      "title": "아침 음악",
      "startAt": "2026-11-29T07:00:00+09:00",
      "endAt": "2026-11-29T09:00:00+09:00"
    }
  ]
}
```

정상 수집 결과 편성 없음 → `200`과 빈 `programs`

```json
{
  "date": "2026-11-29",
  "timeZone": "Asia/Seoul",
  "updatedAt": "2026-11-29T06:00:00+09:00",
  "stale": false,
  "programs": []
}
```

- 갱신 실패, 보관 시간 내 정상본 있음 → `200`, `stale: true`, 기존 `updatedAt` 유지. 빈 `programs`에도 동일 적용
- 정상본 없음 또는 보관 시간 만료 → `503 SCHEDULE_UNAVAILABLE`
- `supportsSchedule: false` 채널 → `404 SCHEDULE_NOT_SUPPORTED`
- 보관 시간 · 마지막 정상 수집 후 48시간
- `stale` 판정 · 마지막 수집 실패 또는 `updatedAt`이 수집 주기의 2배 초과

### 오류 응답

- 오류 처리 기준 · HTTP 상태와 `error.code`
- `error.message` · 변경 가능한 안내 문구
- 검사 순서 · `channelId` → 편성표 지원 여부 → `date` 형식 → 날짜 범위
- `/stream/{id}` 실패 · 같은 오류 JSON과 HTTP 상태로 응답

| HTTP | `error.code` | 발생 요청 | 조건 |
|---|---|---|---|
| `400` | `INVALID_DATE` | 편성표 | `date` 누락·중복, 형식 오류 또는 잘못된 달력 날짜 |
| `400` | `DATE_OUT_OF_RANGE` | 편성표 | 유효한 날짜가 한국 시간 기준 오늘·내일 범위 밖 |
| `404` | `CHANNEL_NOT_FOUND` | 재생 주소·편성표·`/stream/{id}` | 등록되지 않은 `channelId` |
| `404` | `SCHEDULE_NOT_SUPPORTED` | 편성표 | `supportsSchedule: false` 채널 |
| `503` | `STREAM_UNAVAILABLE` | 재생 주소·`/stream/{id}` | 방송사 재생 주소 일시 제공 불가 |
| `503` | `SCHEDULE_UNAVAILABLE` | 편성표 | 편성표 정상본 없음 또는 보관 시간 만료 |

`400 INVALID_DATE` 응답 예시

```json
{
  "error": {
    "code": "INVALID_DATE",
    "message": "date에 유효한 YYYY-MM-DD 날짜를 입력하세요."
  }
}
```

`503 SCHEDULE_UNAVAILABLE` 응답 예시

```json
{
  "error": {
    "code": "SCHEDULE_UNAVAILABLE",
    "message": "편성표를 아직 제공할 수 없습니다."
  }
}
```

### 호환성

출시된 앱은 강제 업데이트 불가. `/api/v1` 안에서 기존 클라이언트 동작 유지

- `/api/v1`에서는 필드 추가만 허용. 필드 제거·이름 변경·의미 변경은 `/api/v2`
- 클라이언트는 모르는 필드 무시
- 모르는 `format` 채널은 재생 불가로 표시
- 모르는 `error.code`는 HTTP 상태로 처리
- 공통 오류 JSON이 아닌 응답도 HTTP 상태로 처리. 예시 Cloudflare 한도 초과 `1027` 오류. [Workers 일일 요청 한도](https://developers.cloudflare.com/workers/platform/limits/#daily-requests)

## 재생 주소 조회와 갱신

동적 재생 주소를 발급받는 채널의 재생 순서

```mermaid
sequenceDiagram
    participant P as 플랫폼 플레이어
    participant W as 공통 API Worker
    participant K as 재생 주소 캐시
    participant B as 방송사 재생 주소 API
    participant S as 방송 스트림 서버

    P->>W: GET /api/v1/channels/{id}/stream
    W->>K: 재생 주소와 만료 시각 확인
    alt 남은 유효 시간 120초 이상
        K-->>W: 기존 재생 주소와 만료 시각
    else 캐시 미스 또는 남은 유효 시간 120초 미만
        W->>B: 동적 재생 주소 조회
        B-->>W: 재생 주소와 확인 가능한 만료 시각
        opt 공유 가능한 재생 주소와 충분한 저장 시간
            W->>K: 실제 만료보다 짧게 저장
        end
    end
    W-->>P: 재생 주소, 형식, 만료 시각
    P->>S: HLS 재생 목록 또는 오디오 요청
    S-->>P: 미디어 데이터
    opt 만료 60초 전 도달
        P->>W: 같은 채널의 재생 주소 재조회
        W-->>P: 갱신한 재생 주소
    end
```

- **서버 캐시**
  - 원본보다 짧게 보관. 읽을 때 남은 유효 시간 확인
  - 남은 유효 시간 120초 이상이면 캐시 사용. 미만이면 방송사 API 재조회
  - TTL 60초 미만이면 Workers KV 저장 생략. [Workers KV 만료 규칙](https://developers.cloudflare.com/kv/api/write-key-value-pairs/#expiring-keys)
  - 만료 시각을 모르는 동적 주소·사용자별 발급 주소는 공용 캐시 제외
- **HTTP 응답** · 토큰 포함 응답에 `Cache-Control: no-store`. Worker 내부 캐시는 별도 관리. [HTTP 캐시 규칙](https://www.rfc-editor.org/rfc/rfc9111.html#section-5.2.2.5)
- **앱 갱신** · Android·iOS·Desktop·웹 공통
  - 확인된 만료 60초 전에 재조회해 새 주소 적용. [모디오 재생 주소 갱신 구현](../../reference/MODIO_APK_ANALYSIS.md)
  - 만료 의심 · 스트림 서버 `403`·`404`·`410` 응답 또는 플레이어 소스 오류. 재생 주소 1회 재조회
  - 반복 실패 · 재조회한 주소로도 실패하면 이용 불가 표시
  - 공통 API 네트워크 오류 · 1초·2초·4초 간격으로 최대 3회 재시도

## 편성표 수집과 조회

- 방송사·편성표 공급처의 오늘·내일 편성을 공통 형식으로 변환
- 수집 간격은 공급처 갱신 주기·호출 조건에 맞춰 조정
- KV 쓰기 예산 · 편성표 채널 수 × 2일 × 하루 수집 횟수 + 재생 주소 캐시 쓰기 ≤ 하루 1,000건. 예시 30채널 × 2일 × 6회 = 360건
- Cron 실행당 하위 요청 50개·CPU 10ms 한도. 채널이 많으면 수집을 여러 실행으로 분할. [배포와 운영](../04_ops/release_and_operations.md#초기-운영-기준)
- Cron Trigger 일정은 UTC, 수집 날짜는 Worker에서 `Asia/Seoul`로 계산. [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) · [모디오 편성표 제공 구조](../../reference/MODIO_APK_ANALYSIS.md#서버-구성과-재생-흐름도)

```mermaid
sequenceDiagram
    participant T as 정기 수집 작업
    participant W as 공통 API Worker
    participant F as 방송사 편성표 공급처
    participant K as 편성표 캐시
    participant A as 네이티브 앱·웹 앱

    T->>W: 편성표 갱신
    W->>F: 한국 시간 기준 오늘과 내일 편성표 요청
    F-->>W: 방송사별 원본 편성
    W->>K: 채널 ID와 날짜별 편성표 정상본 저장

    A->>W: GET /api/v1/channels/{id}/schedule?date=2026-11-29
    W->>K: 채널 ID와 날짜로 편성표 조회
    K-->>W: 프로그램 목록과 마지막 정상 수집 시각
    W-->>A: 편성표 JSON
    Note over A: 시작·종료 시각으로 현재와 다음 방송 표시
```

- `programs[]` 항목 · `title`·`startAt`·`endAt`
- 자정을 넘는 방송은 겹치는 양쪽 날짜에 포함. 공급처가 시작 날짜로만 분류하면 전날 원본도 확인
- [편성표 갱신 실패 응답](#편성표)

## 플랫폼별 재생

| 플랫폼 | 재생 구성 |
|---|---|
| iOS | AVPlayer |
| Android | Media3 ExoPlayer |
| macOS·Windows·Linux | Desktop 앱의 재생 어댑터. 재생 엔진은 개발 중 결정. [Desktop 앱 ADR](../01_adr/desktop_app_adr.md) |
| 웹 | 브라우저 내장 HLS 또는 hls.js. 일반 MP3·AAC는 브라우저가 지원하는 경우 미디어 요소로 재생 |

- 채널·편성표·재생 주소 모델과 Repository 인터페이스는 `shared/commonMain`
- 플레이어 연결·재생 중 주소 교체는 플랫폼 재생 어댑터 담당. [Apple AVPlayer](https://developer.apple.com/documentation/avfoundation/avplayer) · [Android HLS](https://developer.android.com/media/media3/exoplayer/hls)
- 앱은 플랫폼 보안 기본값 유지. Android cleartext 허용·iOS ATS 예외 추가 금지

- iOS HTTP는 Swift Repository, JSON 디코딩은 Codable, 재생은 AVPlayer
- iOS는 `Shared`의 `enum`·`sealed`·순수 함수만 Adapter/Mapping에서 사용. [iOS Swift Export ADR](../01_adr/ios_swift_export_adr.md)

- 웹은 채널별 HTTPS 재생 확인
- hls.js는 재생 목록·미디어 조각·키 등 모든 HLS 리소스의 CORS 확인
- 웹에서 직접 재생이 불가능한 채널은 `supportsWebPlayback: false`. 미디어 릴레이 미사용. [hls.js CORS 요구사항](https://github.com/video-dev/hls.js#cors) · [혼합 콘텐츠 규칙](https://www.w3.org/TR/mixed-content/)

## 초기 구축 순서

1. 웹 정적 파일·채널 목록 API·재생 주소 API를 같은 도메인에 배포
2. 소수의 HTTPS HLS 채널로 여섯 환경의 최초 재생·채널 전환·만료 전 갱신 확인
3. 원본을 확보한 채널부터 오늘·내일 편성표와 현재·다음 방송 표시. 자정 경계·갱신 실패 확인
4. 채널별 재생·편성표 결과를 기록해 `supportsWebPlayback`·`supportsSchedule` 반영
