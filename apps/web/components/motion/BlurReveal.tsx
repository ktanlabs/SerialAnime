import { Fragment } from "react";
import { revealStyle, type RevealPreset } from "@/components/motion/reveal-style";

type BlurRevealSplit = "letter" | "word";

type BlurRevealProps = {
  text: string;
  split?: BlurRevealSplit;
  preset?: RevealPreset;
  /** Gecikme, milisaniye. */
  delay?: number;
};

const SPLIT_STAGGER_MS: Record<BlurRevealSplit, number> = {
  letter: 40,
  word: 60,
};

/**
 * Başlık girişi — Unbound'ın BlurReveal'i: kelime ya da harf harf, her parça
 * kendi bulanıklık ve kayma animasyonuyla gelir. Ekran okuyucu tam metni okur.
 */
export function BlurReveal({ text, split = "word", preset = "heading", delay = 0 }: BlurRevealProps) {
  // Grafik birimleri: emoji ya da birleşik harf tek parça kalır.
  const parts =
    split === "letter"
      ? Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)
      : text.split(" ");
  const stagger = SPLIT_STAGGER_MS[split];

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {parts.map((part, index) => (
          <Fragment key={index}>
            {split === "word" && index > 0 ? " " : null}
            <span
              className="inline-block animate-reveal"
              style={revealStyle(preset, delay + index * stagger)}
            >
              {part}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}

export default BlurReveal;
