import { useSyncExternalStore } from "react";

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "habits.installDismissedAt";

// shortcut: a stored date disables the banner forever; add a cooldown when needed.
const wasDismissed = () => localStorage.getItem(DISMISSED_KEY) !== null;

const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as { standalone?: boolean }).standalone === true;

const isIOSDevice = () => {
  const ua = navigator.userAgent;
  return (
    (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) &&
    !("MSStream" in window)
  );
};

interface State {
  prompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  dismissed: boolean;
}

let state: State = { prompt: null, isInstalled: false, isIOS: false, dismissed: false };
let initialized = false;
const listeners = new Set<() => void>();

function update(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => state;

function init() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  state = {
    ...state,
    isInstalled: standalone(),
    isIOS: isIOSDevice(),
    dismissed: wasDismissed(),
  };
}

// Chrome fires beforeinstallprompt once, right after load, before React mounts.
// Capture it at module scope so a late-mounting banner or settings card sees it.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  update({ prompt: event as BeforeInstallPromptEvent });
});

window.addEventListener("appinstalled", () => update({ isInstalled: true, prompt: null }));

export function resetInstallPrompt() {
  initialized = false;
  update({ prompt: null, isInstalled: false, isIOS: false, dismissed: false });
}

export function usePwaInstall() {
  init();
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  async function install() {
    const prompt = state.prompt;
    if (!prompt) return false;

    update({ prompt: null });
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;

    if (outcome === "accepted") {
      update({ isInstalled: true });
    } else if (outcome === "dismissed") {
      dismiss();
    }
    return outcome === "accepted";
  }

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, new Date().toISOString());
    update({ dismissed: true });
  }

  const canPrompt = snapshot.prompt !== null;
  const showBanner = !snapshot.isInstalled && !snapshot.dismissed && (canPrompt || snapshot.isIOS);

  return { ...snapshot, canPrompt, showBanner, install, dismiss };
}
