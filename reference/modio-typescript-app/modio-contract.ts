export interface Channel {
  readonly channelId: string;
  readonly name: string;
  readonly frequency: string | null;
  readonly nowPlayingProvided: boolean;
}

export interface ChannelList {
  readonly items: readonly Channel[];
  readonly manifestStatus: number;
  readonly catalogStatus: number;
  readonly sourceFiles: readonly JsonSourceFile[];
}

export interface JsonSourceFile {
  readonly filename: string;
  readonly data: unknown;
}

export interface StreamAddress {
  readonly url: string;
  readonly redirectStatus: number;
}

export interface EpgProgram {
  readonly programId: string | null;
  readonly title: string;
  readonly startAt: string;
  readonly endAt: string;
  readonly host: string | null;
  readonly description: string | null;
  readonly genre: string | null;
  readonly imageUrl: string | null;
}

export type EpgSourceStatus = "ready" | "unavailable" | "error";

export interface EpgDay {
  readonly date: string;
  readonly status: EpgSourceStatus;
  readonly programs: readonly EpgProgram[];
}

export interface Epg {
  readonly today: EpgDay;
  readonly tomorrow: EpgDay;
  readonly programCatalogStatus: EpgSourceStatus;
}

export interface Track {
  readonly title: string;
  readonly artist: string | null;
  readonly album: string | null;
  readonly playedAt: string;
}

export interface NowPlaying {
  readonly provided: boolean;
  readonly tracks: readonly Track[];
}

export function isChannelId(value: unknown): value is string {
  return typeof value === "string" && /^KGA-CH-[0-9]{4,8}$/.test(value);
}
