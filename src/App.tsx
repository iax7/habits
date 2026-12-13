import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import {
  cachedState,
  cachedUsers,
  clearUserState,
  createHabit,
  getHabits,
  getUsers,
  rememberUsers,
  setActiveUser,
  setCheck,
  status as syncStatus,
  subscribe,
  type Status,
} from "./api";
import { ConfirmDialog } from "./ConfirmDialog";
import { CreateHabit } from "./CreateHabit";
import { HabitCard } from "./HabitCard";
import { InstallPrompt } from "./InstallPrompt";
import { LoadError, Loading, OfflineEmpty } from "./Loading";
import { Settings } from "./Settings";
import type { Habit, User } from "./types";
import { UserAvatar } from "./UserAvatar";
import { UserPicker } from "./UserPicker";

// recharts only lives in HabitDetail, so keep it out of the initial bundle.
// Load it right away and mount it directly: going through React.lazy makes the
// first open wait for Suspense to reveal it, which delayed the data fetch.
const loadHabitDetail = () => import("./HabitDetail").then((m) => m.HabitDetail);

type HabitDetailView = ComponentType<{ id: number; onBack: () => void; onChanged: () => void }>;

const STORAGE_KEY = "habits.userId";

function storedUserId(): number | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  const id = raw ? Number(raw) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}

function habitIdFromPath(): number | null {
  const match = location.pathname.match(/^\/habit\/(\d+)$/);
  return match ? Number(match[1]) : null;
}

const settingsOpenFromPath = () => location.pathname === "/settings";
const usersOpenFromPath = () => location.pathname === "/users";

export default function App() {
  const [habitId, setHabitId] = useState(habitIdFromPath);
  const [settingsOpen, setSettingsOpen] = useState(settingsOpenFromPath);
  const [usersOpen, setUsersOpen] = useState(usersOpenFromPath);
  const [users, setUsers] = useState<User[] | null>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [state, setState] = useState<{
    today: string;
    days: string[];
    habits: Habit[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingUnmark, setPendingUnmark] = useState<Habit | null>(null);
  const [HabitDetailView, setHabitDetailView] = useState<HabitDetailView | null>(null);
  const [status, setStatus] = useState<Status>({
    offline: !navigator.onLine,
    syncing: false,
    pending: 0,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    void loadHabitDetail().then((component) => {
      if (!cancelled) setHabitDetailView(() => component);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const sync = () => {
      setHabitId(habitIdFromPath());
      setSettingsOpen(settingsOpenFromPath());
      setUsersOpen(usersOpenFromPath());
    };
    addEventListener("popstate", sync);
    return () => removeEventListener("popstate", sync);
  }, []);

  const loadUsers = useCallback(async () => {
    const apply = (list: User[]) => {
      setUsers(list);
      const stored = storedUserId();
      const user = stored === null ? undefined : list.find((u) => u.id === stored);
      if (user) {
        setActiveUser(user.id);
        setUserId(user.id);
      } else {
        localStorage.removeItem(STORAGE_KEY);
        setActiveUser(null);
        setUserId(null);
      }
    };
    // Show the known users at once; the request below only refreshes them.
    const cached = cachedUsers();
    if (cached) apply(cached);
    try {
      const list = await getUsers();
      apply(list);
      setError(null);
    } catch {
      setError("No se pudo cargar. Reintenta.");
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (!users) return;
    rememberUsers(users);
  }, [users]);

  useEffect(() => {
    const update = () => setStatus(syncStatus(userId));
    update();
    return subscribe(update);
  }, [userId]);

  const refresh = useCallback(
    async (force = false) => {
      if (userId === null) return;
      try {
        const res = await getHabits(force);
        setState(res);
        setError(null);
      } catch {
        if (!cachedState(userId)) setError("No se pudo cargar. Reintenta.");
      }
    },
    [userId],
  );

  const applyCache = useCallback(() => {
    if (userId === null) return;
    const cached = cachedState(userId);
    if (cached) setState(cached);
  }, [userId]);

  const onChanged = useCallback(() => {
    applyCache();
    void refresh();
  }, [applyCache, refresh]);

  useEffect(() => {
    if (userId === null) {
      setState(null);
      return;
    }
    setState(cachedState(userId));
    void refresh();
  }, [userId, refresh]);

  useEffect(() => {
    const onOnline = () => void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onFocus = () => void refresh();
    const onPageShow = () => void refresh();
    addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    addEventListener("focus", onFocus);
    addEventListener("pageshow", onPageShow);
    return () => {
      removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      removeEventListener("focus", onFocus);
      removeEventListener("pageshow", onPageShow);
    };
  }, [refresh]);

  async function applyToggle(habit: Habit, currentlyChecked: boolean) {
    if (!state) return;
    const { today } = state;

    setState(
      (prev) =>
        prev && {
          ...prev,
          habits: prev.habits.map((h) =>
            h.id === habit.id
              ? {
                  ...h,
                  checkedDays: currentlyChecked
                    ? h.checkedDays.filter((day) => day !== today)
                    : [...h.checkedDays, today],
                }
              : h,
          ),
        },
    );

    try {
      await setCheck(habit.id, today, !currentlyChecked);
    } finally {
      await refresh();
    }
  }

  function toggle(habit: Habit) {
    if (!state) return;
    if (habit.checkedDays.includes(state.today)) {
      setPendingUnmark(habit);
    } else {
      void applyToggle(habit, false);
    }
  }

  function openHabit(habit: Habit) {
    history.pushState({ habit: true }, "", `/habit/${habit.id}`);
    setHabitId(habit.id);
  }

  function closeHabit() {
    if (history.state?.habit) {
      history.back();
    } else {
      history.replaceState({}, "", "/");
      setHabitId(null);
    }
  }

  function openSettings() {
    history.pushState({ settings: true }, "", "/settings");
    setSettingsOpen(true);
  }

  function closeSettings() {
    if (history.state?.settings) {
      history.back();
    } else {
      history.replaceState({}, "", "/");
      setSettingsOpen(false);
    }
  }

  function openUsers() {
    history.pushState({ users: true }, "", "/users");
    setUsersOpen(true);
  }

  function closeUsers() {
    if (history.state?.users) {
      history.back();
    } else {
      history.replaceState({}, "", "/");
      setUsersOpen(false);
    }
  }

  function selectUser(user: User) {
    localStorage.setItem(STORAGE_KEY, String(user.id));
    setActiveUser(user.id);
    if (user.id === userId) {
      void refresh();
    } else {
      setUserId(user.id);
      setState(cachedState(user.id));
      setPendingUnmark(null);
    }
    if (usersOpen) closeUsers();
  }

  function handleUserSaved(user: User, isNew: boolean) {
    setUsers((prev) => {
      if (!prev) return [user];
      return isNew ? [...prev, user] : prev.map((u) => (u.id === user.id ? user : u));
    });
    if (isNew) selectUser(user);
  }

  function handleUserDeleted(id: number) {
    localStorage.removeItem(STORAGE_KEY);
    clearUserState(id);
    setActiveUser(null);
    setUserId(null);
    setState(null);
    setPendingUnmark(null);
    setUsers((prev) => prev?.filter((u) => u.id !== id) ?? null);
    closeSettings();
  }

  if (!users) {
    return (
      <main className="min-h-dvh bg-neutral-950 text-neutral-100">
        <div className="mx-auto max-w-xl px-4 py-8">
          {status.offline ? (
            <OfflineEmpty
              label="Sin conexión y sin usuarios guardados en este dispositivo."
              onRetry={() => void loadUsers()}
            />
          ) : error ? (
            <LoadError label={error} />
          ) : (
            <Loading />
          )}
        </div>
      </main>
    );
  }

  const user = userId === null ? null : (users.find((u) => u.id === userId) ?? null);

  if (!user) {
    return (
      <UserPicker
        users={users}
        activeId={null}
        offline={status.offline}
        onSelect={selectUser}
        onSaved={handleUserSaved}
      />
    );
  }

  if (usersOpen) {
    return (
      <UserPicker
        users={users}
        activeId={user.id}
        offline={status.offline}
        onSelect={selectUser}
        onSaved={handleUserSaved}
        onBack={closeUsers}
      />
    );
  }

  if (settingsOpen) {
    return (
      <Settings
        user={user}
        offline={status.offline}
        onBack={closeSettings}
        onImported={refresh}
        onDeleted={() => handleUserDeleted(user.id)}
      />
    );
  }

  if (habitId !== null) {
    if (!HabitDetailView) {
      return (
        <main className="min-h-dvh bg-neutral-950 text-neutral-100">
          <div className="mx-auto max-w-xl px-4 py-8">
            <Loading />
          </div>
        </main>
      );
    }
    return <HabitDetailView id={habitId} onBack={closeHabit} onChanged={onChanged} />;
  }

  const habits = state ? state.habits.filter((habit) => habit.archivedAt === null) : [];
  const total = habits.length;
  const done = state ? habits.filter((habit) => habit.checkedDays.includes(state.today)).length : 0;

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,197,94,0.08),transparent_60%)]" />
      <div className="relative mx-auto max-w-xl px-4 py-8">
        <header className="mb-1 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={openUsers}
            aria-label="Cambiar de usuario"
            className="flex min-w-0 items-center gap-3 rounded-full text-left transition hover:opacity-80"
          >
            <UserAvatar user={user} />
            <h1 className="truncate text-2xl font-semibold tracking-tight">{user.name}</h1>
          </button>
          <div className="flex shrink-0 items-center gap-2">
            {status.offline && (
              <button
                type="button"
                onClick={() => void refresh(true)}
                disabled={status.syncing}
                aria-label="Sin conexión. Reintentar"
                title="Sin conexión. Reintentar"
                className="grid size-10 shrink-0 place-items-center rounded-full border border-amber-400/30 text-amber-300 transition hover:bg-amber-400/10 disabled:opacity-50"
              >
                <WifiOffIcon className="size-5" />
              </button>
            )}
            <button
              type="button"
              onClick={openSettings}
              aria-label="Ajustes"
              className="grid size-10 shrink-0 place-items-center rounded-full border border-white/15 text-neutral-200 transition hover:bg-white/5"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
            <CreateHabit
              onCreate={async (habit) => {
                await createHabit(habit);
                applyCache();
                void refresh();
              }}
            />
          </div>
        </header>

        <p className="mb-6 text-sm text-neutral-400">
          {state ? formatDate(state.today) : "…"}
          {total > 0 && (
            <>
              {" "}
              · {done}/{total} hoy
            </>
          )}
        </p>

        {status.offline && (
          <p className="mb-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            Sin conexión
            {status.pending > 0 &&
              ` · ${status.pending} ${status.pending === 1 ? "cambio pendiente" : "cambios pendientes"}`}
            . Se enviarán al recuperar la conexión.
          </p>
        )}
        {!status.offline && status.pending > 0 && (
          <p className="mb-4 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            {status.syncing ? "Sincronizando" : "Pendiente de enviar"} {status.pending}{" "}
            {status.pending === 1 ? "cambio" : "cambios"}…
          </p>
        )}
        {status.error && (
          <p className="mb-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {status.error}
          </p>
        )}
        {error && state && (
          <p className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>
        )}

        {!state ? (
          status.offline ? (
            <OfflineEmpty
              label="Sin conexión y sin datos guardados para este usuario."
              onRetry={() => void refresh()}
            />
          ) : error ? (
            <LoadError />
          ) : (
            <Loading />
          )
        ) : habits.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-neutral-400">
            Todavía no hay hábitos. Crea el primero.
          </div>
        ) : (
          <motion.ul layout className="space-y-3">
            <AnimatePresence initial={false}>
              {habits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  days={state.days}
                  today={state.today}
                  onToggle={toggle}
                  onOpen={openHabit}
                />
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </div>

      <InstallPrompt />

      <ConfirmDialog
        open={pendingUnmark !== null}
        title={pendingUnmark ? `¿Desmarcar "${pendingUnmark.name}" de hoy?` : ""}
        onCancel={() => setPendingUnmark(null)}
        onConfirm={() => {
          const habit = pendingUnmark;
          setPendingUnmark(null);
          if (habit) void applyToggle(habit, true);
        }}
      />
    </main>
  );
}

function WifiOffIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 20h.01" />
      <path d="M8.5 16.429a5 5 0 0 1 7 0" />
      <path d="M5 12.859a10 10 0 0 1 5.17-2.69" />
      <path d="M19 12.859a10 10 0 0 0-2.007-1.523" />
      <path d="M2 8.82a15 15 0 0 1 4.177-2.643" />
      <path d="M22 8.82a15 15 0 0 0-11.288-3.764" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

function formatDate(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}
