/**
 * Sorgu yarışı: bir söz verilen süre içinde sonuçlanmazsa bekleme bırakılır.
 *
 * Neden gerekli: veritabanı bağlantısı yavaşladığında/askıda kaldığında sayfa sonsuza kadar
 * iskelet gösteriyordu (kullanıcı için "bozuk sayfa"). Bu yardımcı, süre aşımında `null`
 * döndürerek tasarlanmış boş durumun gösterilmesini sağlar; alttaki istek iptal edilmez,
 * yalnızca beklemeyi bırakırız (Drizzle sorgusu için iptal API'si yok).
 *
 * Hata da `null`'a dönüşür: çağıran taraf her iki durumda da aynı boş/uyarı görünümünü kurar.
 */
export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });

  try {
    return await Promise.race([promise.catch(() => null), timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
