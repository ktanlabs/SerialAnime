interface PresenceDotProps {
  online: boolean;
  className?: string;
}

/** Instagram tarzı yeşil çevrimiçi noktası. Yalnızca sahibi göstermeyi seçtiyse ve gerçekten çevrimiçiyse render edilir (bkz. çağıran taraf). */
export function PresenceDot({ online, className }: PresenceDotProps) {
  if (!online) return null;
  return (
    <span
      role="status"
      aria-label="Çevrimiçi"
      title="Çevrimiçi"
      className={`inline-block size-2.5 rounded-full bg-success ring-2 ring-surface ${className ?? ""}`}
    />
  );
}
