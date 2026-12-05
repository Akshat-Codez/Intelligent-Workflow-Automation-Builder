"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

export function useMountedReducedMotion() {
  const [mounted, setMounted] = useState(false);
  const prefersReduced = useReducedMotion();
  useEffect(() => setMounted(true), []);
  return mounted && Boolean(prefersReduced);
}

const LEAVEOS_GLYPHS = [
  // Calendar grid
  ["kkkkkkkkkk", "keeeeeeeee", "kkkkkkkkkk", "kwwwwwwwwk", "kwkkwwkkwk", "kwwwwwwwwk", "kwkkwwkkwk", "kwwwwwwwwk", "kkkkkkkkkk", ".........."],
  // Check shield
  ["..kkkkkk..", ".keeeeeeek", "keeeeeeeee", "keewkweeeek", "keewkweeeek", ".keekeeeek", "..keeeeek.", "...keeek..", "....kek...", ".........."],
  // Clock / schedule
  ["..kkkkkk..", ".kwwwwwwk.", "kwwwkkwwwk", "kwwwwwkwwk", "kwwwwkkwwk", "kwwwwwwwwk", "kwwwwwwwwk", ".kwwwwwwk.", "..kkkkkk..", ".........."],
  // Team blocks
  [".kk....kk.", "keek..keek", ".kk....kk.", "..kkkkkk..", ".kwwwwwwk.", "kwwwwwwwwk", "kwwwwwwwwk", "kkkkkkkkkk", "..........", ".........."],
];

const GLYPH_ACCENTS = ["var(--primary)", "var(--accent-decorative)", "var(--info)", "var(--success)"];

function PixelGlyph({ index }: { index: number }) {
  const rows = LEAVEOS_GLYPHS[index % LEAVEOS_GLYPHS.length];
  const jewel = GLYPH_ACCENTS[index % GLYPH_ACCENTS.length];
  const rects: ReactNode[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      if (c === ".") continue;
      const fill = c === "k" ? "currentColor" : c === "e" ? jewel : "var(--surface-card)";
      rects.push(<rect key={`${y}-${x}`} x={x} y={y} width={1} height={1} fill={fill} />);
    }
  });
  return (
    <svg viewBox="0 0 10 10" shapeRendering="crispEdges" className="gf-mini-svg" aria-hidden="true">
      {rects}
    </svg>
  );
}

/**
 * Inspired by GlyphFanMotionTemplate's icon-to-letter headline reveal,
 * adapted to LeaveOS's emerald/navy pixel glyphs and fast snappy timing.
 */
export function GlyphHeadline({
  text,
  as = "h1",
  className = "",
  speedMs = 22,
  accentWord,
}: {
  text: string;
  as?: "h1" | "h2";
  className?: string;
  speedMs?: number;
  accentWord?: string;
}) {
  const reduced = useMountedReducedMotion();
  const Tag = as;
  const words = text.split(" ");

  if (reduced) {
    return (
      <Tag className={className}>
        {words.map((word, wIdx) => (
          <span key={`${word}-${wIdx}`}>
            {accentWord && word.toLowerCase() === accentWord.toLowerCase() ? (
              <em className="hero-italic-accent">{word}</em>
            ) : (
              word
            )}
            {wIdx < words.length - 1 ? " " : ""}
          </span>
        ))}
      </Tag>
    );
  }

  let charIndex = 0;

  return (
    <Tag className={className} aria-label={text}>
      {words.map((word, wIdx) => {
        const isAccent = Boolean(accentWord && word.toLowerCase() === accentWord.toLowerCase());
        const wordEl = (
          <span key={`${word}-${wIdx}`} className={`glyph-word ${isAccent ? "hero-italic-accent" : ""}`} aria-hidden="true">
            {Array.from(word).map((ch, cIdx) => {
              const idx = charIndex++;
              const delay = Math.min(idx * speedMs, 420) / 1000;
              return (
                <span key={`${cIdx}-${ch}`} className="glyph-char-slot">
                  <motion.span
                    className="glyph-pixel-layer"
                    initial={{ opacity: 0.9, scale: 0.85, rotate: -14 }}
                    animate={{ opacity: 0, scale: 0.25, rotate: 24 }}
                    transition={{ duration: 0.22, delay, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <PixelGlyph index={idx} />
                  </motion.span>
                  <motion.span
                    className="glyph-letter-layer"
                    initial={{ opacity: 0, y: "0.14em", rotate: 6 }}
                    animate={{ opacity: 1, y: 0, rotate: 0 }}
                    transition={{ duration: 0.28, delay: delay + 0.06, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {ch}
                  </motion.span>
                </span>
              );
            })}
            {wIdx < words.length - 1 ? "\u00A0" : ""}
          </span>
        );
        return isAccent ? <em key={`em-${word}-${wIdx}`} className="hero-italic-accent">{wordEl}</em> : wordEl;
      })}
    </Tag>
  );
}

/**
 * Inspired by GlyphFanMotionTemplate's blurred-word settle.
 */
export function BlurSettle({
  children,
  className = "",
  delay = 0.08,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduced = useMountedReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8, filter: "blur(5px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.34, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export type CapabilityCardItem = {
  title: string;
  description: string;
  href: string;
  tag: string;
  icon: LucideIcon;
  tone: string;
};

/**
 * Inspired by GlyphFanMotionTemplate's card-fan spread:
 * cards fan subtly at rest and straighten + lift on hover/focus.
 */
export function CapabilityFan({ items }: { items: readonly CapabilityCardItem[] }) {
  const reduced = useMountedReducedMotion();

  return (
    <div className="cap-fan-grid">
      {items.map(({ title, description, href, tag, icon: Icon, tone }, index) => {
        const restRotate = reduced ? 0 : (index - (items.length - 1) / 2) * 1.4;
        return (
          <motion.div
            key={title}
            initial={reduced ? undefined : { opacity: 0, y: 18, rotate: restRotate * 2.2 }}
            whileInView={reduced ? undefined : { opacity: 1, y: 0, rotate: restRotate }}
            whileHover={reduced ? undefined : { y: -6, rotate: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.38, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
          >
            <Link href={href} className="cap-card cap-fan-card">
              <div className="cap-fan-top">
                <span className={`tile-icon ${tone}`}><Icon size={18} strokeWidth={1.8} /></span>
                <span className="cap-fan-tag">{tag}</span>
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="cap-fan-link">Open in workspace <ArrowUpRight size={14} /></span>
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
