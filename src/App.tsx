import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { createHabit, getHabits, getUsers, setActiveUser, setCheck } from "./api";
import { ConfirmDialog } from "./ConfirmDialog";
import { CreateHabit } from "./CreateHabit";
import { HabitCard } from "./HabitCard";
import { InstallPrompt } from "./InstallPrompt";
import { LoadError, Loading } from "./Loading";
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

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await getUsers();
        if (cancelled) return;
        setUsers(list);
        const stored = storedUserId();
        const user = stored === null ? undefined : list.find((u) => u.id === stored);
        if (user) {
          setActiveUser(user.id);
          setUserId(user.id);
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        if (!cancelled) setError("No se pudo cargar. Reintenta.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (userId === null) return;
    try {
      const res = await getHabits();
      setState({ today: res.today, days: res.days, habits: res.habits });
      setError(null);
    } catch {
      setError("No se pudo cargar. Reintenta.");
    }
  }, [userId]);

  useEffect(() => {
    if (userId === null) {
      setState(null);
      return;
    }
    void refresh();
  }, [userId, refresh]);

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
      setState(null);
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
          {error ? <LoadError label={error} /> : <Loading />}
        </div>
      </main>
    );
  }

  const user = userId === null ? null : (users.find((u) => u.id === userId) ?? null);

  if (!user) {
    return (
      <UserPicker users={users} activeId={null} onSelect={selectUser} onSaved={handleUserSaved} />
    );
  }

  if (usersOpen) {
    return (
      <UserPicker
        users={users}
        activeId={user.id}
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
    return <HabitDetailView id={habitId} onBack={closeHabit} onChanged={refresh} />;
  }

  const total = state?.habits.length ?? 0;
  const done = state
    ? state.habits.filter((habit) => habit.checkedDays.includes(state.today)).length
    : 0;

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
                await refresh();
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

        {error && state && (
          <p className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>
        )}

        {!state ? (
          error ? (
            <LoadError />
          ) : (
            <Loading />
          )
        ) : state.habits.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-neutral-400">
            Todavía no hay hábitos. Crea el primero.
          </div>
        ) : (
          <motion.ul layout className="space-y-3">
            <AnimatePresence initial={false}>
              {state.habits.map((habit) => (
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

function formatDate(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}
