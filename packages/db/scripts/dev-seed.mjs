#!/usr/bin/env node
/**
 * Yerel örnek veri — Neon hesabı olmadan arayüzü gerçek veriyle açmak için.
 *
 * Çalışan yerel Postgres'e (scripts/dev-db-server.mjs) bağlanır, `public` şemasını sıfırlar,
 * migration'ları sırayla uygular ve örnek anime, bölüm, kullanıcı, kütüphane, izleme
 * ilerlemesi, XP ve yorum satırlarını yazar.
 *
 * Kullanım:  DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres \
 *            node scripts/dev-seed.mjs
 *
 * UYARI: şemayı siler. Yalnızca yerel geliştirme içindir.
 */
import { randomUUID, scrypt } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import pg from "pg";

const here = dirname(fileURLToPath(import.meta.url));
const connectionString = process.env.DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5433/postgres";
const scryptAsync = promisify(scrypt);

/** Better Auth ile aynı biçim: `salt:hex` (N=16384, r=16, p=1, dkLen=64). */
async function hashPassword(password) {
  const salt = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("hex");
  const key = await scryptAsync(password.normalize("NFKC"), salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 });
  return `${salt}:${key.toString("hex")}`;
}

const journal = JSON.parse(readFileSync(resolve(here, "../drizzle/meta/_journal.json"), "utf8"));

async function main() {
  const client = new pg.Client({ connectionString });
  await client.connect();
  console.log("[seed] veritabanı hazır");

  await client.query("drop schema if exists public cascade; create schema public;");
  await client.query("drop schema if exists drizzle cascade;");

  for (const entry of journal.entries) {
    const sql = readFileSync(resolve(here, `../drizzle/${entry.tag}.sql`), "utf8");
    for (const statement of sql.split("--> statement-breakpoint").map((part) => part.trim()).filter(Boolean)) {
      await client.query(statement);
    }
  }
  console.log(`[seed] ${journal.entries.length} migration uygulandı`);

  const passwordHash = await hashPassword("Demo1234!");

  await client.query(`
    insert into anime
      (anilist_id, slug, display_title, title_romaji, title_english, title_native, synopsis, synopsis_tr,
       cover_url, cover_color, format, status, episodes, duration_min, season, season_year, start_date,
       average_score, popularity, trending, genres, studios, is_adult)
    values
      (16498, 'attack-on-titan-16498', 'Attack on Titan', 'Shingeki no Kyojin', 'Attack on Titan', '進撃の巨人',
       'Humanity fights for survival behind giant walls against man-eating titans.',
       'İnsanlık, dev duvarların arkasında insan yiyen devlere karşı hayatta kalma savaşı verir. Duvarların ötesine geçmek isteyen Eren, yeminini tutmak için her şeyi göze alır.',
       '/seed/poster-1.jpg', '#3f2f26', 'TV', 'FINISHED', 12, 24, 'SPRING', 2013, '2013-04-07',
       85, 320000, 48, array['Action','Drama','Fantasy'], '[{"name":"Wit Studio"}]'::jsonb, false),
      (5114, 'fullmetal-alchemist-brotherhood-5114', 'Fullmetal Alchemist: Brotherhood', 'Hagane no Renkinjutsushi: Fullmetal Alchemist', 'Fullmetal Alchemist: Brotherhood', '鋼の錬金術師',
       'Two brothers search for the philosopher''s stone after a failed alchemy ritual.',
       'Başarısız bir simya denemesinden sonra bedenlerini kaybeden iki kardeş, kaybettiklerini geri almak için Felsefe Taşı''nın izini sürer. Her adım onları ülkenin en büyük sırrına yaklaştırır.',
       '/seed/poster-2.jpg', '#6b4a2f', 'TV', 'FINISHED', 64, 24, 'SPRING', 2009, '2009-04-05',
       91, 410000, 31, array['Action','Adventure','Drama','Fantasy'], '[{"name":"Bones"}]'::jsonb, false),
      (21, 'one-piece-21', 'One Piece', 'One Piece', 'One Piece', 'ワンピース',
       'A young pirate sails to find the legendary treasure One Piece.',
       'Korsan Kral olmak isteyen Luffy, efsanevi hazine One Piece''in peşinde tayfasını toplar. Her ada yeni bir dost ve yeni bir tehlike getirir.',
       '/seed/poster-3.jpg', '#2f5e7a', 'TV', 'RELEASING', 24, 24, 'FALL', 1999, '1999-10-20',
       88, 500000, 77, array['Action','Adventure','Comedy','Fantasy'], '[{"name":"Toei Animation"}]'::jsonb, false);
  `);

  const animes = (await client.query("select id, slug from anime order by id")).rows;
  const [aot, fmab, op] = animes;

  await client.query(
    `insert into episode_media (anime_id, episode, still_url, title, overview, season_number)
     values
       ($1, 1, '/seed/still-1.jpg', 'Duvarların Ötesi', 'Eren ve arkadaşları duvarların ardındaki dünyayı ilk kez görür.', 1),
       ($1, 2, '/seed/still-1.jpg', 'İlk Görev', 'Keşif kıtası ekibi, ilk gerçek sınavıyla yüzleşir.', 1),
       ($1, 3, '/seed/still-1.jpg', 'Kırılan Duvar', 'Bir gece yarısı duvarın kuzey kapısında bir şeyler değişir.', 1),
       ($1, 4, '/seed/still-1.jpg', 'Sisin İçinde', 'Geri çekilme emri gelir; ekip sisin içinde yolunu arar.', 1),
       ($2, 1, '/seed/still-1.jpg', 'Simya ve Yasak', 'Kardeşler simyanın yasak sınırını bir kez daha hatırlar.', 1),
       ($2, 2, '/seed/still-1.jpg', 'İlk Taş', 'İlk ipucu onları dar bir sokakta bulunan eski bir dükkâna götürür.', 1)`,
    [aot.id, fmab.id],
  );

  const users = [
    { id: "seed-user-demo", name: "Demo İzleyici", email: "demo@serialanime.dev", username: "demo", birthDate: "1998-04-12", image: "/avatars/61.png", bio: "Geceleri bölüm, gündüzleri liste düzenler." },
    { id: "seed-user-kira", name: "Kira Aydın", email: "kira@serialanime.dev", username: "kira", birthDate: "1995-09-03", image: "/avatars/62.webp", bio: "Klasik shonen ve sessiz film." },
    { id: "seed-user-mert", name: "Mert Yalçın", email: "mert@serialanime.dev", username: "mert", birthDate: "2001-01-27", image: "/avatars/137080.webp", bio: "Sezonluk takipçi." },
  ];

  for (const item of users) {
    await client.query(
      `insert into "user" (id, name, email, email_verified, username, display_username, birth_date, bio, image, onboarding_completed, genre_preferences_at, wrapped_public)
       values ($1, $2, $3, true, $4, $4, $5, $6, $7, true, now(), $8)`,
      [item.id, item.name, item.email, item.username, item.birthDate, item.bio, item.image, item.id === "seed-user-demo"],
    );
  }

  await client.query(
    `insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $2, $3)`,
    [randomUUID(), "seed-user-demo", passwordHash],
  );

  await client.query(
    `insert into library_entries (user_id, anime_id, status, episodes_watched, rating_half_steps, liked, saved, showcase_position, started_at, completed_at)
     values
       ('seed-user-demo', $1, 'watching', 3, 9, true, true, 1, now() - interval '9 days', null),
       ('seed-user-demo', $2, 'completed', 64, 10, true, false, 2, now() - interval '40 days', now() - interval '12 days'),
       ('seed-user-demo', $3, 'planned', 0, null, false, true, 3, null, null)`,
    [aot.id, fmab.id, op.id],
  );

  await client.query(
    `insert into watch_progress (user_id, anime_id, episode_number, position_sec, duration_sec, completed, updated_at)
     values
       ('seed-user-demo', $1, 1, 1440, 1440, true, now() - interval '8 days'),
       ('seed-user-demo', $1, 2, 1440, 1440, true, now() - interval '7 days'),
       ('seed-user-demo', $1, 3, 610, 1440, false, now() - interval '1 day'),
       ('seed-user-demo', $2, 1, 1440, 1440, true, now() - interval '5 days'),
       ('seed-user-demo', $2, 2, 1440, 1440, true, now() - interval '5 days')`,
    [aot.id, fmab.id],
  );

  await client.query(
    `insert into xp_events (user_id, amount, source, idempotency_key, created_at)
     values
       ('seed-user-demo', 50, 'episode_watched', 'seed:xp:1', now() - interval '8 days'),
       ('seed-user-demo', 50, 'episode_watched', 'seed:xp:2', now() - interval '7 days'),
       ('seed-user-demo', 80, 'quest:daily', 'seed:xp:3', now() - interval '5 days'),
       ('seed-user-demo', 60, 'post_created', 'seed:xp:4', now() - interval '3 days'),
       ('seed-user-demo', 50, 'episode_watched', 'seed:xp:5', now() - interval '1 day')`,
  );

  await client.query(
    `insert into comments (id, anime_id, episode_number, user_id, depth, body, created_at)
     values
       ($1, $2, null, 'seed-user-kira', 0, 'İlk bölümdeki tempoyu çok sevdim; müzikler hâlâ aklımda.', now() - interval '3 days'),
       ($3, $2, null, 'seed-user-mert', 0, 'Listeye ekledim, bu hafta başlıyorum.', now() - interval '2 days')`,
    [randomUUID(), aot.id, randomUUID()],
  );

  const counts = await client.query(
    "select (select count(*) from anime)::int anime, (select count(*) from episode_media)::int episodes, (select count(*) from \"user\")::int users, (select count(*) from watch_progress)::int progress",
  );
  console.log("[seed] hazır:", counts.rows[0]);
  await client.end();
}

main().catch((error) => {
  console.error("[seed] BAŞARISIZ:", error?.message ?? error);
  process.exit(1);
});
