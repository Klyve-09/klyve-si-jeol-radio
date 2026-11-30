import type { ServerResponse } from "node:http";
import { defineConfig } from "vite";
import { isChannelId } from "./modio-contract.ts";
import { fetchChannels, ModioError, resolveStreamUrl } from "./server/modio.ts";
import { fetchEpg, fetchNowPlaying } from "./server/modio-guide.ts";

const channelRoutes = new Map<string, (channelId: string) => Promise<object>>([
  ["/local/stream", resolveStreamUrl],
  ["/local/epg", fetchEpg],
  ["/local/now-playing", fetchNowPlaying],
]);

function sendJson(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(body));
}

export default defineConfig({
  server: { host: "localhost", port: 5173, strictPort: true },
  plugins: [
    {
      name: "modio-local-api",
      configureServer(server) {
        server.middlewares.use(async (request, response, next) => {
          const [path, query = ""] = (request.url ?? "").split("?", 2);
          const handler = channelRoutes.get(path);
          if (path !== "/local/channels" && !handler) {
            next();
            return;
          }

          if (request.method !== "GET") {
            response.setHeader("Allow", "GET");
            sendJson(response, 405, { message: "GET 요청만 지원" });
            return;
          }

          try {
            if (!handler) {
              sendJson(response, 200, await fetchChannels());
              return;
            }

            const channelId = new URLSearchParams(query).get("channelId");
            if (!isChannelId(channelId)) {
              sendJson(response, 400, { message: "채널 ID 형식 오류" });
              return;
            }

            sendJson(response, 200, await handler(channelId));
          } catch (error) {
            const message = error instanceof ModioError
              ? error.message
              : "모디오 요청 처리 실패";
            sendJson(response, 502, { message });
          }
        });
      },
    },
  ],
});
