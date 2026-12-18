// Cloudflare Workers özel giriş noktası: OpenNext'in fetch işleyicisini korur ve
// wrangler.jsonc'deki Cron Trigger'ları /api/cron/* uç noktalarına yönlendirir.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- .open-next/worker.js OpenNext derlemesinde üretilir, kaynak ağacında yoktur.
// @ts-ignore `.open-next/worker.js` derleme sırasında üretilir.
import { default as handler } from "./.open-next/worker.js";

type Env = {
  CRON_SECRET?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  BETTER_AUTH_URL?: string;
};

type ScheduledController = { cron: string; scheduledTime: number };
type ExecutionContext = { waitUntil(promise: Promise<unknown>): void; passThroughOnException(): void };

/** wrangler.jsonc `triggers.crons` ile birebir aynı ifadeler. */
const CRON_ROUTES: Record<string, string> = {
  "0 4 * * *": "/api/cron/sync-anilist",
  "0 17 * * *": "/api/cron/streak-reminder",
  "15 4 * * *": "/api/cron/account-deletions",
};

function siteOrigin(env: Env): string {
  const raw = env.NEXT_PUBLIC_SITE_URL ?? env.BETTER_AUTH_URL;
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      // Geçersiz adres: aşağıdaki varsayılana düş.
    }
  }
  return "https://serialanime.us.ci";
}

export default {
  fetch: handler.fetch,
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const route = CRON_ROUTES[controller.cron];
    if (!route) {
      console.warn(`[cron] bilinmeyen zamanlama: ${controller.cron}`);
      return;
    }
    if (!env.CRON_SECRET) {
      console.error(`[cron] CRON_SECRET çalışma zamanı değişkeni yok; ${route} çalıştırılmadı.`);
      return;
    }
    const request = new Request(`${siteOrigin(env)}${route}`, {
      headers: {
        authorization: `Bearer ${env.CRON_SECRET}`,
        "user-agent": "serialanime-cron/1.0",
      },
    });
    const response = await handler.fetch(request, env, ctx);
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`[cron] ${route} başarısız: ${response.status} ${body.slice(0, 300)}`);
    }
    console.log(`[cron] ${route} tamamlandı: ${response.status}`);
  },
};
