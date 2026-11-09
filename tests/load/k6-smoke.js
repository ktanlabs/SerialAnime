// Yük/duman testi (k6). Kurulum: https://k6.io  —  Çalıştırma:  k6 run -e SITE_URL=https://siteadresin.com tests/load/k6-smoke.js
// Yalnızca herkese açık sayfaları ve arama uç noktasını yoklar; veri yazmaz. Üretimde düşük yükle başla (ör. 10 sanal kullanıcı).
import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "30s", target: 10 },
    { duration: "1m", target: 10 },
    { duration: "15s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<1500"],
  },
};

const BASE = (__ENV.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const QUERIES = ["naruto", "attack", "one piece", "bleach", "frieren"];

export default function () {
  for (const path of ["/", "/anime", "/takvim", "/blog"]) {
    const response = http.get(`${BASE}${path}`);
    check(response, { [`${path} 200`]: (r) => r.status === 200 });
    sleep(1);
  }
  const query = QUERIES[Math.floor(Math.random() * QUERIES.length)];
  const search = http.get(`${BASE}/api/search?q=${encodeURIComponent(query)}`);
  check(search, { "arama 200 ya da 429": (r) => r.status === 200 || r.status === 429 });
  sleep(1);
}
