# 모디오 SBS 파워FM 재생 흐름

- 채널 `SBS 파워FM` · ID `KGA-CH-0007` · 주파수 `FM 107.7`

## 1. 앱 화면 로드

모디오 Android 앱 실행 → WebView에서 `https://radio.gemiso.com` 열기 → 채널 목록과 재생 버튼 표시. [WebView 코드](decompiled/hermes/index.android.pseudo.js#L205060)

## 2. 채널 목록 조회

CDN의 `manifest.json` 조회 → `channels` 필드의 파일명 확인 → 채널 JSON에서 SBS 파워FM의 ID 확인. 검증 당시 파일 `channels.c1ef077a5266.json`. [CDN 매니페스트](https://radio-cdn.gemiso.com/static/manifest.json) · [채널 JSON](https://radio-cdn.gemiso.com/static/channels.c1ef077a5266.json)

## 3. 스트림 주소 요청

SBS 파워FM 재생 선택 → 아래 API에 `GET` 요청. [주소 생성 코드](decompiled/hermes/index.android.pseudo.js#L227934)

```text
https://radio-api.gemiso.com/api/v1/channels/KGA-CH-0007/stream
```

Gemiso의 `HTTP 302` 응답에 SBS 재생목록 주소와 토큰 포함. `EXAMPLE_TOKEN`은 설명용 값.

```http
HTTP/1.1 302 Found
Location: https://radiolive.sbs.co.kr/powerkradio/powerfm.stream/playlist.m3u8?token=EXAMPLE_TOKEN
```

## 4. 오디오 수신과 재생

`?token=...`까지 포함한 `Location` 주소 요청 → SBS 서버에서 HLS 재생목록(`.m3u8`) 수신 → ExoPlayer가 오디오 세그먼트를 순서대로 받아 재생. 라이브 재생 중 재생목록 갱신 및 새 세그먼트 수신. [ExoPlayer 연결 코드](decompiled/base/sources/com/gemiso/radio/car/RadioEngine.java#L605)

## 검증 결과

- 전체 주소로 재생목록 `HTTP 200`. 같은 주소에서 `?token=...` 제거 시 `HTTP 403 Forbidden`
- 실제 오디오 세그먼트 2개 수신 및 20.03초 디코딩 성공. AAC-LC · 48 kHz · 스테레오

[모디오 APK 전체 분석](MODIO_APK_ANALYSIS.md)
