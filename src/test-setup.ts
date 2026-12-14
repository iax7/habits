import { cleanup } from "@testing-library/react";
import { afterEach, beforeAll } from "vitest";
import i18n from "./i18n";

afterEach(cleanup);

// Explicit language: tests must not depend on the runner's locale detection.
beforeAll(async () => {
  await i18n.changeLanguage("es-MX");
});

// jsdom has no matchMedia; the component uses it to detect standalone mode.
window.matchMedia = (query: string): MediaQueryList => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
});
