import type { Backup } from "../shared/backup";
import {
  OfflineError,
  cachedState,
  cachedUsers,
  clearUserState,
  createLocalHabit,
  deleteLocalHabit,
  loadDetail,
  loadState,
  loadUsers,
  rememberUsers,
  saveHabit,
  status,
  subscribe,
  toggleCheck,
  type Status,
} from "./offline";
import type { HabitDetail, HabitsResponse, User } from "./types";

let activeUserId: number | null = null;

export function setActiveUser(id: number | null) {
  activeUserId = id;
}

function uid(): number {
  if (activeUserId === null) throw new Error("no active user");
  return activeUserId;
}

export { OfflineError, cachedState, cachedUsers, clearUserState, rememberUsers, status, subscribe };
export type { Status };

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new OfflineError(`${res.status} ${await res.text()}`, res.status);
  return res.json() as Promise<T>;
}

export const getUsers = () => loadUsers();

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
  fetch(`/api/users/${id}`, { method: "DELETE" })
    .then(json<{ ok: boolean }>)
    .then((res) => {
      clearUserState(id);
      return res;
    });

export const exportUrl = (userId: number) => `/api/users/${userId}/export`;

export const getHabits = (force = false) => loadState(uid(), force);

export const getHabit = (id: number) => loadDetail(uid(), id);

export async function updateHabit(
  id: number,
  body: { name: string; quota: number; color: string },
): Promise<void> {
  saveHabit(uid(), id, body);
}

export async function setArchived(id: number, archived: boolean): Promise<void> {
  saveHabit(uid(), id, { archived });
}

export async function deleteHabit(id: number): Promise<void> {
  deleteLocalHabit(uid(), id);
}

export async function createHabit(body: {
  name: string;
  quota: number;
  color: string;
}): Promise<number> {
  return createLocalHabit(uid(), body);
}

export async function setCheck(id: number, day: string, on: boolean): Promise<void> {
  toggleCheck(uid(), id, day, on);
}

export async function importBackup(backup: Backup) {
  if (!navigator.onLine) throw new OfflineError("Sin conexión");
  return fetch(`/api/users/${uid()}/import`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(backup),
  }).then(json<{ habits: number; checks: number }>);
}

export type { HabitDetail, HabitsResponse };
