import {
  countPending,
  createHabit as addCreate,
  detailView,
  editHabit as applyEdit,
  emptyPending,
  reconcilePending,
  removeHabit as applyRemove,
  setCheck as applyCheck,
  viewState,
  type HabitEdit,
  type HabitRecord,
  type Pending,
} from "../shared/pending";
import { localDay } from "../shared/date";
import type { HabitDetail, HabitsResponse, User } from "./types";

const VERSION = 1;
const USERS_KEY = "habits.users";
const stateKey = (userId: number) => `habits.state.${userId}`;

type Stored = { version: number; habits: HabitRecord[]; pending: Pending };

export type SyncError =
  | "sync.userGone"
  | "sync.failed"
  | "sync.habitSave"
  | "sync.habitSaveRetry"
  | "sync.editSave"
  | "sync.editSaveRetry"
  | "sync.checkSave"
  | "sync.checkSaveRetry"
  | "sync.deleteRetry";

export type Status = {
  offline: boolean;
  syncing: boolean;
  pending: number;
  error: SyncError | null;
};

export class OfflineError extends Error {
  status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.status = status;
  }
}

let offline = false;
let syncing = false;
let lastError: SyncError | null = null;
const inFlight = new Map<number, Promise<boolean>>();
const again = new Set<number>();
const inflightCreates = new Set<number>();
const listeners = new Set<() => void>();
const DEVICE = Math.floor(Math.random() * 1000);
let lastCreateId = 0;

/** Time-ordered, one per device: the list keeps creation order and ids never repeat here. */
function nextCreateId(): number {
  lastCreateId = Math.max(Date.now() * 1000 + DEVICE, lastCreateId + 1);
  return lastCreateId;
}

function emit() {
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function status(userId: number | null): Status {
  const stored = userId === null ? null : readState(userId);
  return {
    offline,
    syncing,
    pending: stored ? countPending(stored.pending) : 0,
    error: lastError,
  };
}

// ---- storage -------------------------------------------------------------------

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or a full quota: the app keeps working online.
  }
}

function readState(userId: number): Stored | null {
  const stored = readJSON<Stored>(stateKey(userId));
  if (!stored || stored.version !== VERSION || !Array.isArray(stored.habits)) return null;
  const pending = stored.pending;
  return {
    version: VERSION,
    habits: stored.habits,
    pending: {
      creates: pending?.creates ?? {},
      edits: pending?.edits ?? {},
      deletes: pending?.deletes ?? {},
      checks: pending?.checks ?? {},
    },
  };
}

function writeState(userId: number, stored: Stored) {
  writeJSON(stateKey(userId), stored);
}

function update(userId: number, change: (stored: Stored) => void): Stored | null {
  const stored = readState(userId);
  if (!stored) return null;
  change(stored);
  writeState(userId, stored);
  emit();
  return stored;
}

export function cachedUsers(): User[] | null {
  const users = readJSON<User[]>(USERS_KEY);
  return Array.isArray(users) ? users : null;
}

export function rememberUsers(users: User[]) {
  writeJSON(USERS_KEY, users);
}

export function clearUserState(userId: number) {
  try {
    localStorage.removeItem(stateKey(userId));
  } catch {
    // Nothing to do: the server copy is already gone.
  }
}

export function cachedState(userId: number): HabitsResponse | null {
  const stored = readState(userId);
  return stored ? viewState(stored.habits, stored.pending, localDay()) : null;
}

export function cachedDetail(userId: number, id: number): HabitDetail | null {
  const stored = readState(userId);
  return stored ? detailView(stored.habits, stored.pending, id, localDay()) : null;
}

// ---- network -------------------------------------------------------------------

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...init, signal: AbortSignal.timeout(4000) });
  if (!response.ok) {
    throw new OfflineError(`${response.status} ${await response.text()}`, response.status);
  }
  return response.json() as Promise<T>;
}

const isNetworkError = (error: unknown) => !(error instanceof OfflineError);
const isPermanent = (error: unknown) =>
  error instanceof OfflineError &&
  error.status !== null &&
  error.status >= 400 &&
  error.status < 500;

// ---- loading -------------------------------------------------------------------

export async function loadUsers(): Promise<User[]> {
  const cached = cachedUsers();
  if (!navigator.onLine) {
    offline = true;
    emit();
    if (cached) return cached;
    throw new OfflineError("Sin conexión");
  }
  try {
    const users = await request<User[]>("/api/users");
    rememberUsers(users);
    if (offline) {
      offline = false;
      emit();
    }
    return users;
  } catch (error) {
    if (isNetworkError(error)) {
      offline = true;
      emit();
    }
    if (cached) return cached;
    throw error;
  }
}

export async function loadState(userId: number, force = false): Promise<HabitsResponse> {
  const cached = cachedState(userId);
  if (!navigator.onLine && !force) {
    offline = true;
    emit();
    if (cached) return cached;
    throw new OfflineError("Sin conexión");
  }
  const synced = await sync(userId, false, force);
  const after = cachedState(userId);
  if (after) return after;
  if (!synced) throw new OfflineError("Sin conexión");
  throw new OfflineError("No se pudo cargar");
}

export async function loadDetail(userId: number, id: number): Promise<HabitDetail> {
  const cached = cachedDetail(userId, id);
  if (cached) return cached;
  if (!navigator.onLine) {
    offline = true;
    emit();
    throw new OfflineError("Sin conexión");
  }
  await sync(userId);
  const after = cachedDetail(userId, id);
  if (after) return after;
  throw new OfflineError("404 no encontrado", 404);
}

// ---- local changes -------------------------------------------------------------

export function toggleCheck(userId: number, id: number, day: string, on: boolean) {
  update(userId, (stored) => {
    stored.pending = applyCheck(stored.pending, id, day, on);
  });
  schedule(userId);
}

export function saveHabit(userId: number, id: number, patch: HabitEdit) {
  update(userId, (stored) => {
    stored.pending = applyEdit(stored.pending, id, patch);
  });
  schedule(userId);
}

export function createLocalHabit(
  userId: number,
  body: { name: string; quota: number; color: string },
): number {
  // Time-ordered so the list keeps creation order; the server accepts it as the row id.
  const id = nextCreateId();
  update(userId, (stored) => {
    stored.pending = addCreate(stored.pending, {
      id,
      name: body.name,
      quota: body.quota,
      color: body.color,
      createdAt: new Date().toISOString(),
      archivedAt: null,
      checkedDays: [],
    });
  });
  schedule(userId);
  return id;
}

export function deleteLocalHabit(userId: number, id: number) {
  update(userId, (stored) => {
    stored.pending = applyRemove(stored.pending, id, {
      onServer: stored.habits.some((habit) => habit.id === id),
      creating: inflightCreates.has(id),
    });
  });
  schedule(userId);
}

function schedule(userId: number) {
  if (!navigator.onLine) {
    if (!offline) {
      offline = true;
      emit();
    }
    return;
  }
  void sync(userId, true);
}

// ---- sync ----------------------------------------------------------------------

export function sync(userId: number, follow = false, force = false): Promise<boolean> {
  const current = inFlight.get(userId);
  if (current) {
    // A local change arrived while this push was in flight: send again when it ends.
    if (follow) again.add(userId);
    return current;
  }
  const promise = runSync(userId, force).finally(() => {
    inFlight.delete(userId);
    if (again.delete(userId)) void sync(userId, true, force);
  });
  inFlight.set(userId, promise);
  return promise;
}

async function runSync(userId: number, force = false): Promise<boolean> {
  if (!navigator.onLine && !force) {
    offline = true;
    emit();
    return false;
  }

  syncing = true;
  emit();
  try {
    const stored = readState(userId) ?? {
      version: VERSION,
      habits: [],
      pending: emptyPending(),
    };
    const flushError = await flush(userId, stored);
    const state = await request<{ habits: HabitRecord[] }>(`/api/users/${userId}/state`);
    replaceBase(userId, state.habits);
    offline = false;
    lastError = flushError;
    return true;
  } catch (error) {
    if (isNetworkError(error)) {
      offline = true;
      lastError = null;
    } else if (error instanceof OfflineError && error.status === 404) {
      lastError = "sync.userGone";
    } else {
      lastError = "sync.failed";
    }
    return false;
  } finally {
    syncing = false;
    emit();
  }
}

function replaceBase(userId: number, habits: HabitRecord[]) {
  const stored = readState(userId);
  if (!stored) {
    writeState(userId, { version: VERSION, habits, pending: emptyPending() });
    emit();
    return;
  }
  update(userId, (state) => {
    state.habits = habits;
    state.pending = reconcilePending(habits, state.pending);
  });
}

/** Sends every pending change. Returns the message for anything that could not be saved. */
async function flush(userId: number, snapshot: Stored): Promise<SyncError | null> {
  let error: SyncError | null = null;
  const createdNow = new Set<number>();

  for (const key of Object.keys(snapshot.pending.creates)) {
    const id = Number(key);
    const record = snapshot.pending.creates[id];
    inflightCreates.add(id);
    try {
      await request(`/api/users/${userId}/habits`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: record.id,
          name: record.name,
          quota: record.quota,
          color: record.color,
        }),
      });
      createdNow.add(id);
    } catch (caught) {
      if (isPermanent(caught)) {
        update(userId, (stored) => {
          delete stored.pending.creates[id];
          for (const check of Object.keys(stored.pending.checks)) {
            if (check.startsWith(`${id}:`)) delete stored.pending.checks[check];
          }
        });
        error = "sync.habitSave";
      } else if (isNetworkError(caught)) {
        throw caught;
      } else {
        error = "sync.habitSaveRetry";
      }
    } finally {
      inflightCreates.delete(id);
    }
  }

  for (const key of Object.keys(snapshot.pending.edits)) {
    const id = Number(key);
    if (readState(userId)?.pending.creates[id] && !createdNow.has(id)) continue;
    try {
      await request(`/api/users/${userId}/habits/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(snapshot.pending.edits[id]),
      });
    } catch (caught) {
      if (isPermanent(caught)) {
        update(userId, (stored) => {
          delete stored.pending.edits[id];
        });
        error = "sync.editSave";
      } else if (isNetworkError(caught)) {
        throw caught;
      } else {
        error = "sync.editSaveRetry";
      }
    }
  }

  for (const key of Object.keys(snapshot.pending.checks)) {
    const at = key.indexOf(":");
    const id = Number(key.slice(0, at));
    const day = key.slice(at + 1);
    if (readState(userId)?.pending.creates[id] && !createdNow.has(id)) continue;
    try {
      await request(`/api/users/${userId}/habits/${id}/checks/${day}`, {
        method: snapshot.pending.checks[key] ? "PUT" : "DELETE",
      });
    } catch (caught) {
      if (isPermanent(caught)) {
        update(userId, (stored) => {
          delete stored.pending.checks[key];
        });
        error = "sync.checkSave";
      } else if (isNetworkError(caught)) {
        throw caught;
      } else {
        error = "sync.checkSaveRetry";
      }
    }
  }

  for (const key of Object.keys(snapshot.pending.deletes)) {
    const id = Number(key);
    try {
      await request(`/api/users/${userId}/habits/${id}`, { method: "DELETE" });
    } catch (caught) {
      if (isNetworkError(caught)) throw caught;
      if (!isPermanent(caught)) {
        error = "sync.deleteRetry";
        continue;
      }
      // 404 or another 4xx: the habit is already gone as far as this device cares.
    }
    update(userId, (stored) => {
      delete stored.pending.deletes[id];
    });
  }

  return error;
}
