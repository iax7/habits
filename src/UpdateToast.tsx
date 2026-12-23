import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const KEY = "habits.build";

type Build = { version: string; commit: string };

/** Whether this build differs from the last one the device loaded. Records the new one. */
export function checkUpdated(now: Build): boolean {
  let previous: string | null;
  try {
    previous = localStorage.getItem(KEY);
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch {
    return false;
  }
  if (!previous) return false;
  try {
    const last = JSON.parse(previous) as Partial<Build>;
    if (typeof last.version !== "string" || typeof last.commit !== "string") return false;
    return last.version !== now.version || last.commit !== now.commit;
  } catch {
    return false;
  }
}

export function UpdateToast({ initiallyVisible }: { initiallyVisible: boolean }) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(initiallyVisible);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          onClick={() => setVisible(false)}
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={reduce ? { duration: 0 } : undefined}
          className="fixed inset-x-4 top-4 z-50 mx-auto w-fit cursor-pointer rounded-full border border-white/15 bg-neutral-900 px-4 py-2 text-sm text-neutral-200 shadow-2xl"
        >
          {t("update.ready")}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
