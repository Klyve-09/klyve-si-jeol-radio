# 모디오 APK 분석

- 앱 버전 `1.0.1` · 패키지 `com.radio.kaudioplatform`
- 검증 시각 2026-11-27 15:09 KST

## 디컴파일

- `base.apk`의 DEX 4개를 JADX로 변환. Java 파일 10,597개 생성, 변환 오류 151건. [Java 결과](decompiled/base/sources/) · [JADX 로그](decompiled/jadx-base.log)
- React Native Hermes v98 번들을 분석용 의사 코드와 어셈블리로 변환. [의사 코드](decompiled/hermes/index.android.pseudo.js) · [어셈블리](decompiled/hermes/index.android.hasm)
- 분할 APK에서 한국어·영어·xxhdpi 리소스와 ARM64 `.so` 15개 추출. [분할 APK 추출 결과](decompiled/splits/)

## 채널 목록과 재생 경로

- 휴대폰 WebView와 차량용 코드가 CDN 매니페스트의 `channels` 필드를 읽어 채널 JSON 로드. 차량용 목록과 편성표는 기기에 저장. [WebView 코드](decompiled/hermes/index.android.pseudo.js#L205060) · [CDN 매니페스트](https://radio-cdn.gemiso.com/static/manifest.json) · [검증 당시 채널 JSON](https://radio-cdn.gemiso.com/static/channels.c1ef077a5266.json)
- 채널 선택 → `GET https://radio-api.gemiso.com/api/v1/channels/{ID}/stream` → HTTP 302 → 방송사 HLS 재생목록. 휴대폰은 `CarMedia.playerPlay()`를 거쳐 `RadioEngine` 호출. 차량도 같은 엔진 사용. [재생 엔진 코드](decompiled/base/sources/com/gemiso/radio/car/RadioEngine.java#L531)
- `RadioEngine`에서 최종 주소를 ExoPlayer에 전달. `.m3u8` 주소는 HLS로 지정. 만료 시각이 있는 주소는 만료 전 갱신. [ExoPlayer 연결 코드](decompiled/base/sources/com/gemiso/radio/car/RadioEngine.java#L605)

## 서버 구성과 재생 흐름도

| 구성 | 주소 | 역할 |
|---|---|---|
| 웹 프론트엔드 | `radio.gemiso.com` | 휴대폰 WebView에 채널 선택·재생 화면 제공 |
| 정적 데이터 CDN | `radio-cdn.gemiso.com/static` | 매니페스트, 채널 목록, 방송사 정보, 편성표 제공 |
| 스트림 주소 API | `radio-api.gemiso.com/api/v1` | 채널별 스트림 주소를 HTTP 302 `Location`으로 반환 |
| 방송사 스트리밍 서버 | KBS·MBC·SBS·EBS·CBS 도메인 | HLS 재생목록과 오디오 세그먼트를 기기에 직접 전달 |

```mermaid
sequenceDiagram
    participant App as 모디오 Android 앱
    participant CDN as Gemiso 정적 CDN
    participant API as Gemiso 스트림 API
    participant Media as 방송사 스트리밍 서버

    App->>CDN: 매니페스트 및 채널 JSON 요청
    CDN-->>App: 채널 ID와 표시 정보
    App->>API: GET /channels/{ID}/stream
    API-->>App: HTTP 302 Location
    App->>Media: HLS 재생목록 및 오디오 세그먼트 요청
    Media-->>App: 라이브 오디오 세그먼트
    Note over App: ExoPlayer 디코딩 및 재생
```

- 주소에서 만료 시각을 읽을 수 있는 경우 만료 약 60초 전 스트림 API 재호출. [갱신 코드](decompiled/base/sources/com/gemiso/radio/car/StreamUrl.java#L87)
- 확인 범위는 공개 주소와 요청 경로. 내부 서버 대수, 데이터베이스, 방송사 주소 조회 방식 미확인

## 11개 채널 검증

전 채널 방송사 재생목록 HTTP 200. 채널별 HLS 세그먼트 2개, 총 22개 수신 및 FFmpeg 디코딩 성공. 각 API에서 직접 5초 분량의 오디오 신호 확인. 모든 채널 스테레오.

| 채널 | ID | 방송사 리디렉션 주소 | 오디오 | 세그먼트 2개 |
|---|---|---|---|---:|
| KBS 1라디오 | `KGA-CH-0001` | `1radio.gscdn.kbs.co.kr/1radio_192_4.m3u8` | AAC-LC · 48 kHz | 8.00초 |
| KBS 2라디오 | `KGA-CH-0002` | `2radio.gscdn.kbs.co.kr/2radio_192_3.m3u8` | AAC-LC · 48 kHz | 8.00초 |
| KBS 클래식FM | `KGA-CH-0003` | `1fm.gscdn.kbs.co.kr/1fm_192_2.m3u8` | AAC-LC · 48 kHz | 8.00초 |
| MBC 표준FM | `KGA-CH-0004` | `sfmunified.imbc.com/sfm/_definst_/sfm.stream/playlist.m3u8` | HE-AAC · 44.1 kHz | 5.99초 |
| MBC FM4U | `KGA-CH-0005` | `mfmunified.imbc.com/mfm/_definst_/mfm.stream/playlist.m3u8` | HE-AAC · 44.1 kHz | 5.99초 |
| SBS 러브FM | `KGA-CH-0006` | `radiolive.sbs.co.kr/lovekradio/lovefm.stream/playlist.m3u8` | AAC-LC · 48 kHz | 19.97초 |
| SBS 파워FM | `KGA-CH-0007` | `radiolive.sbs.co.kr/powerkradio/powerfm.stream/playlist.m3u8` | AAC-LC · 48 kHz | 20.03초 |
| EBS FM | `KGA-CH-0008` | `liveotu.ebs.co.kr/fmradiokbaaod/kbaappaac/playlist.m3u8` | AAC-LC · 48 kHz | 8.00초 |
| CBS 표준FM | `KGA-CH-0009` | `u-aac.cbs.co.kr/cbs981_u/cbs981.stream/playlist.m3u8` | HE-AAC · 44.1 kHz | 5.99초 |
| CBS 음악FM 서울 | `KGA-CH-0010` | `u-aac.cbs.co.kr/cbs939_u/cbs939.stream/playlist.m3u8` | HE-AAC · 44.1 kHz | 5.99초 |
| KBS 쿨FM | `KGA-CH-0012` | `2fm.gscdn.kbs.co.kr/2fm_192_3.m3u8` | AAC-LC · 48 kHz | 8.00초 |

- 표의 주소는 HTTPS 호스트와 경로만 표기. 서명·토큰 등 쿼리 값 생략
- 검증 범위는 테스트 시점의 스트림 수신과 소프트웨어 디코딩. Android 기기 출력·장시간 재생 미검증
