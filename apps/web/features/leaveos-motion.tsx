"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";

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
 * Inspired by SENTI's fanned deck + GlyphFanMotionTemplate:
 * cards unfurl from an overlapping rotated stack into an architectural ledger deck.
 */
export function CapabilityFan({ items }: { items: readonly CapabilityCardItem[] }) {
  const reduced = useMountedReducedMotion();

  return (
    <div className="cap-fan-grid">
      {items.map(({ title, description, href, tag, icon: Icon, tone }, index) => {
        const stackRotate = (index - (items.length - 1) / 2) * 3.8;
        const stackX = (1.5 - index) * 26;
        const restRotate = reduced ? 0 : (index - (items.length - 1) / 2) * 0.9;
        return (
          <motion.div
            key={title}
            initial={
              reduced
                ? undefined
                : { opacity: 0, x: stackX, y: 20, scale: 0.9, rotate: stackRotate * 1.4 }
            }
            whileInView={
              reduced
                ? undefined
                : { opacity: 1, x: 0, y: 0, scale: 1, rotate: restRotate }
            }
            whileHover={
              reduced
                ? undefined
                : { y: -5, rotate: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }
            }
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.48, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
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

const EASE_STEP = [0.25, 1, 0.5, 1] as const;
const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

/**
 * Three-bar geometric asterisk signature mark inspired by SENTI `.m-ast`.
 */
export function AsteriskMark({
  className = "",
  spin = false,
  tickOnView = false,
}: {
  className?: string;
  spin?: boolean;
  tickOnView?: boolean;
}) {
  const reduced = useMountedReducedMotion();

  if (tickOnView && !reduced) {
    return (
      <motion.svg
        viewBox="-50 -50 100 100"
        className={`senti-ast ${className}`}
        aria-hidden="true"
        focusable="false"
        initial={{ rotate: -120, scale: 0.55, opacity: 0.5 }}
        whileInView={{ rotate: 0, scale: 1, opacity: 1 }}
        viewport={{ once: true, amount: 0.7 }}
        transition={{ type: "spring", stiffness: 260, damping: 16 }}
      >
        <path d="M-8-48h16v96h-16z" />
        <path d="M-8-48h16v96h-16z" transform="rotate(60)" />
        <path d="M-8-48h16v96h-16z" transform="rotate(-60)" />
      </motion.svg>
    );
  }

  return (
    <svg
      viewBox="-50 -50 100 100"
      className={`senti-ast ${spin && !reduced ? "is-spinning" : ""} ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M-8-48h16v96h-16z" />
      <path d="M-8-48h16v96h-16z" transform="rotate(60)" />
      <path d="M-8-48h16v96h-16z" transform="rotate(-60)" />
    </svg>
  );
}

/**
 * Stepped multi-line display heading inspired by SENTI `.m-text-2` + `data-8b-motion="step"`.
 */
export function SteppedHeading({
  lines,
  as = "h2",
  className = "",
  accentLast = false,
}: {
  lines: readonly string[];
  as?: "h1" | "h2" | "span";
  className?: string;
  accentLast?: boolean;
}) {
  const reduced = useMountedReducedMotion();
  const Tag = as;

  return (
    <Tag className={`step-heading ${className}`}>
      {lines.map((line, i) => {
        const content = accentLast && i === lines.length - 1 ? <em>{line}</em> : line;
        if (reduced) {
          return (
            <span key={`${line}-${i}`} className="step-heading-line" data-step={i}>
              {content}
            </span>
          );
        }
        return (
          <motion.span
            key={`${line}-${i}`}
            className="step-heading-line"
            data-step={i}
            initial={{ opacity: 0.2, x: -(24 + i * 28) }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.45 }}
            transition={{ duration: 0.72, delay: i * 0.08, ease: EASE_STEP }}
          >
            {content}
          </motion.span>
        );
      })}
    </Tag>
  );
}

const JAGGED_OFFSETS = [56, -34, 72, -18, 46, -48, 26, 66, -28, 38];

/**
 * Giant display word whose letters start at jagged heights and settle on a razor baseline on scroll.
 */
export function JaggedWord({
  word,
  className = "",
}: {
  word: string;
  className?: string;
}) {
  const reduced = useMountedReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.95", "center 0.55"],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 190, damping: 28, restDelta: 0.001 });
  const astRotate = useTransform(smooth, [0, 1], [-145, 0]);

  if (reduced) {
    return (
      <div ref={ref} className={`jagged-word-row ${className}`}>
        <span className="jagged-word-text">{word}</span>
        <span className="jagged-word-ast">
          <AsteriskMark />
        </span>
      </div>
    );
  }

  return (
    <div ref={ref} className={`jagged-word-row ${className}`}>
      <span className="jagged-word-text" aria-label={word}>
        {Array.from(word).map((ch, idx) => (
          <JaggedChar key={`${ch}-${idx}`} char={ch} index={idx} progress={smooth} />
        ))}
      </span>
      <motion.span className="jagged-word-ast" style={{ rotate: astRotate }}>
        <AsteriskMark />
      </motion.span>
    </div>
  );
}

function JaggedChar({
  char,
  index,
  progress,
}: {
  char: string;
  index: number;
  progress: ReturnType<typeof useSpring>;
}) {
  const startPct = JAGGED_OFFSETS[index % JAGGED_OFFSETS.length];
  const y = useTransform(progress, [0, 1], [`${startPct}%`, "0%"]);
  return (
    <motion.span className="jagged-char" style={{ y }} aria-hidden="true">
      {char}
    </motion.span>
  );
}

export type MarqueeItem = {
  quote: string;
  meta: string;
};

/**
 * Continuous ruled marquee ticker band inspired by SENTI `.op-band`.
 */
export function MarqueeBand({ items }: { items: readonly MarqueeItem[] }) {
  const reduced = useMountedReducedMotion();

  if (reduced) {
    return (
      <div className="ledger-band is-static" role="region" aria-label="Operational highlights">
        <ul className="ledger-band-track">
          {items.map((item) => (
            <li key={item.quote} className="ledger-band-item">
              <span>{item.quote}</span>
              <span className="ledger-band-meta">{item.meta}</span>
              <AsteriskMark className="ledger-band-ast" />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="ledger-band is-running" role="region" aria-label="Operational highlights">
      <ul className="ledger-band-track">
        {[...items, ...items].map((item, idx) => (
          <li
            key={`${item.quote}-${idx}`}
            className="ledger-band-item"
            aria-hidden={idx >= items.length ? "true" : undefined}
          >
            <span>{item.quote}</span>
            <span className="ledger-band-meta">{item.meta}</span>
            <AsteriskMark className="ledger-band-ast" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export type FlipCellItem = {
  front: string;
  back: string;
  emphasis?: "normal" | "low" | "ok";
};

/**
 * Struck giant word + 24-cell diagonal 3D flip matrix inspired by SENTI `#words`.
 */
export function WordFlipWall({
  struckWord,
  subtitleLines,
  note,
  cells,
}: {
  struckWord: string;
  subtitleLines: readonly string[];
  note: string;
  cells: readonly FlipCellItem[];
}) {
  const reduced = useMountedReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.85", "center 0.42"],
  });
  const strikeScale = useSpring(scrollYProgress, { stiffness: 210, damping: 30, restDelta: 0.001 });
  const cols = 6;

  return (
    <div ref={ref} className="word-wall-shell">
      <div className="word-wall-head">
        <h2 className="word-wall-title">
          <span className="word-wall-struck">
            {struckWord}
            <motion.span
              className="word-wall-strike"
              style={reduced ? { scaleX: 1 } : { scaleX: strikeScale }}
              aria-hidden="true"
            />
          </span>
          <SteppedHeading lines={subtitleLines} as="span" className="word-wall-sub" accentLast />
        </h2>
        <span className="word-wall-ast">
          <AsteriskMark tickOnView />
        </span>
      </div>

      <ul className="word-wall-grid" aria-label="Workforce signals tracked explicitly">
        {cells.map((cell, index) => {
          const col = index % cols;
          const row = Math.floor(index / cols);
          const diagDelay = Math.min(0.6, (col + row) * 0.045);

          if (reduced) {
            return (
              <li key={`${cell.back}-${index}`} className={`word-wall-cell ${cell.emphasis ?? "normal"}`}>
                <span className="word-wall-back">{cell.back}</span>
              </li>
            );
          }

          return (
            <li key={`${cell.back}-${index}`} className={`word-wall-cell ${cell.emphasis ?? "normal"}`}>
              <motion.span
                className="word-wall-front"
                aria-hidden="true"
                initial={{ rotateX: 0 }}
                whileInView={{ rotateX: 90 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.24, delay: diagDelay, ease: [0.33, 0, 0.67, 0.33] }}
              >
                {cell.front}
              </motion.span>
              <motion.span
                className="word-wall-back"
                initial={{ rotateX: -90 }}
                whileInView={{ rotateX: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.28, delay: diagDelay + 0.16, ease: [0.33, 0.67, 0.67, 1] }}
              >
                {cell.back}
              </motion.span>
            </li>
          );
        })}
      </ul>

      <p className="word-wall-note">
        <AsteriskMark className="word-wall-note-ast" tickOnView />
        <span>{note}</span>
      </p>
    </div>
  );
}

export type LedgerRowItem = {
  code: string;
  title: string;
  detail: string;
  metric: string;
};

/**
 * 25/75 numbered ledger with sticky giant numeral and moving highlight bar across ruled rows.
 */
export function InteractiveLedger({
  numeral,
  subtitleLines,
  lead,
  rows,
  footerNote,
  footerAction,
}: {
  numeral: string;
  subtitleLines: readonly string[];
  lead: string;
  rows: readonly LedgerRowItem[];
  footerNote: string;
  footerAction: ReactNode;
}) {
  const reduced = useMountedReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const ledgerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ledgerRef,
    offset: ["start 0.68", "end 0.42"],
  });

  useEffect(() => {
    return scrollYProgress.on("change", (v) => {
      if (v <= 0.02 || v >= 0.98) return;
      const idx = Math.min(rows.length - 1, Math.max(0, Math.floor(v * rows.length)));
      setActiveIndex(idx);
    });
  }, [scrollYProgress, rows.length]);

  return (
    <div className="ledger-split">
      <div className="ledger-num-col">
        <p className="ledger-numeral">{numeral}</p>
      </div>
      <div className="ledger-main-col">
        <div className="ledger-intro">
          <SteppedHeading lines={subtitleLines} as="h2" accentLast />
          <p className="editorial-body">{lead}</p>
        </div>

        <div ref={ledgerRef} className="ledger-rows">
          {rows.map((row, idx) => {
            const isLit = idx === activeIndex;
            return (
              <div
                key={row.code}
                className={`ledger-row ${isLit ? "is-lit" : ""}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onFocus={() => setActiveIndex(idx)}
                tabIndex={0}
              >
                {isLit && (
                  <motion.span
                    layoutId={reduced ? undefined : "leaveos-ledger-arm"}
                    className="ledger-arm"
                    transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 34 }}
                    aria-hidden="true"
                  />
                )}
                <span className="ledger-row-code">{row.code}</span>
                <strong className="ledger-row-title">{row.title}</strong>
                <span className="ledger-row-detail">{row.detail}</span>
                <span className="ledger-row-metric">{row.metric}</span>
              </div>
            );
          })}
        </div>

        <div className="ledger-foot">
          <div className="ledger-foot-meta">
            <span className="ledger-foot-price">{footerNote}</span>
          </div>
          {footerAction}
        </div>
      </div>
    </div>
  );
}

/**
 * Giant footer wordmark that arrives slightly expanded and settles cleanly on scroll ("exhale").
 */
export function ExhaleWordmark({ text }: { text: string }) {
  const reduced = useMountedReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.98", "end 0.86"],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });
  const scaleX = useTransform(smooth, [0, 1], [1.075, 1]);
  const y = useTransform(smooth, [0, 1], ["14%", "0%"]);

  if (reduced) {
    return (
      <div ref={ref} className="footer-exhale-wrap">
        <p className="footer-exhale-mark">{text}</p>
      </div>
    );
  }

  return (
    <div ref={ref} className="footer-exhale-wrap">
      <motion.p className="footer-exhale-mark" style={{ scaleX, y, transformOrigin: "0% 50%" }}>
        {text}
      </motion.p>
    </div>
  );
}

/**
 * Staircase-offset row reveal inspired by SENTI `#live` schedule rows.
 */
export function StaircaseRow({
  children,
  index,
  className = "",
}: {
  children: ReactNode;
  index: number;
  className?: string;
}) {
  const reduced = useMountedReducedMotion();
  if (reduced) {
    return <li className={className}>{children}</li>;
  }
  const offset = Math.min(72, (index + 1) * 16);
  return (
    <motion.li
      className={className}
      initial={{ opacity: 0.15, x: offset }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.5, delay: index * 0.04, ease: EASE_EDITORIAL }}
    >
      {children}
    </motion.li>
  );
}
