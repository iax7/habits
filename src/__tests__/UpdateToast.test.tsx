import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { UpdateToast, checkUpdated } from "../UpdateToast";

const build = { version: "0.7.0", commit: "abc123" };

beforeEach(() => {
  localStorage.clear();
});

test("the first load stores the build without reporting an update", () => {
  expect(checkUpdated(build)).toBe(false);
  expect(JSON.parse(localStorage.getItem("habits.build")!)).toEqual(build);
});

test("loading the same build again is not an update", () => {
  checkUpdated(build);
  expect(checkUpdated(build)).toBe(false);
});

test("a different version is an update", () => {
  checkUpdated(build);
  expect(checkUpdated({ version: "0.8.0", commit: "abc123" })).toBe(true);
});

test("a different commit is an update", () => {
  checkUpdated(build);
  expect(checkUpdated({ version: "0.7.0", commit: "def456" })).toBe(true);
});

test("an unreadable stored build is not an update", () => {
  localStorage.setItem("habits.build", "{oops");
  expect(checkUpdated(build)).toBe(false);
});

test("the toast shows only when the build changed", () => {
  const { unmount } = render(<UpdateToast initiallyVisible />);
  expect(screen.getByRole("status").textContent).toBe("Aplicación actualizada");
  unmount();

  render(<UpdateToast initiallyVisible={false} />);
  expect(screen.queryByRole("status")).toBeNull();
});
