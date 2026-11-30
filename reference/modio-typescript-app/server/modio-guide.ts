import type { Epg, EpgDay, EpgProgram, EpgSourceStatus } from "../modio-contract.ts";
import type { NowPlaying, Track } from "../modio-contract.ts";
import { seoulDate } from "../seoul-time.ts";
import { fetchCdnJson, isRecord, ModioError } from "./modio.ts";

const dayMs = 24 * 60 * 60 * 1000;
type RecordData = Record<string, unknown>;

interface OptionalSource {
  readonly status: EpgSourceStatus;
  readonly data: unknown;
}

function optionalText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function programImage(value: unknown): string | null {
  const address = optionalText(value);
  const url = address ? URL.parse(address) : null;
  return url?.protocol === "https:" && !url.username && !url.password ? url.href : null;
}

function epgFilename(index: unknown, channelId: string, date: string): string | null {
  const paths = isRecord(index) ? index[channelId] : undefined;
  const path = isRecord(paths) ? paths[date] : undefined;
  const prefix = `epg/${channelId}/${date}`;
  if (typeof path !== "string" || !path.startsWith(prefix)) return null;
  return /^(?:\.[a-zA-Z0-9_-]+)*\.json$/.test(path.slice(prefix.length)) ? path : null;
}

async function readOptionalSource(path: string | null, label: string): Promise<OptionalSource> {
  if (!path) return { status: "unavailable", data: null };
  try {
    const { data } = await fetchCdnJson(path, label);
    return { status: "ready", data };
  } catch {
    return { status: "error", data: null };
  }
}

function readProgramIndex(data: unknown): Map<string, RecordData> {
  const programs = new Map<string, RecordData>();
  if (!Array.isArray(data)) return programs;

  for (const program of data) {
    if (isRecord(program) && typeof program.programId === "string") {
      programs.set(program.programId, program);
    }
  }
  return programs;
}

function parseProgram(value: unknown, programIndex: ReadonlyMap<string, RecordData>) {
  if (!isRecord(value)) return null;
  const startAt = optionalText(value.startAt);
  const endAt = optionalText(value.endAt);
  const programId = optionalText(value.programId);
  const info = programId ? programIndex.get(programId) : undefined;
  const title = optionalText(value.scheduleTitle)
    ?? optionalText(value.programTitle)
    ?? optionalText(info?.programTitle);
  if (!title || !startAt || !endAt || !(Date.parse(startAt) < Date.parse(endAt))) return null;

  const program: EpgProgram = {
    title,
    startAt,
    endAt,
    programId,
    host: optionalText(value.hostNames) ?? optionalText(info?.hostNames),
    description: optionalText(info?.description),
    genre: optionalText(info?.sourceGenreName),
    imageUrl: programImage(info?.imageUrl),
  };
  return program;
}

function readEpgDay(
  date: string,
  channelId: string,
  source: OptionalSource,
  programIndex: ReadonlyMap<string, RecordData>,
): EpgDay {
  if (source.status !== "ready") return { date, status: source.status, programs: [] };

  const { data } = source;
  if (!isRecord(data) || data.channelId !== channelId || data.serviceDate !== date) {
    return { date, status: "error", programs: [] };
  }
  if (!Array.isArray(data.blocks)) return { date, status: "error", programs: [] };

  const programs = data.blocks
    .map((block) => parseProgram(block, programIndex))
    .filter((program) => program !== null)
    .sort((left, right) => Date.parse(left.startAt) - Date.parse(right.startAt));
  const status = data.blocks.length && !programs.length ? "error" : "ready";
  return { date, status, programs };
}

export async function fetchEpg(channelId: string, now = new Date()): Promise<Epg> {
  const today = seoulDate(now);
  const tomorrow = seoulDate(new Date(now.getTime() + dayMs));
  const { data: manifest } = await fetchCdnJson("manifest.json", "EPG 매니페스트");
  if (!isRecord(manifest)) throw new ModioError("EPG 매니페스트 형식 오류");

  const todayFile = epgFilename(manifest.epg, channelId, today);
  const tomorrowFile = epgFilename(manifest.epg, channelId, tomorrow);
  const programFile = optionalText(manifest.programs) ?? "";
  const hasPrograms = (todayFile || tomorrowFile)
    && /^programs(?:\.[a-zA-Z0-9_-]+)*\.json$/.test(programFile);

  const [todaySource, tomorrowSource, programSource] = await Promise.all([
    readOptionalSource(todayFile, "오늘 EPG"),
    readOptionalSource(tomorrowFile, "내일 EPG"),
    readOptionalSource(hasPrograms ? programFile : null, "프로그램 목록"),
  ]);
  const programs = readProgramIndex(programSource.data);
  const invalidProgramList = programSource.status === "ready" && !Array.isArray(programSource.data);
  const programCatalogStatus = invalidProgramList ? "error" : programSource.status;

  return {
    today: readEpgDay(today, channelId, todaySource, programs),
    tomorrow: readEpgDay(tomorrow, channelId, tomorrowSource, programs),
    programCatalogStatus,
  };
}

function parseTrack(value: unknown): Track | null {
  if (!isRecord(value)) return null;
  const title = optionalText(value.songTitle);
  const playedAt = optionalText(value.playedAt);
  if (!title || !playedAt || !Number.isFinite(Date.parse(playedAt))) return null;

  return {
    title,
    playedAt,
    artist: optionalText(value.artistName),
    album: optionalText(value.albumTitle),
  };
}

export async function fetchNowPlaying(channelId: string): Promise<NowPlaying> {
  const path = `now-playing/${encodeURIComponent(channelId)}.json`;
  const { data } = await fetchCdnJson(path, "CDN 선곡 정보");
  if (!isRecord(data) || data.channelId !== channelId || typeof data.provided !== "boolean") {
    throw new ModioError("선곡 JSON 형식 오류");
  }
  if (!data.provided) return { provided: false, tracks: [] };
  if (!Array.isArray(data.recentTracks)) throw new ModioError("선곡 목록 배열 형식 오류");

  const tracks = data.recentTracks
    .map(parseTrack)
    .filter((track) => track !== null)
    .sort((left, right) => Date.parse(right.playedAt) - Date.parse(left.playedAt));
  return { provided: true, tracks };
}
