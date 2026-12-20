import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { usePwaInstall } from "./usePwaInstall";

export function InstallPrompt() {
  const { t } = useTranslation();
  const { isIOS, showBanner, install, dismiss } = usePwaInstall();

  return (
    <AnimatePresence>
      {showBanner && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-white/15 bg-neutral-900 px-4 py-3 shadow-2xl"
        >
          <div className="flex min-w-0 items-center gap-3">
            <svg
              viewBox="0 0 24 24"
              className="size-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="m7 10 5 5 5-5" />
              <path d="M12 15V3" />
            </svg>
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold">{t("install.title")}</span>
              <span className="truncate text-xs text-neutral-400">
                {isIOS ? (
                  <>
                    {t("install.iosShare")} <strong>{t("install.iosAdd")}</strong>
                  </>
                ) : (
                  t("install.subtitle")
                )}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!isIOS && (
              <button
                type="button"
                onClick={() => void install()}
                className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-neutral-950 transition hover:bg-neutral-200"
              >
                {t("install.action")}
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              aria-label={t("install.dismiss")}
              className="text-sm text-neutral-500 transition hover:text-neutral-300"
            >
              ✕
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
