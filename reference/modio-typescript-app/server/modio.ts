import { isChannelId } from "../modio-contract.ts";
import type { Channel, ChannelList, StreamAddress } from "../modio-contract.ts";

const catalogBase = new URL("https://radio-cdn.gemiso.com/static/");
const streamBase = new URL("https://radio-api.gemiso.com/api/v1/channels/");
const timeoutMs = 10_000;

export class ModioError extends Error {}

async function fetchModio(url: URL, stage: string, redirect: RequestRedirect): Promise<Response> {
  try {
    return await fetch(url, { redirect, signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new ModioError(`${stage} 요청 실패`);
  }
}

export async function fetchCdnJson(path: string, stage: string) {
  const response = await fetchModio(new URL(path, catalogBase), stage, "error");
  if (!response.ok) {
    await response.body?.cancel();
    throw new ModioError(`${stage} HTTP ${response.status}`);
  }

  try {
    const data: unknown = await response.json();
    return { data, status: response.status };
  } catch {
    throw new ModioError(`${stage} JSON 읽기 실패`);
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseChannel(value: unknown): Channel {
  if (!isRecord(value) || !isChannelId(value.channelId) || typeof value.name !== "string") {
    throw new ModioError("채널 JSON의 필드 형식 오류");
  }

  return {
    channelId: value.channelId,
    name: value.name,
    frequency: typeof value.frequency === "string" ? value.frequency : null,
    nowPlayingProvided: value.nowPlayingProvided === true,
  };
}

export async function fetchChannels(): Promise<ChannelList> {
  const manifestFilename = "manifest.json";
  const manifest = await fetchCdnJson(manifestFilename, "CDN 매니페스트");
  const filename = isRecord(manifest.data) ? manifest.data.channels : undefined;
  if (typeof filename !== "string" || !/^channels(?:\.[a-zA-Z0-9_-]+)*\.json$/.test(filename)) {
    throw new ModioError("매니페스트에 유효한 채널 JSON 파일명 없음");
  }

  const catalog = await fetchCdnJson(filename, "CDN 채널 JSON");
  if (!Array.isArray(catalog.data)) {
    throw new ModioError("채널 JSON 배열 형식 오류");
  }

  return {
    items: catalog.data.map(parseChannel),
    manifestStatus: manifest.status,
    catalogStatus: catalog.status,
    sourceFiles: [
      { filename: manifestFilename, data: manifest.data },
      { filename, data: catalog.data },
    ],
  };
}

export async function resolveStreamUrl(channelId: string): Promise<StreamAddress> {
  const endpoint = new URL(`${encodeURIComponent(channelId)}/stream`, streamBase);
  const response = await fetchModio(endpoint, "모디오 스트림 API", "manual");
  const location = response.headers.get("location");
  await response.body?.cancel();

  if (response.status !== 302 || !location) {
    const detail = `모디오 스트림 API HTTP ${response.status}`;
    throw new ModioError(`${detail} · Location 확인 실패`);
  }

  const url = URL.parse(location, endpoint);
  if (!url || url.protocol !== "https:" || url.username || url.password) {
    throw new ModioError("유효한 HTTPS 재생 주소 없음");
  }

  return { url: url.href, redirectStatus: response.status };
}
