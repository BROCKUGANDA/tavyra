"use client";
/**
 * TAVYRA layout primitive — standard portal page frame.
 * Applies the sanctioned route transition respecting the motion preference.
 */
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { useTavyraPrefs } from "@tavyra/theme";

const VIEW_TRANSITION = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.24, ease: [0, 0, 0.2, 1] as const },
};

export function ViewFrame({ children }: { children: ReactNode }) {
  const { motionEnabled } = useTavyraPrefs();
  return (
    <motion.div
      {...(motionEnabled ? VIEW_TRANSITION : { initial: false, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } })}
      className="flex flex-col gap-10"
    >
      {children}
    </motion.div>
  );
}
