import type { Channel, ChannelList, Epg, NowPlaying, StreamAddress } from "../modio-contract";
import type { ModioClient } from "./modio-client";

export type LoadState<T> =
  | { readonly status: "idle" | "loading" }
  | { readonly status: "ready"; readonly value: T }
  | { readonly status: "error"; readonly errorMessage: string };

interface RadioState {
  readonly catalog: LoadState<ChannelList>;
  readonly selectedItem: Channel | null;
  readonly stream: LoadState<StreamAddress>;
  readonly epg: LoadState<Epg>;
  readonly nowPlaying: LoadState<NowPlaying>;
}

const defaultChannelId = "KGA-CH-0007";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "요청 실패";
}

async function loadResource<T>(
  signal: AbortSignal, request: () => Promise<T>, publish: (value: LoadState<T>) => void,
) {
  try {
    const value = await request();
    if (!signal.aborted) publish({ status: "ready", value });
  } catch (error) {
    if (!signal.aborted) publish({ status: "error", errorMessage: errorMessage(error) });
  }
}

export function createRadioStore(client: ModioClient) {
  let state: RadioState = {
    catalog: { status: "idle" },
    selectedItem: null,
    stream: { status: "idle" },
    epg: { status: "idle" },
    nowPlaying: { status: "idle" },
  };
  let streamRequest: AbortController | undefined;
  let epgRequest: AbortController | undefined;
  let trackRequest: AbortController | undefined;
  const listeners = new Set<() => void>();

  function update(changes: Partial<RadioState>) {
    state = { ...state, ...changes };
    listeners.forEach((listener) => listener());
  }

  function cancelSelectionRequests() {
    streamRequest?.abort();
    epgRequest?.abort();
    trackRequest?.abort();
    streamRequest = undefined;
    epgRequest = undefined;
    trackRequest = undefined;
  }

  async function loadEpg() {
    const channel = state.selectedItem;
    if (!channel || epgRequest) return;

    const controller = new AbortController();
    epgRequest = controller;
    update({ epg: { status: "loading" } });
    await loadResource(
      controller.signal,
      () => client.getEpg(channel.channelId, controller.signal),
      (epg) => update({ epg }),
    );
    if (epgRequest === controller) epgRequest = undefined;
  }

  async function loadNowPlaying() {
    const channel = state.selectedItem;
    if (!channel?.nowPlayingProvided || trackRequest) return;

    const controller = new AbortController();
    trackRequest = controller;
    if (state.nowPlaying.status === "idle") update({ nowPlaying: { status: "loading" } });
    await loadResource(
      controller.signal,
      () => client.getNowPlaying(channel.channelId, controller.signal),
      (nowPlaying) => update({ nowPlaying }),
    );
    if (trackRequest === controller) trackRequest = undefined;
  }

  async function loadChannels() {
    if (state.catalog.status === "loading") return;

    cancelSelectionRequests();
    update({
      catalog: { status: "loading" },
      selectedItem: null,
      stream: { status: "idle" },
      epg: { status: "idle" },
      nowPlaying: { status: "idle" },
    });
    try {
      const value = await client.getChannels();
      const defaultChannel = value.items.find((channel) => channel.channelId === defaultChannelId);
      update({
        catalog: { status: "ready", value },
        selectedItem: defaultChannel ?? value.items[0] ?? null,
      });
      void loadEpg();
      void loadNowPlaying();
    } catch (error) {
      update({ catalog: { status: "error", errorMessage: errorMessage(error) } });
    }
  }

  function selectChannel(channelId: string) {
    if (state.catalog.status !== "ready") return;

    const items = state.catalog.value.items;
    const selectedItem = items.find((channel) => channel.channelId === channelId);
    if (!selectedItem || selectedItem.channelId === state.selectedItem?.channelId) return;

    cancelSelectionRequests();
    update({
      selectedItem,
      stream: { status: "idle" },
      epg: { status: "idle" },
      nowPlaying: { status: "idle" },
    });
    void loadEpg();
    void loadNowPlaying();
  }

  async function resolvePlayback() {
    if (!state.selectedItem || streamRequest) return;

    const { channelId } = state.selectedItem;
    const controller = new AbortController();
    streamRequest = controller;
    update({ stream: { status: "loading" } });
    await loadResource(
      controller.signal,
      () => client.getStreamUrl(channelId, controller.signal),
      (stream) => update({ stream }),
    );
    if (streamRequest === controller) streamRequest = undefined;
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    loadChannels,
    selectChannel,
    resolvePlayback,
    loadEpg,
    loadNowPlaying,
  };
}
