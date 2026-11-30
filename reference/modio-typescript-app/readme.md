# 모디오 TypeScript 샘플

Safari에서 모디오 채널 목록, 스트림 API의 `302 Location`, 방송사 HLS 직접 재생을 확인하는 로컬 샘플

## 실행

Node.js 22.12 이상인 22.x 또는 24.x 사용. 이 폴더에서 다음 명령 실행

```sh
npm ci
npm run dev
```

Safari에서 `http://localhost:5173` 접속 → SBS 파워FM 기본 선택 확인 → **재생 주소 조회** → 오디오 재생 버튼 선택

**CDN 원본 JSON**에서 파일명 선택 → `manifest.json`과 채널 JSON 내용 확인

**프로그램 편성표** · 한국 시간 기준 현재·다음 방송과 오늘 편성 · 제공 시 이미지·진행자·장르·설명

**선곡표** · 모디오가 제공하는 최근 곡 전체 · 제목·아티스트·앨범·선곡 시각 · 탭이 보이는 동안 30초마다 갱신

## 요청 흐름

| 브라우저 요청 | Vite의 역할 |
| --- | --- |
| `GET /local/channels` | CDN 매니페스트와 채널 JSON 조회 |
| `GET /local/stream?channelId=KGA-CH-0007` | 모디오의 `302 Location`을 읽어 토큰 포함 재생 URL 반환 |
| `GET /local/epg?channelId=KGA-CH-0007` | 오늘·내일 EPG와 프로그램 목록을 `programId`로 연결 |
| `GET /local/now-playing?channelId=KGA-CH-0007` | `now-playing/{channelId}.json`의 `recentTracks` 조회 |

Safari의 `<audio>`가 방송사 HLS에 직접 연결. 재생 주소 응답은 `Cache-Control: no-store` 적용

`npm run build`로 TypeScript 검사와 정적 번들 생성. 로컬 API는 `npm run dev`에서 제공

[C4 구성도](docs/modio_typescript_app_c4.drawio) · [CORS 검증 기록](docs/modio_cors_issue.md)
