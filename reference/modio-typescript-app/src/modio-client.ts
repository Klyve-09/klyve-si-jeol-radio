import type { ChannelList, Epg, NowPlaying, StreamAddress } from "../modio-contract";

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal });
  if (!response.ok) {
    const error: { message?: string } | null = await response.json().catch(() => null);
    const detail = typeof error?.message === "string" ? ` · ${error.message}` : "";
    throw new Error(`Vite HTTP ${response.status}${detail}`);
  }
  return response.json() as Promise<T>;
}

export function createModioClient() {
  return {
    getChannels: () => request<ChannelList>("/local/channels"),
    getEpg(channelId: string, signal: AbortSignal) {
      const query = new URLSearchParams({ channelId });
      return request<Epg>(`/local/epg?${query}`, signal);
    },
    getNowPlaying(channelId: string, signal: AbortSignal) {
      const query = new URLSearchParams({ channelId });
      return request<NowPlaying>(`/local/now-playing?${query}`, signal);
    },
    getStreamUrl(channelId: string, signal: AbortSignal) {
      const query = new URLSearchParams({ channelId });
      return request<StreamAddress>(`/local/stream?${query}`, signal);
    },
  };
}

export type ModioClient = ReturnType<typeof createModioClient>;
