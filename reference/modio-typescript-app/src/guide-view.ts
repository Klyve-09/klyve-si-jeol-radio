import type { Epg, EpgDay, EpgProgram, NowPlaying } from "../modio-contract.ts";
import { seoulDate } from "../seoul-time.ts";
import type { LoadState } from "./radio-store.ts";

const timeFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function seoulTime(value: string) {
  return timeFormatter.format(new Date(value));
}

function programTime(program: EpgProgram) {
  return `${seoulTime(program.startAt)}–${seoulTime(program.endAt)}`;
}

export function programsAt(epg: Epg, now: number) {
  const ordered = [...epg.today.programs, ...epg.tomorrow.programs]
    .sort((left, right) => Date.parse(left.startAt) - Date.parse(right.startAt));
  const timeline: EpgProgram[] = [];
  for (const program of ordered) {
    const last = timeline.at(-1);
    const consecutive = last && last.programId && last.programId === program.programId
      && last.title === program.title && Date.parse(last.endAt) === Date.parse(program.startAt);
    if (consecutive) {
      timeline[timeline.length - 1] = { ...last, endAt: program.endAt };
    } else {
      timeline.push(program);
    }
  }

  const active = timeline.filter((program) =>
    Date.parse(program.startAt) <= now && now < Date.parse(program.endAt));
  return {
    current: active.at(-1),
    next: timeline.find((program) => Date.parse(program.startAt) > now),
  };
}

function renderProgram(slot: HTMLElement, program: EpgProgram | undefined, fallback: string) {
  const title = slot.querySelector<HTMLElement>("[data-title]")!;
  const detail = slot.querySelector<HTMLElement>("[data-detail]")!;
  const description = slot.querySelector<HTMLElement>("[data-description]")!;
  title.textContent = program?.title ?? fallback;
  detail.textContent = program
    ? [programTime(program), program.host, program.genre].filter(Boolean).join(" · ")
    : "";
  const programDescription = program?.description;
  description.textContent = programDescription !== program?.title ? programDescription ?? "" : "";
  description.hidden = !description.textContent;
}

function listItem(time: string, datetime: string, title: string, metadata: string) {
  const item = document.createElement("li");
  const stamp = document.createElement("time");
  stamp.dateTime = datetime;
  stamp.textContent = time;
  const text = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = title;
  text.append(name);
  if (metadata) {
    const detail = document.createElement("p");
    detail.className = "guide-meta";
    detail.textContent = metadata;
    text.append(detail);
  }
  item.append(stamp, text);
  return item;
}

function pendingMessage(state: LoadState<unknown>, label: string) {
  if (state.status === "error") return state.errorMessage;
  if (state.status === "loading") return `${label} 조회 중`;
  return "대기";
}

export function createGuideView() {
  const epgRequest = document.querySelector<HTMLElement>("#epg-request-status")!;
  const trackRequest = document.querySelector<HTMLElement>("#track-request-status")!;
  const epgMessage = document.querySelector<HTMLElement>("#epg-message")!;
  const programWindow = document.querySelector<HTMLElement>("#program-window")!;
  const currentProgram = document.querySelector<HTMLElement>("#current-program")!;
  const nextProgram = document.querySelector<HTMLElement>("#next-program")!;
  const image = document.querySelector<HTMLImageElement>("#program-image")!;
  const todayEpg = document.querySelector<HTMLDetailsElement>("#today-epg")!;
  const todayPrograms = document.querySelector<HTMLOListElement>("#today-programs")!;
  const tracksMessage = document.querySelector<HTMLElement>("#tracks-message")!;
  const trackList = document.querySelector<HTMLOListElement>("#track-list")!;
  let shownDay: EpgDay | undefined;
  let shownTracks: NowPlaying | undefined;

  image.addEventListener("error", () => { image.hidden = true; });

  function setImage(program: EpgProgram | undefined) {
    const url = program?.imageUrl ?? null;
    if (image.getAttribute("src") === url) return;
    image.hidden = !url;
    if (url) {
      image.alt = `${program?.title ?? "프로그램"} 이미지`;
      image.src = url;
    } else {
      image.removeAttribute("src");
    }
  }

  function renderToday(day: EpgDay | undefined) {
    todayEpg.hidden = !day?.programs.length;
    if (shownDay === day) return;
    shownDay = day;
    todayPrograms.replaceChildren(...(day?.programs ?? []).map((program) => listItem(
      programTime(program), program.startAt, program.title, program.host ?? "",
    )));
  }

  function renderEpg(state: LoadState<Epg>, now: Date) {
    if (state.status !== "ready") {
      const message = pendingMessage(state, "편성표");
      epgRequest.textContent = message;
      epgMessage.textContent = message;
      programWindow.hidden = true;
      setImage(undefined);
      renderToday(undefined);
      return;
    }

    const epg = state.value;
    const date = seoulDate(now);
    const today = [epg.today, epg.tomorrow].find((day) => day.date === date);
    const summary = today?.status === "ready" ? `오늘 ${today.programs.length}편` : "오늘 편성 미확인";
    const details = epg.programCatalogStatus === "ready" ? "" : " · 프로그램 상세 미확인";
    epgRequest.textContent = `Vite 200 · ${summary}${details}`;
    epgMessage.textContent = `${date} · 한국 시간 · ${summary}`;

    const { current, next } = programsAt(epg, now.getTime());
    programWindow.hidden = !current && !next;
    renderProgram(currentProgram, current, "현재 편성 정보 없음");
    renderProgram(nextProgram, next, "다음 편성 정보 없음");
    setImage(current);
    renderToday(today);
  }

  function renderTracks(state: LoadState<NowPlaying>, provided: boolean | undefined) {
    const data = state.status === "ready" ? state.value : undefined;
    if (!data) {
      const message = provided === false ? "이 채널의 선곡표 미제공" : pendingMessage(state, "선곡표");
      trackRequest.textContent = message;
      tracksMessage.textContent = message;
      trackList.hidden = true;
      shownTracks = undefined;
      trackList.replaceChildren();
      return;
    }

    const summary = data.provided ? `${data.tracks.length}곡` : "선곡표 미제공";
    trackRequest.textContent = `Vite 200 · ${summary}`;
    tracksMessage.textContent = data.tracks.length ? "최근 선곡 · 한국 시간" : "공개된 선곡 내역 없음";
    if (!data.provided) tracksMessage.textContent = "이 채널의 선곡표 미제공";
    trackList.hidden = !data.tracks.length;
    if (shownTracks === data) return;
    shownTracks = data;
    const entries = data.tracks.map((track) => {
      const time = `${seoulDate(new Date(track.playedAt)).slice(5)} ${seoulTime(track.playedAt)}`;
      const metadata = [track.artist, track.album].filter(Boolean).join(" · ");
      return listItem(time, track.playedAt, track.title, metadata);
    });
    trackList.replaceChildren(...entries);
  }

  return { renderEpg, renderTracks };
}
