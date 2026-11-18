import type { Metadata } from "next";
import { TvPairing } from "@/components/tv/TvPairing";

export const metadata: Metadata = {
  title: "TV cihaz eşleştirme",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/** TV'de QR ile oturum açma ekranı. */
export default function TvPairPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#070b14] px-4 py-8">
      <TvPairing />
    </main>
  );
}
