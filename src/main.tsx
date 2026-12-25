import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./i18n";
import App from "./App";
import { buildInfo } from "./build-info";
import { UpdateToast, checkUpdated } from "./UpdateToast";
import "./index.css";

const UPDATE_CHECK_INTERVAL = 15 * 60 * 1000;
let reloading = false;
let hasController = false;

if ("serviceWorker" in navigator) {
  hasController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // The first claim installs a controller on a fresh visit; only reload for updates.
    if (!hasController) {
      hasController = true;
      return;
    }
    if (reloading) return;
    reloading = true;
    location.reload();
  });

  void navigator.serviceWorker.ready.then((registration) => {
    const checkForUpdate = () => {
      void registration.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") checkForUpdate();
    });
    window.addEventListener("focus", checkForUpdate);
    window.setInterval(() => {
      if (document.visibilityState === "visible") checkForUpdate();
    }, UPDATE_CHECK_INTERVAL);
    checkForUpdate();
  });
}

// Before React mounts: StrictMode renders effects twice, and this must run once.
const updated = checkUpdated(buildInfo);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <UpdateToast initiallyVisible={updated} />
  </StrictMode>,
);
