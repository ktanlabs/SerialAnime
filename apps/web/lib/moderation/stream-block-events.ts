/**
 * DMCA kararı ile \"Engellenen içerikler\" listesi arasındaki istemci olayı.
 *
 * İki bileşen ayrı veri çekiyor; kabul edilen talep yeni bir engel yazdığı, karşı bildirim de
 * engelleri kaldırdığı için liste kendiliğinden güncellenmeli. Sunucu tarafında bu olay yoktur:
 * yalnızca aynı sekmedeki arayüz bileşenlerini senkronlar.
 */
export const STREAM_BLOCK_CHANGE_EVENT = "serialanime:stream-block-change";
