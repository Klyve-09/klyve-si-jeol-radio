export function createAudioPlayer(audio: HTMLAudioElement, showStatus: (message: string) => void) {
  const supportsHls = Boolean(
    audio.canPlayType("application/vnd.apple.mpegurl") ||
      audio.canPlayType("application/x-mpegURL"),
  );
  let source: string | null = null;

  audio.addEventListener("playing", () => showStatus("라이브 재생 중"));
  audio.addEventListener("waiting", () => {
    if (source && !audio.paused) showStatus("방송 스트림 연결 중");
  });
  audio.addEventListener("pause", () => {
    if (source && audio.currentTime > 0) showStatus("일시 정지");
  });
  audio.addEventListener("error", () => {
    if (source) showStatus("재생 실패 · 재생 주소를 다시 조회해 주세요");
  });

  function setSource(url: string | null) {
    if (url === source) return;

    audio.pause();
    source = url;
    if (!url) {
      audio.removeAttribute("src");
      audio.load();
      audio.hidden = true;
      showStatus("재생 주소 조회 대기");
      return;
    }

    if (!supportsHls) {
      showStatus("기본 HLS 재생 미지원 · Safari에서 열어 주세요");
      return;
    }

    audio.src = url;
    audio.hidden = false;
    showStatus("오디오의 재생 버튼 선택");
  }

  return { setSource };
}
