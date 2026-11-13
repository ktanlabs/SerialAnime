import { redirect } from "next/navigation";

/**
 * Eski `/wrapped/2026-10` bağlantıları yeni tek sayfaya yönlenir: Wrapped artık yalnızca
 * içinde bulunulan ayı ve yalnızca ayın son 7 gününde gösterir.
 */
export default function WrappedPeriodPage() {
  redirect("/wrapped");
}
