import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as { standalone?: boolean }).standalone === true;

// Chrome fires beforeinstallprompt once, right after load, before React mounts.
// Capture it at module scope so a late-mounting banner still sees it.
let pendingPrompt: BeforeInstallPromptEvent | null = null;
const watchers = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();

const DISMISSED_KEY = "habits.installDismissedAt";

// shortcut: a stored date disables the banner forever; add a cooldown when needed.
const wasDismissed = () => localStorage.getItem(DISMISSED_KEY) !== null;

function setPendingPrompt(prompt: BeforeInstallPromptEvent | null) {
  pendingPrompt = prompt;
  watchers.forEach((watch) => watch(prompt));
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  setPendingPrompt(event as BeforeInstallPromptEvent);
});

window.addEventListener("appinstalled", () => setPendingPrompt(null));

export function resetInstallPrompt() {
  setPendingPrompt(null);
}

export function InstallPrompt() {
  const { t } = useTranslation();
  const [deferredPrompt, setDeferredPrompt] = useState(pendingPrompt);
  const [isIOS, setIsIOS] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(wasDismissed);

  useEffect(() => {
    const ua = navigator.userAgent;
    setIsIOS(
      (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) &&
        !("MSStream" in window),
    );

    if (standalone()) {
      setIsInstalled(true);
      return;
    }

    watchers.add(setDeferredPrompt);
    const onAppInstalled = () => setIsInstalled(true);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      watchers.delete(setDeferredPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function install() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") setIsInstalled(true);
    setPendingPrompt(null);
  }

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, new Date().toISOString());
    setDismissed(true);
  }

  const visible = !isInstalled && !dismissed && (deferredPrompt !== null || isIOS);

  return (
    <AnimatePresence>
      {visible && (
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
