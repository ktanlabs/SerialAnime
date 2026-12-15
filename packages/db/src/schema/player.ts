import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { anime } from "./catalog";

/** Çözücünün (weeb-cli) döndürdüğü doğrudan oynatılabilir adres. */
export interface PlayerCachedSource {
  url: string;
  type: "hls" | "file";
  server: string | null;
  quality: string | null;
  /** Kaynak sunucunun beklediği Referer (bazı hoster'lar zorunlu tutuyor). */
  referer?: string | null;
  /** Türkçe kaynak yokken yabancı dilli yedekten gelen kaynak. Altyazı oynatıcıdan açılır. */
  foreign?: boolean;
}

/**
 * Oynatıcı akış önbelleği.
 *
 * Sağlayıcı adresleri imzalıdır ve saatler içinde ölür; bu yüzden sunucuda sürekli çalışan bir
 * köprü yerine GitHub Actions istek üzerine çözer ve sonucu buraya yazar. `expires_at` geçmişse
 * satır yok sayılır ve yeni çözümleme istenir.
 */
export const playerStreamCache = pgTable(
  "player_stream_cache",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    /** Çözümlemeyi yapan sağlayıcı (animecix, aniworld...). */
    provider: text("provider").notNull(),
    sources: jsonb("sources").$type<PlayerCachedSource[]>().notNull().default(sql`'[]'::jsonb`),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("player_stream_cache_episode_idx").on(table.animeId, table.episodeNumber)],
);

/**
 * Bir sağlayıcıdaki bölümün kalıcı adresi.
 *
 * `player_stream_cache` yalnızca imzalı akış adresini (saatler içinde ölür) saklar. Arama ve eşleştirme
 * ise sağlayıcı sayfalarının adresine bağlıdır ve aylarca değişmez. Bu tablo o adresi 30 gün tutar:
 * sonraki çözümleme arama adımını (en yavaş adım) tamamen atlar, doğrudan bölüm sayfasından kaynak üretir.
 */
export interface ProviderEpisodeMatch {
  /** Sağlayıcı adı (ör. "animecix"). */
  provider: string;
  /** Sağlayıcıdaki anime kimliği (weeb-cli detay çağrısının anahtarı). */
  animeId: string;
  /** weeb-cli'nin bölüm kimliği; kaynak çözümlemesi bununla yapılır. */
  episodeId: string | null;
  /** Sağlayıcıdaki anime/bölüm sayfasının adresi. */
  pageUrl: string | null;
  title?: string | null;
  /** Başlık eşleşme puanı (0-1). */
  score?: number;
}

export const providerEpisode = pgTable(
  "provider_episodes",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    /** Eşleşen sağlayıcı sayfaları; sıra öncelik sırasıdır. */
    matches: jsonb("matches").$type<ProviderEpisodeMatch[]>().notNull().default(sql`'[]'::jsonb`),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }).notNull().defaultNow(),
    /** 30 günlük eşleşme ömrü; dolunca bölüm yeniden aranır. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("provider_episodes_episode_idx").on(table.animeId, table.episodeNumber)],
);

/**
 * Anime düzeyinde sağlayıcı eşleşmesi (L1).
 *
 * `provider_episodes` bölüm başına adres tutar; bu tablo anime başına tek satır tutar. Böylece bir
 * dizinin HİÇ görülmemiş bölümü de arama adımını atlar. Bölüm kimliği burada yoktur: çözücü
 * sağlayıcının detay sayfasından bölümü kendi bulur.
 */
export const providerMatch = pgTable("provider_matches", {
  animeId: integer("anime_id")
    .primaryKey()
    .references(() => anime.id, { onDelete: "cascade" }),
  matches: jsonb("matches").$type<ProviderEpisodeMatch[]>().notNull().default(sql`'[]'::jsonb`),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }).notNull().defaultNow(),
  /** 30 gün; dolunca anime yeniden aranır. */
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/**
 * Sağlayıcı ayarı (Faz 11).
 *
 * Bir sağlayıcı bozulduğunda kod değiştirmeden kapatılır; sırası buradan değişir. Kayıt yoksa
 * varsayılan sıra ve "açık" durumu geçerlidir.
 */
export const playerProvider = pgTable("player_providers", {
  name: text("name").primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  /** Küçük sayı önce denenir. */
  priority: integer("priority").notNull().default(100),
  note: text("note"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/**
 * Sağlayıcı sağlığı (Faz 5 — devre kesici).
 *
 * `failures` ardışık başarısızlık sayısıdır; başarı gelince sıfırlanır. Bir sağlayıcı üst üste
 * düştüğünde kısa süreliğine atlanır: ölü siteye harcanan saniyeler geri kazanılır.
 */
export const providerHealth = pgTable("provider_health", {
  name: text("name").primaryKey(),
  successes: integer("successes").notNull().default(0),
  failures: integer("failures").notNull().default(0),
  lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
  lastFailureAt: timestamp("last_failure_at", { withTimezone: true }),
  lastDurationMs: integer("last_duration_ms"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/**
 * Çözümleme ölçümü (Faz 0).
 *
 * Her açılışta hangi katmandan yanıt verildiğini ve ne kadar sürdüğünü tek satırda tutar. Amaç tahmin
 * değil ölçüm: hangi adımın (arama, detay, kaynak, yoklama) ne kadar sürdüğü bu tablodan okunur.
 * Yazma hatası oynatmayı asla etkilemez (çağıran taraf ateşle-unut ile yazar).
 */
export const playerResolveMetric = pgTable(
  "player_resolve_metrics",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    animeId: integer("anime_id"),
    episodeNumber: integer("episode_number"),
    /** "web" (site isteği) ya da "worker" (GitHub Actions çözücüsü). */
    source: text("source").notNull(),
    /** ready | no_source | pending | blocked | unconfigured | error */
    outcome: text("outcome").notNull(),
    /** l3 (imzalı akış) | l2 (saklanmış bölüm adresi) | l1 (anime eşleşmesi) | cold (tam arama) */
    cacheLayer: text("cache_layer"),
    durationMs: integer("duration_ms").notNull().default(0),
    /** Çözücünün aşama süreleri (ms): boot, search, sources, total... */
    stages: jsonb("stages").$type<Record<string, number> | null>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("player_resolve_metrics_created_idx").on(table.createdAt)],
);
