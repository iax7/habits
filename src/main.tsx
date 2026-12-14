import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./i18n";
import App from "./App";
import { buildInfo } from "./build-info";
import { UpdateToast, checkUpdated } from "./UpdateToast";
import "./index.css";

let reloading = false;

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });

  void navigator.serviceWorker.ready.then((registration) => {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void registration.update();
    });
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
