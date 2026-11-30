# 모디오 샘플의 로컬 조회와 브라우저 재생

**검증 대상** · `http://localhost:5173` · SBS 파워FM `KGA-CH-0007` · [C4 구성도](modio_typescript_app_c4.drawio)

## 이유

| 구분 | 헤더 | 실측 값 |
| --- | --- | --- |
| 브라우저가 보낸 페이지 출처 | `Origin` | `http://localhost:5173` |
| 모디오 CDN이 허용한 페이지 출처 | `Access-Control-Allow-Origin` | `https://radio.gemiso.com` |

- **페이지 출처** · 주소창 URL의 프로토콜·호스트·포트 조합 · 콘솔의 `window.location.origin`으로 확인
- **요청 헤더** · 다른 출처의 `fetch()`에 브라우저가 `Origin` 자동 추가
- **응답 헤더** · `radio-cdn.gemiso.com`의 응답에서 확인 · CDN과 원본 서버 중 설정 위치 미확인

```mermaid
sequenceDiagram
    participant B as 브라우저 (localhost)
    participant C as 모디오 CDN
    participant A as 모디오 스트림 API
    B->>C: manifest.json 요청
    C-->>B: 200 · 허용 출처 radio.gemiso.com
    Note over B: 출처 불일치 · JSON 읽기 차단
    B->>A: 재생 주소 요청
    A-->>B: 403 Forbidden
```

- **채널 목록** · 브라우저에 `200 OK` 응답 도착 · 출처 불일치로 JavaScript의 JSON 읽기 차단
- **Chrome 오류 표시** · `net::ERR_FAILED 200 (OK)` · `fetch()`의 `TypeError` · 다음 채널 JSON 요청 중단
- **직접 조회 조건** · 이 요청의 허용 출처 값이 `http://localhost:5173`이면 브라우저의 CORS 검사 통과
- **재생 주소** · 로컬 `Origin` 포함 시 `403` · `Origin` 없는 일반 GET은 `302 Location` 반환. [모디오 재생 주소 응답 예시](../../SBS_POWERFM_PLAYBACK_FLOW.md#3-스트림-주소-요청)

## 해결안

**Vite 개발 서버 경로** · `/local/channels`와 `/local/stream` · `configureServer` 미들웨어. [샘플 실행 방법](../readme.md) · [Vite 개발 서버 문서](https://vite.dev/guide/api-plugin.html#configureserver)

### 채널 목록의 요청과 응답

1. **브라우저 → 로컬 서버** · `fetch("/local/channels")`로 `http://localhost:5173/local/channels` 요청 · 페이지와 같은 출처
2. **로컬 서버 → 모디오 CDN** · 별도 HTTP 요청으로 `manifest.json` 조회 · `channels` 필드의 파일명으로 채널 JSON 조회
3. **로컬 서버 → 브라우저** · 채널 JSON 반환 · 같은 출처 응답을 JavaScript에서 읽기

| 요청 주체 | CORS 동작 |
| --- | --- |
| 브라우저 | 다른 출처의 응답을 JavaScript에 전달하기 전에 허용 출처 확인. [WHATWG Fetch 표준](https://fetch.spec.whatwg.org/#cors-check) |
| 로컬 서버의 Node.js | 내장 `fetch`의 Undici는 기본적으로 CORS 검사 생략 · `200 OK` JSON 본문 읽기 가능. [Undici 문서](https://github.com/nodejs/undici#cors) |

### 재생 주소 조회와 오디오 수신

```mermaid
sequenceDiagram
    participant B as Safari
    participant V as Vite / Node.js
    participant A as 모디오 스트림 API
    participant S as SBS 스트리밍
    B->>V: GET /local/stream?channelId=KGA-CH-0007
    V->>A: 채널 ID로 스트림 요청
    A-->>V: 302 · Location에 재생 URL
    V-->>B: 200 · 재생 URL을 담은 JSON
    B->>S: audio 요소로 HLS 요청
    S-->>B: 재생목록과 오디오 세그먼트
```

- **서버의 재생 주소 조회** · `redirect: "manual"`로 `302 Location` 읽기 · 토큰 쿼리 유지 · 화면과 로그에서 토큰 제외
- **브라우저의 수동 리디렉션** · `opaqueredirect` 응답이면 `status: 0` · `Location: null`. [WHATWG Fetch 표준](https://fetch.spec.whatwg.org/#concept-filtered-response-opaque-redirect)

## 검증 결과

| 검증 대상 | 2026년 11월 30일 실측 |
| --- | --- |
| 모디오 직접 `fetch()` | Safari·Chrome에서 채널 목록과 재생 주소 조회 실패 · `no-cors` 요청도 `TypeError` |
| 같은 출처의 `/local/channels` | 임시 Python 서버로 검증 · CDN 매니페스트와 채널 JSON 각각 `200` · Safari에서 `KGA-CH-0007` 확인 |
| Vite 샘플 | Safari에서 채널 11개 · SBS 파워FM `302 Location` · 음소거 상태로 라이브 재생 확인 |
| Safari 기본 `<audio>` | 모디오 API 주소를 직접 지정 · HLS 재생 약 19초 진행 · 음소거 상태 |
| SBS 스트리밍 | HLS 재생목록과 오디오 세그먼트 `200` · FFmpeg 디코딩 성공 |

**구현 범위** · Vite 로컬 API · 별도 HTML 파일은 직접 요청과 기본 재생 실험용

## 브라우저 재현

- **직접 요청 실패** · 아래 명령 실행 후 `http://localhost:5173/fetch_failure.html` 접속. [fetch 실패 예제](test/fetch_failure.html)
- **SBS 한 채널 재생** · Safari에서 파일을 열고 재생 버튼 선택. [Safari 재생 테스트](test/index.html)

```sh
python3 -m http.server 5173 --bind 127.0.0.1 \
  --directory reference/modio-typescript-app/docs/test
```
