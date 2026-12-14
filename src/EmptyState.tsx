import { motion } from "motion/react";
import { useTranslation } from "react-i18next";

export function EmptyState() {
  const { t } = useTranslation();
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col items-center rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-12 text-center"
    >
      <svg viewBox="0 0 120 120" className="size-28" aria-hidden>
        <motion.circle
          cx="60"
          cy="60"
          r="42"
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="6"
        />
        <motion.circle
          cx="60"
          cy="60"
          r="42"
          fill="none"
          stroke="#22c55e"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={264}
          transform="rotate(-90 60 60)"
          initial={{ strokeDashoffset: 264 }}
          animate={{ strokeDashoffset: 176 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.path
          d="M44 61l11 11 21-24"
          fill="none"
          stroke="#22c55e"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.5, ease: "easeOut" }}
        />
        <motion.circle
          cx="96"
          cy="30"
          r="4"
          fill="#fde68a"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.9 }}
          transition={{ delay: 0.55, type: "spring", stiffness: 400, damping: 18 }}
        />
        <motion.circle
          cx="24"
          cy="82"
          r="3"
          fill="#34d399"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.8 }}
          transition={{ delay: 0.65, type: "spring", stiffness: 400, damping: 18 }}
        />
      </svg>
      <p className="mt-4 max-w-xs text-sm leading-relaxed text-neutral-400">{t("app.empty")}</p>
    </motion.div>
  );
}
