"use client";

import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { motion, useAnimationControls } from "motion/react";

export function LampToggle({ theme, onToggle }: { theme: string; onToggle: () => void }) {
  const isDark = theme === "dark";
  const controls = useAnimationControls();
  const [pulling, setPulling] = useState(false);

  async function triggerPull() {
    if (pulling) return;
    setPulling(true);
    onToggle();
    await controls.start({
      y: [0, 18, -4, 0],
      transition: { duration: 0.42, times: [0, 0.35, 0.72, 1], ease: [0.22, 1, 0.36, 1] },
    });
    setPulling(false);
  }

  return (
    <div className="lamp-wrap">
      <button
        type="button"
        className={`lamp-button ${isDark ? "is-night" : "is-day"}`}
        onClick={triggerPull}
        aria-label={isDark ? "Pull cord to switch to day mode" : "Pull cord to switch to night mode"}
        aria-pressed={isDark}
        title={isDark ? "Night mode — pull cord for Day" : "Day mode — pull cord for Night"}
      >
        <span className="lamp-shade" aria-hidden="true">
          <span className="lamp-bulb">
            {isDark ? <Moon size={12} strokeWidth={2.2} /> : <Sun size={12} strokeWidth={2.2} />}
          </span>
        </span>
        <motion.span
          className="lamp-cord"
          animate={controls}
          drag="y"
          dragConstraints={{ top: 0, bottom: 22 }}
          dragElastic={0.2}
          dragSnapToOrigin
          onDragEnd={(_, info) => {
            if (info.offset.y > 10) triggerPull();
          }}
          aria-hidden="true"
        >
          <span className="lamp-string" />
          <span className="lamp-knob" />
        </motion.span>
      </button>
      <span className="lamp-label" aria-hidden="true">{isDark ? "Night" : "Day"}</span>
    </div>
  );
}
