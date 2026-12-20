import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import i18n from "../i18n";
import { InstallPrompt } from "../InstallPrompt";
import { Settings } from "../Settings";
import { resetInstallPrompt } from "../usePwaInstall";

vi.mock("../build-info", () => ({
  buildInfo: { version: "0.0.0", commit: "test", date: "2026-01-01T00:00:00.000Z" },
}));

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const originalUserAgent = navigator.userAgent;
const defaultMatchMedia = window.matchMedia;

afterEach(() => {
  Object.defineProperty(navigator, "userAgent", { value: originalUserAgent, configurable: true });
  window.matchMedia = defaultMatchMedia;
});

beforeEach(() => {
  resetInstallPrompt();
  localStorage.clear();
});

function setUserAgent(value: string) {
  Object.defineProperty(navigator, "userAgent", { value, configurable: true });
}

function setStandalone() {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: query === "(display-mode: standalone)",
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

function fireInstallPrompt(outcome: "accepted" | "dismissed") {
  const prompt = vi.fn().mockResolvedValue(undefined);
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt(): Promise<void>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
  };
  event.prompt = prompt;
  event.userChoice = Promise.resolve({ outcome });
  act(() => {
    window.dispatchEvent(event);
  });
  return { prompt, event };
}

test("stays hidden when the browser offers no prompt", () => {
  render(<InstallPrompt />);
  expect(screen.queryByText("Instalar app")).toBeNull();
});

test("shows a prompt that fired before the component mounted", () => {
  fireInstallPrompt("accepted");
  render(<InstallPrompt />);
  expect(screen.getByText("Instalar app")).toBeTruthy();
});

test("installs from the browser prompt and hides afterwards", async () => {
  render(<InstallPrompt />);
  const { prompt } = fireInstallPrompt("accepted");
  expect(screen.getByText("Instalar app")).toBeTruthy();

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Instalar" }));
  });

  expect(prompt).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByText("Instalar app")).toBeNull());
});

test("hides when the prompt is dismissed", async () => {
  render(<InstallPrompt />);
  fireInstallPrompt("dismissed");

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Instalar" }));
  });

  await waitFor(() => expect(screen.queryByText("Instalar app")).toBeNull());
  expect(localStorage.getItem("habits.installDismissedAt")).toBeTruthy();
});

test("tells iOS users how to add it to the home screen", () => {
  setUserAgent(IPHONE_UA);
  render(<InstallPrompt />);

  expect(screen.getByText(/Añadir a pantalla de inicio/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Instalar" })).toBeNull();
});

test("dismisses the banner on close", async () => {
  render(<InstallPrompt />);
  fireInstallPrompt("accepted");

  fireEvent.click(screen.getByRole("button", { name: "Descartar" }));

  await waitFor(() => expect(screen.queryByText("Instalar app")).toBeNull());
  expect(localStorage.getItem("habits.installDismissedAt")).toBeTruthy();
});

test("stays hidden when it was dismissed on an earlier visit", () => {
  localStorage.setItem("habits.installDismissedAt", "2026-12-12T08:00:00.000Z");
  render(<InstallPrompt />);
  fireInstallPrompt("accepted");

  expect(screen.queryByText("Instalar app")).toBeNull();
});

test("renders in the selected language", async () => {
  await i18n.changeLanguage("en-US");
  try {
    fireInstallPrompt("accepted");
    render(<InstallPrompt />);

    expect(screen.getByText("Install app")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Install" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeTruthy();
  } finally {
    await i18n.changeLanguage("es-MX");
  }
});

test("stays hidden when already running as an installed app", () => {
  setStandalone();
  render(<InstallPrompt />);
  fireInstallPrompt("accepted");

  expect(screen.queryByText("Instalar app")).toBeNull();
});

test("offers installation from settings and reflects the installed state", async () => {
  const user = { id: 1, name: "Ada", email: null, avatarUrl: null };
  render(
    <Settings user={user} onBack={() => {}} onImported={async () => {}} onDeleted={() => {}} />,
  );
  expect(screen.getByText("La instalación no está disponible en este navegador.")).toBeTruthy();

  const { prompt } = fireInstallPrompt("accepted");
  expect(screen.getByText(/Instala Hábitos en este dispositivo/)).toBeTruthy();

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Instalar" }));
  });

  expect(prompt).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.getByText(/Hábitos ya está instalada/)).toBeTruthy());
});
