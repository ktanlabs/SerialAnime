/**
 * L1 (hızlı API) katmanının ölçümü.
 *
 * Uygulamanın kullandığı aynı modülü (`apps/web/lib/player/fast-source`) çağırır: başlık arama,
 * anime detayı ve oynatılabilir MP4 adresinin bulunması. Sonra adrese `Range` isteği atıp ilk
 * baytın gelme süresini ölçer — oynatıcının ilk kareyi göstermek için beklediği süre budur.
 *
 *   node --conditions=react-server --import tsx scripts/player/measure-fast.mts
 *
 * Not: tam uçtan uca (veritabanı + tarayıcı) ölçüm DATABASE_URL ister; bu betik yalnızca kaynak
 * katmanını ölçer.
 */

import { resolveFastEpisode } from "../../apps/web/lib/player/fast-source";

interface Sample {
  title: string;
  titles: string[];
  episode: number;
}

const SAMPLES: Sample[] = [
  { title: "Frieren", titles: ["Frieren: Beyond Journey's End", "Sousou no Frieren"], episode: 1 },
  { title: "Jujutsu Kaisen", titles: ["Jujutsu Kaisen"], episode: 3 },
  { title: "Solo Leveling", titles: ["Solo Leveling"], episode: 5 },
  { title: "Dandadan", titles: ["Dandadan"], episode: 2 },
  { title: "One Piece", titles: ["One Piece"], episode: 1100 },
];

/** Oynatıcı için gereken ilk parça: moov başta olduğu için 128 KB yeterli. */
const FIRST_CHUNK_BYTES = 128 * 1024;

async function timeFirstByte(url: string): Promise<{ ms: number; status: number; bytes: number }> {
  const started = performance.now();
  const response = await fetch(url, {
    headers: { range: `bytes=0-${FIRST_CHUNK_BYTES - 1}`, "user-agent": "Mozilla/5.0" },
    cache: "no-store",
  });
  const ms = performance.now() - started;
  const buffer = await response.arrayBuffer();
  return { ms, status: response.status, bytes: buffer.byteLength };
}

async function main(): Promise<void> {
  const rows: string[] = [];
  let resolved = 0;

  for (const sample of SAMPLES) {
    const started = performance.now();
    const fast = await resolveFastEpisode({ titles: sample.titles, episode: sample.episode }).catch(() => null);
    const lookupMs = performance.now() - started;

    if (!fast) {
      rows.push(`${sample.title} — bölüm ${sample.episode}: kaynak yok (${lookupMs.toFixed(0)} ms)`);
      continue;
    }

    const source = fast.sources[0];
    if (!source) {
      rows.push(`${sample.title} — kaynak listesi boş`);
      continue;
    }
    resolved += 1;
    const first = await timeFirstByte(source.url);
    rows.push(
      `${sample.title} — bölüm ${sample.episode}: ` +
        `arama+detay ${lookupMs.toFixed(0)} ms · ilk bayt ${first.ms.toFixed(0)} ms · ` +
        `${first.status} · ${Math.round(first.bytes / 1024)} KB · ${source.url.slice(0, 64)}…`,
    );
  }

  console.log(rows.join("\n"));
  console.log(`\nçözülen: ${resolved}/${SAMPLES.length}`);
}

await main();
