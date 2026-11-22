"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Check, RotateCcw } from "lucide-react";
import {
  ACCENT_PRESETS,
  DEFAULT_APPEARANCE,
  FONT_SCALES,
  RADIUS_STYLES,
  accentHue,
  applyAppearance,
  readAppearance,
  subscribeToAppearance,
  type Appearance,
  type FontScaleId,
  type MotionLevelId,
  type RadiusId,
} from "@/lib/core/appearance";
import { THEME_CHOICES, type ThemeChoice } from "@/lib/core/theme";
import { useHydrated } from "@/lib/core/hydration";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/core/cn";

/**
 * Tema önizlemeleri gerçek token değerlerini taşır (`--background` / `--card` / `--muted`).
 * Böylece palet değiştiğinde önizleme kendiliğinden doğru kalır; tahmini hex yok.
 */
const THEME_META: Record<ThemeChoice, { label: string; hint: string; swatches: [string, string] }> =
  {
    system: {
      label: "Sistem",
      hint: "Cihazı takip eder",
      swatches: ["oklch(0.994 0.001 265)", "oklch(0.152 0.006 265)"],
    },
    light: {
      label: "Açık",
      hint: "Gündüz",
      swatches: ["oklch(1 0 0)", "oklch(0.962 0.004 265)"],
    },
    dark: {
      label: "Koyu",
      hint: "Gece",
      swatches: ["oklch(0.152 0.006 265)", "oklch(0.235 0.008 265)"],
    },
    amoled: {
      label: "AMOLED",
      hint: "Saf siyah",
      swatches: ["oklch(0 0 0)", "oklch(0.185 0.004 265)"],
    },
  };

const FIELD_LABEL = "text-[0.8rem] font-semibold text-muted-foreground";

function Segment<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex gap-1 rounded-full border border-border bg-card p-1"
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={value === option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            "h-9 flex-1 rounded-lg px-3 text-sm font-semibold transition-colors",
            value === option.id
              ? "bg-accent-soft text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const getServerAppearance = () => DEFAULT_APPEARANCE;

/**
 * Görünüm ayarları: tema, vurgu rengi (hazır paletler + serbest ton), köşe yuvarlaklığı,
 * yazı ölçeği, hareket ve arka plan parıltısı. Tümü anında uygulanır ve bu cihazda saklanır.
 */
export function AppearanceSettings() {
  const appearance = useSyncExternalStore(
    subscribeToAppearance,
    readAppearance,
    getServerAppearance,
  );
  const { theme: storedTheme, setTheme } = useTheme();
  const hydrated = useHydrated();

  const theme: ThemeChoice =
    hydrated && THEME_CHOICES.includes(storedTheme as ThemeChoice)
      ? (storedTheme as ThemeChoice)
      : "system";

  const update = (patch: Partial<Appearance>) => applyAppearance({ ...appearance, ...patch });
  const activeHue = accentHue(appearance.accent, appearance.hue);

  return (
    <div className="flex flex-col gap-6">
      {/* Tema */}
      <section aria-label="Tema">
        <h3 className={FIELD_LABEL}>Tema</h3>
        <div
          role="radiogroup"
          aria-label="Tema"
          className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {THEME_CHOICES.map((choice) => {
            const meta = THEME_META[choice];
            const active = theme === choice;
            return (
              <button
                key={choice}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(choice)}
                className={cn(
                  "group relative overflow-hidden rounded-lg border p-2 text-left transition-colors",
                  active
                    ? "border-primary bg-accent-soft"
                    : "border-border bg-card hover:border-input",
                )}
              >
                <span
                  className="flex h-10 gap-1 overflow-hidden rounded-md border border-border"
                  aria-hidden="true"
                >
                  <span className="flex-1" style={{ background: meta.swatches[0] }} />
                  <span className="flex-1" style={{ background: meta.swatches[1] }} />
                </span>
                <span className="mt-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold">{meta.label}</span>
                  {active ? <Check className="size-3.5 text-primary" aria-hidden="true" /> : null}
                </span>
                <span className="block text-[0.65rem] text-muted-foreground">{meta.hint}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Vurgu rengi */}
      <section aria-label="Vurgu rengi">
        <div className="flex items-center justify-between">
          <h3 className={FIELD_LABEL}>Vurgu rengi</h3>
          <span
            className="size-5 rounded-full ring-2 ring-border"
            style={{ background: `oklch(var(--accent-l) var(--accent-c) ${activeHue})` }}
            aria-hidden="true"
          />
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          {ACCENT_PRESETS.map((preset) => {
            const active = appearance.accent === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                aria-label={preset.label}
                title={preset.label}
                onClick={() => update({ accent: preset.id, hue: preset.hue })}
                className={cn(
                  "grid size-9 place-items-center rounded-full transition-transform hover:scale-105",
                  active ? "ring-2 ring-offset-2 ring-offset-[var(--surface)]" : "",
                )}
                style={{
                  background: `oklch(var(--accent-l) var(--accent-c) ${preset.hue})`,
                  ...(active ? { boxShadow: "0 0 0 2px var(--accent)" } : {}),
                }}
              >
                {active ? (
                  <Check className="size-4 text-[var(--accent-fg)]" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>

        <label className="mt-3 block">
          <span className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Kendi tonun</span>
            <span className="tabular-nums">{Math.round(activeHue)}°</span>
          </span>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={Math.round(appearance.hue)}
            onChange={(event) => update({ accent: "custom", hue: Number(event.target.value) })}
            aria-label="Vurgu rengi tonu"
            className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-full outline-none [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-[var(--accent)] [&::-webkit-slider-thumb]:shadow-md"
            style={{
              background:
                "linear-gradient(to right, oklch(0.7 0.15 0), oklch(0.7 0.15 60), oklch(0.7 0.15 120), oklch(0.7 0.15 180), oklch(0.7 0.15 240), oklch(0.7 0.15 300), oklch(0.7 0.15 360))",
            }}
          />
        </label>
      </section>

      {/* Köşe yuvarlaklığı + yazı ölçeği */}
      <div className="grid gap-4 sm:grid-cols-2">
        <section aria-label="Köşe yuvarlaklığı">
          <h3 className={FIELD_LABEL}>Köşeler</h3>
          <div className="mt-2">
            <Segment<RadiusId>
              value={appearance.radius}
              options={RADIUS_STYLES}
              onChange={(radius) => update({ radius })}
              label="Köşe yuvarlaklığı"
            />
          </div>
        </section>

        <section aria-label="Yazı ölçeği">
          <h3 className={FIELD_LABEL}>Yazı ölçeği</h3>
          <div className="mt-2">
            <Segment<FontScaleId>
              value={appearance.fontSize}
              options={FONT_SCALES}
              onChange={(fontSize) => update({ fontSize })}
              label="Yazı ölçeği"
            />
          </div>
        </section>
      </div>

      {/* Anahtarlar */}
      <div className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center gap-4 px-3.5 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Arka plan parıltısı</span>
            <span className="block text-xs text-muted-foreground">
              Vurgu renginden türeyen yumuşak ışık.
            </span>
          </span>
          <Switch
            checked={appearance.glow}
            onChange={(glow) => update({ glow })}
            label="Arka plan parıltısı"
          />
        </div>

        <div className="flex items-center gap-4 px-3.5 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Sakin hareket</span>
            <span className="block text-xs text-muted-foreground">
              Animasyonları ve geçişleri en aza indirir.
            </span>
          </span>
          <Switch
            checked={appearance.motion === "calm"}
            onChange={(calm) => update({ motion: (calm ? "calm" : "full") as MotionLevelId })}
            label="Sakin hareket"
          />
        </div>

        <div className="flex items-center gap-4 px-3.5 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Varsayılana dön</span>
            <span className="block text-xs text-muted-foreground">
              Vurgu, köşe, yazı ve hareket ayarlarını sıfırlar.
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              applyAppearance(DEFAULT_APPEARANCE);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Sıfırla
          </button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Görünüm tercihleri bu cihazda saklanır ve giriş yapmadan da geçerlidir.
      </p>
    </div>
  );
}
