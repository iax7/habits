import type { Habit, HabitsResponse } from "./types";

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

export const getHabits = () => fetch("/api/habits").then(json<HabitsResponse>);

export const createHabit = (body: { name: string; quota: number; color: string }) =>
  fetch("/api/habits", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then(json<Habit>);

export const setCheck = (id: number, day: string, on: boolean) =>
  fetch(`/api/habits/${id}/checks/${day}`, { method: on ? "PUT" : "DELETE" }).then(
    json<{ ok: boolean }>,
  );
