import { expect, test } from "vitest";
import i18n from "../i18n";
import enUS from "../locales/en-US.json";
import esMX from "../locales/es-MX.json";

function keys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

test("both locales have the same keys", () => {
  expect(keys(enUS).sort()).toEqual(keys(esMX).sort());
});

test("switching language updates translations and the document", async () => {
  await i18n.changeLanguage("en-US");
  expect(i18n.t("app.title")).toBe("Habits");
  expect(document.documentElement.lang).toBe("en-US");
  expect(document.title).toBe("Habits");
  expect(i18n.t("detail.checkCount", { count: 1 })).toBe("1 check");
  expect(i18n.t("detail.checkCount", { count: 3 })).toBe("3 checks");

  await i18n.changeLanguage("es-MX");
  expect(i18n.t("app.title")).toBe("Hábitos");
  expect(document.documentElement.lang).toBe("es-MX");
  expect(document.title).toBe("Hábitos");
  expect(i18n.t("detail.checkCount", { count: 1 })).toBe("1 registro");
  expect(i18n.t("detail.checkCount", { count: 3 })).toBe("3 registros");
});
