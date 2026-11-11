#!/usr/bin/env node
/**
 * weeb-cli REST sunucusunun önündeki ortak sır kapısı.
 *
 * weeb-cli'de kimlik doğrulama yok; bu küçük vekil `x-player-token` başlığını doğrulamadan
 * hiçbir isteği köprüye geçirmez. Böylece Codespaces gibi public porta açılan bir ortamda
 * köprü rastgele kişilerin arama motoru olmaz.
 *
 * Ortam değişkenleri:
 *   WEEB_PROXY_TOKEN  zorunlu — uygulama tarafındaki WEEB_API_TOKEN ile aynı olmalı
 *   WEEB_GATE_PORT    varsayılan 8081
 *   WEEB_UPSTREAM     varsayılan http://127.0.0.1:8080
 */

import http from "node:http";
import { timingSafeEqual } from "node:crypto";

const PORT = Number(process.env.WEEB_GATE_PORT ?? 8081);
const UPSTREAM = process.env.WEEB_UPSTREAM ?? "http://127.0.0.1:8080";
const TOKEN = (process.env.WEEB_PROXY_TOKEN ?? "").trim();

function sameSecret(given, expected) {
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

const server = http.createServer((request, response) => {
  if (!TOKEN) {
    json(response, 500, { success: false, error: "WEEB_PROXY_TOKEN tanımlı değil" });
    return;
  }

  const given = String(request.headers["x-player-token"] ?? "");
  if (!sameSecret(given, TOKEN)) {
    json(response, 403, { success: false, error: "forbidden" });
    return;
  }

  let target;
  try {
    target = new URL(request.url ?? "/", UPSTREAM);
  } catch {
    json(response, 400, { success: false, error: "invalid_path" });
    return;
  }

  const upstream = http.request(
    target,
    { method: request.method, headers: { ...request.headers, host: target.host } },
    (upstreamResponse) => {
      response.writeHead(upstreamResponse.statusCode ?? 502, upstreamResponse.headers);
      upstreamResponse.pipe(response);
    },
  );

  upstream.on("error", () => json(response, 502, { success: false, error: "upstream_unreachable" }));
  request.pipe(upstream);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[weeb-gate] :${PORT} -> ${UPSTREAM}`);
});
