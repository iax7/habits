import type { Backup } from "../shared/backup";
import type { Habit, HabitDetail, HabitsResponse, User } from "./types";

let activeUserId: number | null = null;

export function setActiveUser(id: number | null) {
  activeUserId = id;
}

function habitsPath(suffix = ""): string {
  if (activeUserId === null) throw new Error("sin usuario activo");
  return `/api/users/${activeUserId}/habits${suffix}`;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

export const getUsers = () => fetch("/api/users").then(json<User[]>);

export const createUser = (body: { name: string; email: string | null }) =>
  fetch("/api/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then(json<User>);

export const updateUser = (id: number, body: { name: string; email: string | null }) =>
  fetch(`/api/users/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then(json<User>);

export const deleteUser = (id: number) =>
  fetch(`/api/users/${id}`, { method: "DELETE" }).then(json<{ ok: boolean }>);

export const exportUrl = (userId: number) => `/api/users/${userId}/export`;

export const getHabits = () => fetch(habitsPath()).then(json<HabitsResponse>);

export const getHabit = (id: number) => fetch(habitsPath(`/${id}`)).then(json<HabitDetail>);

export const updateHabit = (id: number, body: { name: string; quota: number; color: string }) =>
  fetch(habitsPath(`/${id}`), {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then(json<Habit>);

export const setArchived = (id: number, archived: boolean) =>
  fetch(habitsPath(`/${id}`), {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ archived }),
  }).then(json<Habit>);

export const deleteHabit = (id: number) =>
  fetch(habitsPath(`/${id}`), { method: "DELETE" }).then(json<{ ok: boolean }>);

export const createHabit = (body: { name: string; quota: number; color: string }) =>
  fetch(habitsPath(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then(json<Habit>);

export const setCheck = (id: number, day: string, on: boolean) =>
  fetch(habitsPath(`/${id}/checks/${day}`), { method: on ? "PUT" : "DELETE" }).then(
    json<{ ok: boolean }>,
  );

export const importBackup = (backup: Backup) => {
  if (activeUserId === null) throw new Error("sin usuario activo");
  return fetch(`/api/users/${activeUserId}/import`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(backup),
  }).then(json<{ habits: number; checks: number }>);
};
