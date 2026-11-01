"use client";

import { formatLocalTime } from "@serialanime/shared";
import { useIsClient } from "@/lib/core/use-is-client";

interface LocalTimeProps {
  iso: string;
  /** `time` (SS:DD) ya da `datetime` (gün ay, SS:DD). */
  mode?: "time" | "datetime";
}

/** Bir anı kullanıcının yerel saat diliminde gösterir; sunucuda boş yer tutucu basar. */
export function LocalTime({ iso, mode = "time" }: LocalTimeProps) {
  const isClient = useIsClient();
  if (!isClient) return <time dateTime={iso}>--:--</time>;

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const time = formatLocalTime(iso, timeZone);
  if (mode === "time") return <time dateTime={iso}>{time}</time>;

  const date = new Intl.DateTimeFormat("tr-TR", { timeZone, day: "numeric", month: "long" }).format(new Date(iso));
  return (
    <time dateTime={iso}>
      {date}, {time}
    </time>
  );
}
