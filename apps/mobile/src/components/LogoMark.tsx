/** Yalnızca işaret: marka adı + oynatma üçgeni (açılış ekranı ve giriş). */
export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <span className="logo-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 48 48" width={size} height={size} fill="none">
        <rect x="3" y="3" width="42" height="42" rx="13" fill="url(#sa-g)" />
        <path d="M20 16.5 32.5 24 20 31.5V16.5Z" fill="white" fillOpacity="0.95" />
        <defs>
          <linearGradient id="sa-g" x1="3" y1="3" x2="45" y2="45" gradientUnits="userSpaceOnUse">
            <stop stopColor="oklch(0.72 0.19 var(--accent-h, 258))" />
            <stop offset="1" stopColor="oklch(0.56 0.2 calc(var(--accent-h, 258) + 34))" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  );
}
