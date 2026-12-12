"use client";

import { useEffect, useState } from "react";
import { Clock3, LockKeyhole } from "lucide-react";
import { monthLabelTr } from "@serialanime/shared";

interface WrappedCountdownProps {
  periodKey: string;
  opensAt: string;
  /** Sayaç sıfıra inince (pencere açılınca) haber verir. */
  onReached?: () => void;
}

function parts(ms: number) {
  const total = Math.max(ms, 0);
  const days = Math.floor(total / 86_400_000);
  const hours = Math.floor((total % 86_400_000) / 3_600_000);
  const minutes = Math.floor((total % 3_600_000) / 60_000);
  const seconds = Math.floor((total % 60_000) / 1000);
  return { days, hours, minutes, seconds };
}

/** Ayın son haftası gelmeden gösterilen geri sayım (saniye saniye güncellenir). */
export function WrappedCountdown({ periodKey, opensAt, onReached }: WrappedCountdownProps) {
  const target = new Date(opensAt).getTime();
  // Sunucu ile istemci farklı anlarda render ettiği için süre ilk boyamada HESAPLANMAZ:
  // `Date.now()` ile başlangıç değeri vermek hydration sırasında metin uyuşmazlığına yol açıyordu
  // (ölçüldü: sunucu 38, istemci 37 saniye). Değer yalnızca istemcide, effect içinde doldurulur.
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const next = target - Date.now();
      setRemaining(next);
      if (next <= 0) onReached?.();
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [target, onReached]);

  const { days, hours, minutes, seconds } = parts(remaining ?? 0);
  // Tarih biçimi de sunucu/istemci saat dilimine göre kaymasın diye sabit saat diliminde üretilir.
  const openDate = new Date(opensAt).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Istanbul",
  });

  const cells = [
    { value: days, label: "gün" },
    { value: hours, label: "saat" },
    { value: minutes, label: "dakika" },
    { value: seconds, label: "saniye" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-primary">
        <LockKeyhole className="size-4" aria-hidden="true" />
        {monthLabelTr(periodKey)} Wrapped henüz açılmadı
      </p>

      <dl className="grid grid-cols-4 gap-2" aria-label="Wrapped'ın açılmasına kalan süre">
        {cells.map((cell) => (
          <div
            key={cell.label}
            className="rounded-surface border border-border bg-muted/60 px-2 py-3 text-center"
          >
            <dd className="text-2xl font-bold tabular-nums leading-none sm:text-3xl">
              {remaining === null ? "--" : String(cell.value).padStart(2, "0")}
            </dd>
            <dt className="mt-1 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">{cell.label}</dt>
          </div>
        ))}
      </dl>

      <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
        <Clock3 className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span>
          Wrapped, her ayın <strong className="text-foreground">son 7 gününde</strong> açılır. {openDate} tarihinde bu ayın
          özetini görebileceksin; o güne kadar izlediklerin de özete ekleniyor.
        </span>
      </p>
    </div>
  );
}
