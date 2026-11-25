/**
 * Detay sayfası içi gezinme.
 *
 * Uzun künye sayfasında kullanıcı nerede olduğunu kaybetmesin diye bölüm
 * bağlantıları tek satırda durur. Bağlantılar gerçek başlıklara gider; sayfa
 * yenilenmez, hedef bölümler `scroll-mt` ile sabit çubuğun altında hizalanır.
 */
export function DetailSectionNav({ items }: { items: readonly { id: string; label: string }[] }) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="Sayfa bölümleri" className="rail mt-3 gap-1.5 pb-1">
      {items.map((item) => (
        <a key={item.id} href={`#${item.id}`} className="chip">
          {item.label}
        </a>
      ))}
    </nav>
  );
}
