# 60년대 독일 진공관 라디오 실시간 오디오 DSP 파이프라인

승인 · 2026-12-03

## 배경

- 국내 라디오 스트리밍 앱 차별화로 60년대 독일 진공관 라디오(Saba·Grundig·Telefunken) 음색 재현 필요
- 짝수 배음 소프트 새추레이션·독일 라디오 톤 밸런스(`Speech`·`Jazz`·`Orchestra`)·전원 험/튜브 히스·예열 연출을 Android·iOS에서 일관된 음색으로 제공 필요
- [Rive UI 런타임 ADR](rive_ui_runtime_adr.md)의 매직아이·레벨 미터·물리 톤 키 인터랙티브 컴포넌트와 오디오 레벨·프리셋 상태를 연동 필요
- Android `AudioEffect` 기본 API는 커스텀 비선형 웨이브셰이핑 미지원. iOS `AVPlayer` + `MTAudioProcessingTap`은 주력 포맷인 HLS(`.m3u8`) 스트림 미지원
- `:shared`의 `com.android.kotlin.multiplatform.library`는 NDK·JNI 빌드를 지원하지 않음

## 결정

- **공통 DSP 코어** · 저장소 루트 `native/tube_dsp/`에 외부 의존성 없는 순수 C++17 코어(`.hpp`·`.cpp`) 배치. Android·iOS가 동일 소스를 컴파일해 음색 통일
- **신호 처리 체인** · 입력 게인·DC 오프셋 제거 → 비대칭 `tanh` 진공관 새추레이션(2x~4x 오버샘플링·DC 블로커) → 3~4단 Biquad IIR 톤 셰이핑 → 미세 전원 험(50/60Hz)·튜브 히스(-60~-65 dBFS) 믹싱 → 하드 바이패스 스위치·예열(1~2초) 페이드·RMS/피크 레벨 추출
- **실시간 스레드 안전** · 오디오 콜백 내부에서 메모리 할당·락·파일 I/O 금지. 파라미터 전달은 `std::atomic<float>`와 1차 스무딩 보간 사용
- **KMP 공유 계약** · `shared/commonMain`에는 톤 프리셋(`Original`·`Speech`·`Jazz`·`Orchestra`) 열거형과 불변 파라미터 계약 모델만 배치. DSP 실행 코드·NDK 연동 금지
- **Android 파이프라인** · `:feature:playback`(`com.android.library`)에서 CMake·NDK·JNI로 `native/tube_dsp/` 연동. Media3 `DefaultRenderersFactory`의 `DefaultAudioSink`에 커스텀 `BaseAudioProcessor` 등록
- **iOS 파이프라인 (단계적 도입)**
  - 1차 기반 재생 · `AVPlayer`로 HLS 재생 안정성·백그라운드 제어 우선 검증
  - 2차 진공관 DSP · HLS에서 미지원인 `MTAudioProcessingTap` 미사용. **FFmpeg(`libavformat`/`libavcodec`, LGPL 빌드) 또는 경량 HLS 파서 + `AudioToolbox` 디코딩 → `AVAudioEngine` → Objective-C++(`.mm`) C++ DSP** 경로를 PoC 후 확정
- **MVI·Rive 연동 경계** · 프리셋·바이패스·예열 상태 등 저빈도 상태는 MVI `State`·`Intent` 관리. 매직아이·레벨 미터용 고빈도 RMS/피크(초당 30~60회)는 MVI `State`와 분리된 전용 경량 스트림·콜백으로 Rive 래퍼에 전달
- **Desktop·웹** · 초기 C++ DSP 대상 제외. Desktop은 재생 엔진 확정 후 연동 검토, 웹은 추후 필요 시 Web Audio API 별도 검토

## 대안

- iOS에서 `AVPlayer` + `MTAudioProcessingTap` 사용 · 로컬/프로그레시브 파일 전용으로 HLS(`.m3u8`) 스트림에서 콜백 미동작
- Android `AudioEffect` / `DynamicsProcessing`만 사용 · 비대칭 짝수 배음 새추레이션·오버샘플링·iOS와 동일 음색 유지 불가
- `MobileVLCKit` 도입 · HLS 호환성 높으나 앱 용량 증가와 LGPL·네이티브 브리지 관리 부담 존재
- DSP 코드를 Kotlin·Swift로 각각 구현 · 두 플랫폼의 필터·새추레이션 튜닝 이원화 및 실시간 GC/할당 리스크 증가

## 영향 범위

- **Android** · `:feature:playback`에 NDK·CMake·JNI 설정 추가. Media3 `BaseAudioProcessor`로 HLS·MP3·AAC PCM 일괄 처리. API 28 기기에서 실시간 CPU·지연 검증 필요
- **iOS** · 1차는 기존 `AVPlayer` 유지. 2차 DSP 도입 시 `iosApp/Playback/`에 HLS 디먹서/디코더·`AVAudioEngine`·Objective-C++ 브리지 추가. FFmpeg 채택 시 LGPL 동적 프레임워크·라이선스 고지 준수 필요
- **Desktop·웹** · 초기 변경 없음
- **`:shared`** · 톤 프리셋·파라미터 계약 모델만 추가. NDK 의존성 없음

## 적용 계획

1. 1차 기반 구현 · 웹·Worker 공통 API와 Android `Media3`·iOS `AVPlayer` 기본 재생 검증 완료
2. `native/tube_dsp/` C++17 진공관 DSP 코어와 단위 테스트(주파수 응답·DC 오프셋·바이패스·락-프리 스무딩) 작성
3. Android `:feature:playback`에 CMake·JNI·`BaseAudioProcessor` 연결. API 28·최신 기기에서 음질·CPU·Rive 매직아이 연동 검증
4. iOS에서 FFmpeg(LGPL) vs 경량 HLS 파서 + `AudioToolbox` → `AVAudioEngine` PoC 비교 후 최종 디코더 확정 및 `native/tube_dsp/` 연결
5. `Original(Bypass)`·`Speech`·`Jazz`·`Orchestra` 프리셋과 예열 연출을 양 플랫폼 Rive 컴포넌트와 통합 검증

## 롤백 계획

- 실시간 지연·오디오 글리치·호환성 문제 발생 시 하드 바이패스로 원음 경로 즉시 전환
- Android는 `DefaultAudioSink`에서 커스텀 `AudioProcessor` 제거, iOS는 `AVPlayer` 단독 경로 유지로 복귀
- `:shared` 계약과 UI 셸은 재생 어댑터 경계 뒤에 있으므로 영향 최소화
