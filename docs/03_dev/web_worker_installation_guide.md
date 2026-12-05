# 웹·Worker 설치 가이드

- macOS 로컬 개발에 **Node.js 24 LTS**와 함께 제공되는 `npm` 사용
- 저장소 루트에 `web/`과 `worker/` 배치
- 같은 주소에서 웹은 `/`, 공통 API는 `/api/v1/*`로 제공. [프로젝트 아키텍처 규칙](../../AGENTS.md#36-web과-worker)

## 1. Node.js 24 설치

Homebrew에서 `node@24` 설치 후 현재 터미널의 `PATH` 앞에 설치 경로 추가. [Homebrew `node@24`](https://formulae.brew.sh/formula/node@24)

```sh
brew install node@24
export PATH="$(brew --prefix node@24)/bin:$PATH"
command -v node
node --version
npm --version
```

- `command -v node`에서 Homebrew의 `node@24` 경로 확인
- `node --version`에서 `v24.x.x` 확인
- 새 zsh 터미널에도 적용하려면 `export PATH=...` 줄을 `~/.zshrc`에 추가
- Codex 셸에서 ChatGPT 앱 내부의 `node`가 조회되면 위 `export` 명령을 해당 셸에서 실행

## 2. 프로젝트 생성과 의존성 설치

`web/`과 `worker/`를 처음 생성할 때 저장소 루트에서 실행. [Vite 프로젝트 생성](https://vite.dev/guide/#scaffolding-your-first-vite-project) · [Cloudflare Worker 생성](https://developers.cloudflare.com/workers/get-started/guide/#1-create-a-new-worker-project)

```sh
npm create vite@latest web -- --template react-ts --no-interactive
npm --prefix web install

npm create cloudflare@latest -- worker \
  --type=hello-world --lang=ts --no-git --no-deploy --no-agents
```

- Cloudflare 생성 도구가 `worker/`에 Worker용 의존성과 Wrangler 설치
- Wrangler는 Node.js에서 실행. [Wrangler 실행 환경](https://developers.cloudflare.com/workers/wrangler/install-and-update/#install-wrangler)
- Worker 코드는 Cloudflare의 `workerd`에서 실행
- 두 모듈의 `package-lock.json`을 함께 버전 관리

기존 모듈을 체크아웃한 환경에서는 잠금 파일 기준으로 설치.

```sh
npm --prefix web ci
npm --prefix worker ci
```

## 3. 폴더 구조

### 저장소 최상위

향후 모듈을 포함한 목표 구조. `web/`과 `worker/`는 KMP·Android·iOS·Desktop 모듈과 같은 루트 깊이에 배치. [프로젝트 모듈 구조](../../AGENTS.md#3-프로젝트-모듈-구조)

```text
klyve-si-jeol-radio/
├── settings.gradle.kts
├── build.gradle.kts
├── gradlew
├── gradlew.bat
├── gradle/                 # Gradle Wrapper 설정과 빌드 구성
├── shared/                 # KMP 공통 모델과 Repository 계약
├── androidApp/             # Android 앱 진입점과 DI 조립
├── feature/                # Android 기능 모듈
│   ├── core/
│   │   ├── data/
│   │   └── ui/
│   ├── main/
│   ├── playback/
│   ├── info/
│   └── settings/
├── iosApp/                 # SwiftUI 앱과 Xcode 프로젝트
├── desktopApp/             # Compose Multiplatform JVM 앱
├── web/                    # React 앱과 Vite 빌드
├── worker/                 # Cloudflare Worker와 Wrangler 설정
├── docs/
└── reference/
    └── modio-typescript-app/
```

- `settings.gradle.kts`에 `:shared`, `:androidApp`, `:desktopApp`과 Android `:feature:*` 모듈 등록
- `iosApp/`은 Xcode에서 빌드하고, Swift Export는 루트의 Gradle Wrapper로 연동
- `web/`과 `worker/`는 각자의 `package.json`과 잠금 파일로 npm 의존성 관리

### 웹과 Worker 내부

- 각 모듈의 `src/` 바로 아래에 역할별 폴더 배치
- Android 기능 모듈은 `feature/`, 웹 화면은 `web/src/features/`에 배치

```text
klyve-si-jeol-radio/
├── web/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.ts
│   ├── src/
│   │   ├── main.tsx        # Repository와 스토어 조립
│   │   ├── api/            # 공통 API 클라이언트와 Repository
│   │   ├── store/          # 사용자 입력과 화면 상태 처리
│   │   └── features/       # 채널 목록·편성표·재생 화면
│   └── dist/               # Worker가 제공할 Vite 빌드 결과
└── worker/
    ├── package.json
    ├── package-lock.json
    ├── wrangler.jsonc       # Worker 진입점·Static Assets·KV·Cron 설정
    └── src/
        ├── index.ts         # HTTP 요청과 예약 실행 진입점
        ├── api/             # /api/v1 라우팅과 JSON 응답
        ├── catalog/         # 채널 카탈로그 JSON
        ├── sources/         # 방송사 재생 주소·편성표 조회
        └── jobs/            # Cron 편성표 수집과 KV 저장
```

웹 스토어는 React의 `useSyncExternalStore`로 구독. [웹 스토어 구현 예제](platform_implementation_guide.md#웹-스토어)

## 4. 같은 주소에서 웹과 Worker 실행

- `worker/wrangler.jsonc`의 최상위에 `assets` 항목 추가. [Cloudflare Static Assets 설정](https://developers.cloudflare.com/workers/static-assets/binding/)
- `../web/dist`의 파일을 웹 정적 파일로 제공
- `/api/v1/*` 요청은 Worker에서 먼저 처리

```jsonc
{
  "assets": {
    "directory": "../web/dist",
    "run_worker_first": ["/api/v1/*"]
  }
}
```

- 저장소 루트에서 웹 빌드 후 Worker 개발 서버 실행
- 웹 빌드에 TypeScript 타입 검사 포함. [Vite 타입 검사](https://vite.dev/guide/features#transpile-only)

```sh
npm --prefix web run build
npm --prefix worker run dev
```

기본 포트 `8787`. 별도 터미널에서 웹과 Worker 응답 확인.

```sh
curl -i http://localhost:8787/
curl -i http://localhost:8787/api/v1/channels
```

- `/`에서 빌드된 웹 HTML 확인
- 생성 직후 `/api/v1/channels`에서 Worker 템플릿 응답 확인
- API 구현 후 `/api/v1/channels`에서 `200`과 `application/json` 응답 확인
- 지원 채널의 재생 주소를 조회한 후 브라우저에서 방송사 HTTPS 스트림 직접 재생 확인. [공통 API 계약](../02_api/kmp_radio_server_architecture.md#공통-api) · [플랫폼별 재생](../02_api/kmp_radio_server_architecture.md#플랫폼별-재생)

## 5. Cloudflare 계정 연결과 첫 배포

### Wrangler 로그인과 배포 대상

Cloudflare 대시보드의 **컴퓨트 → Workers 및 Pages → 계정 세부 정보**에서 배포 계정과 `workers.dev` 하위 도메인 확인. [Cloudflare `workers.dev` 설정](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#configure-workersdev)

저장소 루트에서 아래 명령 실행. [Wrangler 로그인](https://developers.cloudflare.com/workers/wrangler/commands/general/#login) · [계정 확인](https://developers.cloudflare.com/workers/wrangler/commands/general/#whoami)

```sh
(
  cd worker && npx wrangler login && npx wrangler whoami
)
```

- 브라우저 인증에 대시보드와 같은 계정 사용
- `whoami`의 계정 ID를 대시보드 값과 대조
- 접근 가능한 계정이 여러 개면 `CLOUDFLARE_ACCOUNT_ID`에 배포 계정 ID 지정. [Wrangler 설정](https://developers.cloudflare.com/workers/wrangler/configuration/#inheritable-keys)

공개 `workers.dev` 주소로 첫 스모크 테스트를 진행할 경우 `worker/wrangler.jsonc`에 Worker 이름과 `workers_dev` 지정. 생성된 `main`, `compatibility_date`와 [Static Assets 설정](#4-같은-주소에서-웹과-worker-실행)도 같은 파일에 배치.

```jsonc
{
  "name": "klyve-radio",
  "workers_dev": true
}
```

### Workers KV와 Cron 연결

- KV 기능 배포 전 대시보드의 **스토리지 및 데이터베이스 → Workers KV**에서 네임스페이스 생성. [Cloudflare KV 설정](https://developers.cloudflare.com/kv/get-started/)
- `EPG_CACHE`는 편성표, `RADIO_CACHE`는 재사용 가능한 재생 주소에 사용
- 코드에서 사용하는 바인딩을 `worker/wrangler.jsonc`에 등록
- 예시의 자리표시자를 생성한 네임스페이스 ID로 교체

```jsonc
{
  "kv_namespaces": [
    { "binding": "EPG_CACHE", "id": "<EPG_CACHE_NAMESPACE_ID>" },
    { "binding": "RADIO_CACHE", "id": "<RADIO_CACHE_NAMESPACE_ID>" }
  ]
}
```

- 로컬 검증에는 Wrangler의 로컬 KV 사용. [로컬 데이터](https://developers.cloudflare.com/workers/local-development/local-data/)
- 편성표 수집을 `scheduled()`에 연결한 뒤 `triggers.crons`에 일정 추가. [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- Cron 일정은 UTC, 수집 날짜는 `Asia/Seoul` 기준. [편성표 수집과 조회](../02_api/kmp_radio_server_architecture.md#편성표-수집과-조회)

### 배포와 대시보드 확인

웹 빌드 후 `--dry-run`으로 Worker 번들과 Static Assets 경로 확인.

```sh
npm --prefix web run build
npm --prefix worker run deploy -- --dry-run
```

확인 후 저장소 루트에서 배포. [Wrangler 배포](https://developers.cloudflare.com/workers/get-started/guide/#4-deploy-your-project)

```sh
npm --prefix worker run deploy
```

- 첫 배포 후 **Workers 및 Pages** 목록에서 `name`으로 지정한 Worker 확인
- 배포 출력에 나온 HTTPS 주소에서 `/`와 `/api/v1/channels` 응답 확인
- 동일 채널의 재생 주소를 조회하고 방송사 HTTPS 스트림 재생 확인. [첫 배포 검증](../04_ops/release_and_operations.md#첫-배포-검증)
- GitHub나 GitLab 푸시로 자동 배포할 경우 Workers Builds 연결. [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
