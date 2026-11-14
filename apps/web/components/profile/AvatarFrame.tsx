import { cn } from "@/lib/core/cn";

/**
 * Karakter çerçeveleri.
 *
 * Avatar halkasının dışına taşan, her biri farklı bir anime motifinden türetilmiş
 * özgün süsler. SVG tek renk katmanlarıyla çizilir; hareket CSS sınıflarındadır.
 * Eski katalog değerleri için `null` döner — o durumda `frameClass` halkası kullanılır.
 */
export function AvatarFrame({ value, className }: { value: string; className?: string }) {
  const art = FRAMES[value];
  if (!art) return null;
  return (
    <svg
      viewBox="0 0 120 120"
      className={cn("pointer-events-none absolute -inset-2.5 size-[calc(100%+1.25rem)] overflow-visible", className)}
      aria-hidden="true"
    >
      {art}
    </svg>
  );
}

const FRAMES: Record<string, React.ReactNode> = {
  /* Sakin Bahçe — çay yaprakları ve yumuşak bir hâle */
  matcha_glow: (
    <g className="frame-breathe">
      <circle cx="60" cy="60" r="52" fill="none" stroke="oklch(0.82 0.12 145)" strokeWidth="2" opacity="0.7" />
      <g fill="oklch(0.78 0.13 140)" opacity="0.95">
        <path d="M60 4c5 6 5 12 0 17-5-5-5-11 0-17z" />
        <path d="M60 116c5-6 5-12 0-17-5 5-5 11 0 17z" />
        <path d="M4 60c6 5 12 5 17 0-5-5-11-5-17 0z" />
        <path d="M116 60c-6 5-12 5-17 0 5-5 11-5 17 0z" />
      </g>
      <g fill="none" stroke="oklch(0.86 0.1 150)" strokeWidth="2" strokeLinecap="round">
        <path d="M88 18c6 4 9 10 9 17" />
        <path d="M32 102c-6-4-9-10-9-17" />
      </g>
    </g>
  ),

  /* Kintsugi — altınla onarılmış kırık halka */
  kintsugi: (
    <g>
      <circle cx="60" cy="60" r="51" fill="none" stroke="oklch(0.55 0.08 70)" strokeWidth="4" opacity="0.55" />
      <g fill="none" stroke="oklch(0.9 0.14 85)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M60 9l-6 14 9 8-5 12" />
        <path d="M60 9l7 11-4 9 6 9" />
        <path d="M111 60l-14-5-8 8-1 9" />
        <path d="M111 60l-11 6-9-2" />
        <path d="M60 111l6-13-8-7" />
        <path d="M9 60l13 6 9-7" />
      </g>
      <circle cx="60" cy="60" r="55" fill="none" stroke="oklch(0.86 0.12 85)" strokeWidth="0.8" opacity="0.5" />
    </g>
  ),

  /* Mürekkep — sumi-e fırçasının düzensiz halkası */
  ink_brush: (
    <g fill="none" strokeLinecap="round">
      <path d="M33 13c18-7 40-6 55 4" stroke="oklch(0.28 0.02 260)" strokeWidth="7" opacity="0.9" />
      <path d="M107 27c4 18 3 39-6 52" stroke="oklch(0.34 0.02 260)" strokeWidth="6" opacity="0.8" />
      <path d="M99 92c-10 14-27 21-44 18" stroke="oklch(0.22 0.02 260)" strokeWidth="8" opacity="0.9" />
      <path d="M48 112c-16-5-28-17-33-32" stroke="oklch(0.3 0.02 260)" strokeWidth="5" opacity="0.75" />
      <path d="M12 70c-3-14 0-28 8-39" stroke="oklch(0.36 0.02 260)" strokeWidth="4" opacity="0.6" />
      <path d="M27 18c-6 3-11 7-15 12" stroke="oklch(0.2 0.02 260)" strokeWidth="2" opacity="0.5" />
    </g>
  ),

  /* Oni — boynuzlar ve diş izleri */
  oni: (
    <g>
      <g fill="oklch(0.78 0.16 40)" stroke="oklch(0.5 0.15 30)" strokeWidth="1.2">
        <path d="M34 17c-2-9 2-15 9-17 3 8 2 15-4 20z" />
        <path d="M86 17c2-9-2-15-9-17-3 8-2 15 4 20z" />
      </g>
      <g fill="none" stroke="oklch(0.82 0.14 35)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M18 52c3 4 7 5 11 3" />
        <path d="M18 60c3 4 7 5 11 3" />
        <path d="M102 52c-3 4-7 5-11 3" />
        <path d="M102 60c-3 4-7 5-11 3" />
      </g>
      <circle cx="60" cy="60" r="51" fill="none" stroke="oklch(0.62 0.16 30)" strokeWidth="2.2" strokeDasharray="10 6" opacity="0.9" />
    </g>
  ),

  /* Kelebek — alt köşelerden açılan kanatlar */
  butterfly: (
    <g>
      <g className="frame-breathe" fill="oklch(0.72 0.16 300 / 0.85)" stroke="oklch(0.92 0.06 310)" strokeWidth="1">
        <path d="M22 82c-12-10-15-24-4-31 9-6 17 2 15 12-1 8-4 14-11 19z" />
        <path d="M98 82c12-10 15-24 4-31-9-6-17 2-15 12 1 8 4 14 11 19z" />
      </g>
      <g fill="oklch(0.82 0.12 200 / 0.8)" stroke="oklch(0.94 0.04 200)" strokeWidth="1">
        <path d="M30 96c-8-6-10-15-2-19 6-3 11 2 9 8-1 5-3 9-7 11z" />
        <path d="M90 96c8-6 10-15 2-19-6-3-11 2-9 8 1 5 3 9 7 11z" />
      </g>
      <circle cx="60" cy="60" r="52" fill="none" stroke="oklch(0.72 0.14 300)" strokeWidth="1.4" opacity="0.55" />
    </g>
  ),

  /* Sakura — dallar ve beş yapraklı çiçekler */
  sakura_crown: (
    <g>
      <g fill="none" stroke="oklch(0.5 0.07 25)" strokeWidth="2.6" strokeLinecap="round">
        <path d="M22 34c12-14 26-22 42-23" />
        <path d="M98 34C86 20 72 12 56 11" />
        <path d="M36 26c4-4 3-8 0-11" />
        <path d="M84 26c-4-4-3-8 0-11" />
      </g>
      <g fill="oklch(0.88 0.12 350)" stroke="oklch(0.72 0.15 345)" strokeWidth="0.8">
        {[
          [26, 30],
          [38, 17],
          [52, 9],
          [68, 9],
          [82, 17],
          [94, 30],
        ].map(([cx = 0, cy = 0]) => (
          <SakuraBlossom key={`${cx}-${cy}`} cx={cx} cy={cy} />
        ))}
      </g>
      <circle cx="60" cy="60" r="52" fill="none" stroke="oklch(0.86 0.1 350)" strokeWidth="1.4" opacity="0.45" />
    </g>
  ),

  /* Şinigami — sis ve zincir */
  shinigami: (
    <g>
      <g fill="none" stroke="oklch(0.7 0.1 300 / 0.55)" strokeWidth="3" strokeLinecap="round">
        <path d="M50 6c-10 10-12 18-4 25 8 7 6 15-4 21" />
        <path d="M70 6c10 10 12 18 4 25-8 7-6 15 4 21" />
        <path d="M18 74c-6 10-5 18 3 23 8 5 9 10 5 17" />
        <path d="M102 74c6 10 5 18-3 23-8 5-9 10-5 17" />
      </g>
      <g fill="none" stroke="oklch(0.62 0.1 290 / 0.6)" strokeWidth="1.2">
        <circle cx="60" cy="60" r="54" strokeDasharray="3 9" />
      </g>
      <g fill="oklch(0.9 0.04 290)">
        <circle cx="60" cy="8" r="1.6" />
        <circle cx="112" cy="60" r="1.6" />
        <circle cx="8" cy="60" r="1.6" />
      </g>
    </g>
  ),

  /* Kitsune — ruh ateşi dilleri */
  kitsune_fire: (
    <g>
      <g className="frame-flicker" fill="oklch(0.78 0.18 55)">
        <path d="M36 14c-9-8-11-16-4-21 2 7 7 10 12 11-3 3-5 6-8 10z" />
        <path d="M84 14c9-8 11-16 4-21-2 7-7 10-12 11 3 3 5 6 8 10z" />
        <path d="M12 78c-7 6-10 13-7 19 4-5 8-6 12-5-2-4-3-9-5-14z" />
        <path d="M108 78c7 6 10 13 7 19-4-5-8-6-12-5 2-4 3-9 5-14z" />
      </g>
      <g className="frame-flicker" fill="oklch(0.9 0.14 80)" opacity="0.9">
        <path d="M52 6c-4-4-4-8 0-11 3 4 3 7 0 11z" />
        <path d="M68 6c4-4 4-8 0-11-3 4-3 7 0 11z" />
      </g>
      <circle cx="60" cy="60" r="52" fill="none" stroke="oklch(0.82 0.16 60)" strokeWidth="2" opacity="0.7" />
    </g>
  ),

  /* Titan — bronz defne çelengi ve mühür */
  titan_verdict: (
    <g>
      <g fill="none" stroke="oklch(0.7 0.1 75)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M24 88C10 70 12 44 28 26" />
        <path d="M96 88c14-18 12-44-4-62" />
      </g>
      <g fill="oklch(0.72 0.11 78)">
        {[0, 1, 2, 3, 4].map((index) => (
          <ellipse
            key={`l-${index}`}
            cx={16 + index * 2.4}
            cy={40 + index * 10}
            rx="4.6"
            ry="2.4"
            transform={`rotate(${-40 + index * 10} ${16 + index * 2.4} ${40 + index * 10})`}
          />
        ))}
        {[0, 1, 2, 3, 4].map((index) => (
          <ellipse
            key={`r-${index}`}
            cx={104 - index * 2.4}
            cy={40 + index * 10}
            rx="4.6"
            ry="2.4"
            transform={`rotate(${40 - index * 10} ${104 - index * 2.4} ${40 + index * 10})`}
          />
        ))}
      </g>
      <g fill="oklch(0.82 0.1 80)" opacity="0.9">
        <path d="M60 2l2.4 5 5.4.7-4 3.8.9 5.4-4.7-2.6-4.7 2.6.9-5.4-4-3.8 5.4-.7z" />
      </g>
    </g>
  ),
};

/** 5 yapraklı küçük sakura çiçeği (12 px çapında). */
function SakuraBlossom({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} rx="2.6" ry="4" transform={`rotate(${angle}) translate(0 -3.6)`} />
      ))}
      <circle r="1.3" fill="oklch(0.7 0.14 345)" />
    </g>
  );
}

/** Profil efektlerinin kapladığı şeffaf katman. */
export function ProfileEffect({ value, className }: { value: string; className?: string }) {
  const effect = EFFECT_CLASSES[value];
  if (!effect) return null;
  return <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", effect, className)} />;
}

const EFFECT_CLASSES: Record<string, string> = {
  pfx_snow: "pfx-snow",
  pfx_petals: "pfx-petals",
  pfx_embers: "pfx-embers",
  pfx_fireflies: "pfx-fireflies",
  pfx_void: "pfx-void",
};

/** Avatarın yanında duran küçük animasyonlu amblem. */
export function BadgeFlair({ value, className }: { value: string; className?: string }) {
  const art = FLAIRS[value];
  if (!art) return null;
  return (
    <span className={cn("inline-grid size-[1.15rem] shrink-0 place-items-center", className)} aria-hidden="true">
      {art}
    </span>
  );
}

const FLAIRS: Record<string, React.ReactNode> = {
  sakura: (
    <svg viewBox="0 0 24 24" className="flair-spin size-full">
      <g fill="oklch(0.78 0.15 350)">
        {[0, 72, 144, 216, 288].map((angle) => (
          <ellipse key={angle} cx="12" cy="12" rx="3.1" ry="5.4" transform={`rotate(${angle} 12 12) translate(0 -6)`} />
        ))}
      </g>
      <circle cx="12" cy="12" r="2" fill="oklch(0.95 0.08 80)" />
    </svg>
  ),
  blade: (
    <svg viewBox="0 0 24 24" className="size-full">
      <g stroke="oklch(0.86 0.01 260)" strokeWidth="1.8" strokeLinecap="round">
        <path d="M4 20L20 4" />
        <path d="M20 20L4 4" />
      </g>
      <g stroke="oklch(0.6 0.01 260)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M4 4l3 0M20 4l-3 0" opacity="0.5" />
      </g>
      <circle cx="12" cy="12" r="1.9" fill="oklch(0.9 0.14 85)" />
    </svg>
  ),
  fox: (
    <svg viewBox="0 0 24 24" className="size-full">
      <path d="M4 4l4 3h8l4-3-1 8c0 5-3 9-7 9s-7-4-7-9z" fill="oklch(0.72 0.16 55)" />
      <path d="M9 12h1.6M13.4 12H15" stroke="oklch(0.2 0.03 40)" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M11 16l1 1 1-1" stroke="oklch(0.2 0.03 40)" strokeWidth="1.4" fill="none" />
      <path d="M4 4l4 3-3 2zM20 4l-4 3 3 2z" fill="oklch(0.9 0.1 80)" />
    </svg>
  ),
  titan: (
    <svg viewBox="0 0 24 24" className="size-full">
      <path d="M12 2l8 4v7c0 5-4 8-8 9-4-1-8-4-8-9V6z" fill="oklch(0.68 0.1 75)" />
      <path d="M12 6l3 6h-6z" fill="oklch(0.25 0.03 70)" />
      <path d="M8 16h8" stroke="oklch(0.25 0.03 70)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
};

/** Profildeki rütbe plaketi. */
export function ProfilePlaque({ value, title }: { value: string; title: string }) {
  const tone = PLAQUE_TONES[value];
  if (!tone) return null;
  return <span className={cn("profile-plaque", tone)}>{title}</span>;
}

const PLAQUE_TONES: Record<string, string> = {
  ink: "plaque-ink",
  violet: "plaque-violet",
  gold: "plaque-gold",
  bronze: "plaque-bronze",
};
