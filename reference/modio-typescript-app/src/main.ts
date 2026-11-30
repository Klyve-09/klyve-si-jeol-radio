import type { Channel, JsonSourceFile } from "../modio-contract";
import { seoulDate } from "../seoul-time";
import { createGuideView } from "./guide-view";
import { createModioClient } from "./modio-client";
import { createAudioPlayer } from "./player";
import { createRadioStore } from "./radio-store";
import "./style.css";

const channelSelect = document.querySelector<HTMLSelectElement>("#channel")!;
const channelId = document.querySelector<HTMLElement>("#channel-id")!;
const loadButton = document.querySelector<HTMLButtonElement>("#reload-channels")!;
const streamButton = document.querySelector<HTMLButtonElement>("#resolve-stream")!;
const catalogStatus = document.querySelector<HTMLElement>("#catalog-status")!;
const streamStatus = document.querySelector<HTMLElement>("#stream-status")!;
const mediaStatus = document.querySelector<HTMLElement>("#media-status")!;
const audio = document.querySelector<HTMLAudioElement>("#audio")!;
const sourceJson = document.querySelector<HTMLElement>("#source-json")!;
const sourceFiles = document.querySelector<HTMLElement>("#source-files")!;

const store = createRadioStore(createModioClient());
const player = createAudioPlayer(audio, (message) => { mediaStatus.textContent = message; });
const guideView = createGuideView();
const emptyItems: readonly Channel[] = [];
let displayedItems: readonly Channel[] | undefined;
let displayedSourceFiles: readonly JsonSourceFile[] | undefined;

function renderChannelOptions(items: readonly Channel[]) {
  if (displayedItems === items) return;

  const options = items.map(({ name, frequency, channelId }) => {
    const label = frequency ? `${name} · ${frequency}` : name;
    return new Option(label, channelId);
  });
  channelSelect.replaceChildren(...options);
  displayedItems = items;
}

function renderSourceFiles(files: readonly JsonSourceFile[] | undefined) {
  if (displayedSourceFiles === files) return;

  displayedSourceFiles = files;
  sourceJson.hidden = !files?.length;
  const disclosures = (files ?? []).map(({ filename, data }) => {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = filename;

    const preview = document.createElement("pre");
    preview.tabIndex = 0;
    preview.textContent = JSON.stringify(data, null, 2) ?? "";
    details.append(summary, preview);
    return details;
  });
  sourceFiles.replaceChildren(...disclosures);
}

function renderCatalog() {
  const { catalog, selectedItem } = store.getSnapshot();
  const items = catalog.status === "ready" ? catalog.value.items : emptyItems;
  renderChannelOptions(items);
  renderSourceFiles(catalog.status === "ready" ? catalog.value.sourceFiles : undefined);
  channelSelect.disabled = items.length === 0;
  channelSelect.value = selectedItem?.channelId ?? "";
  channelId.textContent = selectedItem?.channelId ?? "—";
  loadButton.hidden = catalog.status !== "error" && !(catalog.status === "ready" && !items.length);

  switch (catalog.status) {
    case "loading":
      catalogStatus.textContent = "채널 목록 조회 중";
      break;
    case "error":
      catalogStatus.textContent = catalog.errorMessage;
      break;
    case "ready": {
      const { manifestStatus, catalogStatus: upstreamStatus } = catalog.value;
      const statuses = `Vite 200 · CDN ${manifestStatus} / ${upstreamStatus}`;
      catalogStatus.textContent = `${statuses} · ${items.length}개`;
      break;
    }
    default:
      catalogStatus.textContent = "대기";
  }
}

function renderStream() {
  const { selectedItem, stream } = store.getSnapshot();
  streamButton.disabled = !selectedItem || stream.status === "loading";
  player.setSource(stream.status === "ready" ? stream.value.url : null);

  switch (stream.status) {
    case "loading":
      streamStatus.textContent = "재생 주소 조회 중";
      break;
    case "error":
      streamStatus.textContent = stream.errorMessage;
      break;
    case "ready": {
      const statuses = `Vite 200 · 모디오 ${stream.value.redirectStatus}`;
      streamStatus.textContent = `${statuses} · Location 확인`;
      break;
    }
    default:
      streamStatus.textContent = "대기";
  }
}

function render() {
  renderCatalog();
  renderStream();
  const { epg, nowPlaying, selectedItem } = store.getSnapshot();
  guideView.renderEpg(epg, new Date());
  guideView.renderTracks(nowPlaying, selectedItem?.nowPlayingProvided);
}

function refreshGuide() {
  if (document.hidden) return;

  const now = new Date();
  const { epg } = store.getSnapshot();
  if (epg.status === "ready" && epg.value.today.date !== seoulDate(now)) {
    void store.loadEpg();
  } else {
    guideView.renderEpg(epg, now);
  }
  void store.loadNowPlaying();
}

channelSelect.addEventListener("change", () => store.selectChannel(channelSelect.value));
loadButton.addEventListener("click", () => { void store.loadChannels(); });
streamButton.addEventListener("click", () => { void store.resolvePlayback(); });
document.addEventListener("visibilitychange", refreshGuide);
const guideTimer = window.setInterval(refreshGuide, 30_000);
const unsubscribe = store.subscribe(render);
import.meta.hot?.dispose(() => {
  window.clearInterval(guideTimer);
  document.removeEventListener("visibilitychange", refreshGuide);
  unsubscribe();
});
render();
void store.loadChannels();
