import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AnimatedNumber } from "./AnimatedNumber";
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
import { celebrateAll } from "./celebrate";
import { ConfirmDialog } from "./ConfirmDialog";
import { CreateHabit } from "./CreateHabit";
import { formatWeekdayDay } from "./dates";
import { EmptyState } from "./EmptyState";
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

const PAGE_VARIANTS = {
  enter: (direction: number) => ({ x: direction >= 0 ? "100%" : "-100%" }),
  center: { x: 0 },
  exit: (direction: number) => ({ x: direction >= 0 ? "-24%" : "24%" }),
};

export default function App() {
  const { t, i18n } = useTranslation();
  const [habitId, setHabitId] = useState(habitIdFromPath);
  const [settingsOpen, setSettingsOpen] = useState(settingsOpenFromPath);
  const [usersOpen, setUsersOpen] = useState(usersOpenFromPath);
  const [direction, setDirection] = useState(1);
  const [users, setUsers] = useState<User[] | null>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [state, setState] = useState<{
    today: string;
    days: string[];
    habits: Habit[];
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const [pendingUnmark, setPendingUnmark] = useState<Habit | null>(null);
  const [showArchived, setShowArchived] = useState(false);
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
      const habit = habitIdFromPath();
      const settings = settingsOpenFromPath();
      const users = usersOpenFromPath();
      setHabitId(habit);
      setSettingsOpen(settings);
      setUsersOpen(users);
      setDirection(habit !== null || settings || users ? 1 : -1);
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
      setFailed(false);
    } catch {
      setFailed(true);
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
        setFailed(false);
      } catch {
        if (!cachedState(userId)) setFailed(true);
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

    if (!currentlyChecked) {
      const active = state.habits.filter((h) => h.archivedAt === null);
      if (active.every((h) => h.id === habit.id || h.checkedDays.includes(today))) {
        celebrateAll(habit.color ?? "#22c55e");
      }
    }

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
    setDirection(1);
    history.pushState({ habit: true }, "", `/habit/${habit.id}`);
    setHabitId(habit.id);
  }

  function closeHabit() {
    setDirection(-1);
    if (history.state?.habit) {
      history.back();
    } else {
      history.replaceState({}, "", "/");
      setHabitId(null);
    }
  }

  function openSettings() {
    setDirection(1);
    history.pushState({ settings: true }, "", "/settings");
    setSettingsOpen(true);
  }

  function closeSettings() {
    setDirection(-1);
    if (history.state?.settings) {
      history.back();
    } else {
      history.replaceState({}, "", "/");
      setSettingsOpen(false);
    }
  }

  function openUsers() {
    setDirection(1);
    history.pushState({ users: true }, "", "/users");
    setUsersOpen(true);
  }

  function closeUsers() {
    setDirection(-1);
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

  const user = users
    ? userId === null
      ? null
      : (users.find((u) => u.id === userId) ?? null)
    : null;
  let screenKey: string;
  let screen: ReactNode;

  if (!users) {
    screenKey = "boot";
    screen = (
      <main className="min-h-dvh bg-neutral-950 text-neutral-100">
        <div className="mx-auto max-w-xl px-4 py-8">
          {status.offline ? (
            <OfflineEmpty label={t("load.offlineNoUsers")} onRetry={() => void loadUsers()} />
          ) : failed ? (
            <LoadError onRetry={() => void loadUsers()} />
          ) : (
            <Loading />
          )}
        </div>
      </main>
    );
  } else if (!user) {
    screenKey = "users";
    screen = (
      <UserPicker
        users={users}
        activeId={null}
        offline={status.offline}
        onSelect={selectUser}
        onSaved={handleUserSaved}
      />
    );
  } else if (usersOpen) {
    screenKey = "users-open";
    screen = (
      <UserPicker
        users={users}
        activeId={user.id}
        offline={status.offline}
        onSelect={selectUser}
        onSaved={handleUserSaved}
        onBack={closeUsers}
      />
    );
  } else if (settingsOpen) {
    screenKey = "settings";
    screen = (
      <Settings
        user={user}
        offline={status.offline}
        onBack={closeSettings}
        onImported={refresh}
        onDeleted={() => handleUserDeleted(user.id)}
      />
    );
  } else if (habitId !== null) {
    screenKey = `habit-${habitId}`;
    screen = !HabitDetailView ? (
      <main className="min-h-dvh bg-neutral-950 text-neutral-100">
        <div className="mx-auto max-w-xl px-4 py-8">
          <Loading />
        </div>
      </main>
    ) : (
      <HabitDetailView id={habitId} onBack={closeHabit} onChanged={onChanged} />
    );
  } else {
    screenKey = "list";
    const habits = state ? state.habits.filter((habit) => habit.archivedAt === null) : [];
    const archivedHabits = state ? state.habits.filter((habit) => habit.archivedAt !== null) : [];
    const total = habits.length;
    const done = state
      ? habits.filter((habit) => habit.checkedDays.includes(state.today)).length
      : 0;
    const dateLabel = state ? formatWeekdayDay(i18n.language, state.today) : "";
    const comma = dateLabel.indexOf(",");
    const weekday = comma > 0 ? dateLabel.slice(0, comma) : dateLabel;
    const dateRest = comma > 0 ? dateLabel.slice(comma + 1).trim() : "";

    screen = (
      <main className="min-h-dvh bg-neutral-950 text-neutral-100">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,197,94,0.08),transparent_60%)]" />
          <div className="ambient-blob absolute -top-32 -left-24 size-72 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="ambient-blob ambient-blob-delayed absolute top-1/3 -right-24 size-64 rounded-full bg-teal-400/10 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-xl px-4 py-8">
          <header className="mb-1 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={openUsers}
              aria-label={t("app.changeUser")}
              className="flex min-w-0 items-center gap-3 rounded-full text-left transition hover:opacity-80"
            >
              <UserAvatar user={user} />
              <h1 className="truncate text-2xl leading-none font-semibold tracking-tight">
                {user.name}
              </h1>
            </button>
            <div className="flex shrink-0 items-center gap-2">
              {status.offline && (
                <button
                  type="button"
                  onClick={() => void refresh(true)}
                  disabled={status.syncing}
                  aria-label={t("status.offlineRetry")}
                  title={t("status.offlineRetry")}
                  className="grid size-10 shrink-0 place-items-center rounded-full border border-amber-400/30 text-amber-300 transition hover:bg-amber-400/10 disabled:opacity-50"
                >
                  <WifiOffIcon className="size-5" />
                </button>
              )}
              <button
                type="button"
                onClick={openSettings}
                aria-label={t("app.settings")}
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

          <div className="mt-3 mb-6 flex items-center justify-between gap-4">
            <p className="min-w-0 truncate text-xs font-medium tracking-[0.14em] uppercase">
              <span className="text-emerald-300">{state ? weekday : "…"}</span>
              {state && dateRest && (
                <>
                  <span aria-hidden className="mx-2 text-neutral-600">
                    ·
                  </span>
                  <span className="text-neutral-300">{dateRest}</span>
                </>
              )}
            </p>
            {state && total > 0 && <TodayRing done={done} total={total} />}
          </div>

          <AnimatePresence initial={false}>
            {status.offline && (
              <Notice key="offline" tone="amber">
                {status.pending > 0
                  ? t("status.offlinePending", { count: status.pending })
                  : t("status.offline")}
              </Notice>
            )}
            {status.error && (
              <Notice key="error" tone="amber">
                {t(status.error)}
              </Notice>
            )}
            {failed && state && (
              <Notice key="failed" tone="red">
                {t("common.loadFailed")}
              </Notice>
            )}
          </AnimatePresence>

          {!state ? (
            status.offline ? (
              <OfflineEmpty label={t("load.offlineNoData")} onRetry={() => void refresh()} />
            ) : failed ? (
              <LoadError onRetry={() => void refresh()} />
            ) : (
              <Loading />
            )
          ) : habits.length === 0 && archivedHabits.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              {habits.length > 0 && (
                <motion.ul layout className="space-y-3">
                  <AnimatePresence initial={false}>
                    {habits.map((habit, index) => (
                      <HabitCard
                        key={habit.id}
                        habit={habit}
                        days={state.days}
                        today={state.today}
                        index={index}
                        onToggle={toggle}
                        onOpen={openHabit}
                      />
                    ))}
                  </AnimatePresence>
                </motion.ul>
              )}
              {archivedHabits.length > 0 && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => setShowArchived((open) => !open)}
                    aria-expanded={showArchived}
                    className="w-full rounded-full border border-white/15 px-4 py-2.5 text-sm text-neutral-200 transition hover:bg-white/5 active:scale-[0.99]"
                  >
                    {t("app.archived", { count: archivedHabits.length })}
                  </button>
                  {showArchived && (
                    <motion.ul layout className="mt-3 space-y-3">
                      {archivedHabits.map((habit, index) => (
                        <HabitCard
                          key={habit.id}
                          habit={habit}
                          days={state.days}
                          today={state.today}
                          index={index}
                          onToggle={toggle}
                          onOpen={openHabit}
                        />
                      ))}
                    </motion.ul>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <InstallPrompt />

        <ConfirmDialog
          open={pendingUnmark !== null}
          title={pendingUnmark ? t("app.unmarkTitle", { name: pendingUnmark.name }) : ""}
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

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-dvh overflow-x-clip bg-neutral-950">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={screenKey}
            custom={direction}
            variants={PAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            className="relative min-h-dvh bg-neutral-950"
            style={{ boxShadow: "-24px 0 48px rgba(0,0,0,0.45)" }}
          >
            {screen}
          </motion.div>
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

function Notice({ tone, children }: { tone: "amber" | "emerald" | "red"; children: ReactNode }) {
  const styles = {
    amber: "bg-amber-500/10 text-amber-200",
    emerald: "bg-emerald-500/10 text-emerald-200",
    red: "bg-red-500/10 text-red-300",
  };
  return (
    <motion.p
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={`mb-4 rounded-xl px-4 py-3 text-sm ${styles[tone]}`}
    >
      {children}
    </motion.p>
  );
}

function TodayRing({ done, total }: { done: number; total: number }) {
  const { t } = useTranslation();
  const pct = total ? done / total : 0;
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const complete = total > 0 && done === total;

  return (
    <div
      className="relative grid size-10 shrink-0 place-items-center"
      role="img"
      aria-label={`${done}/${total} ${t("app.today")}`}
    >
      <svg viewBox="0 0 40 40" className="size-10 -rotate-90" aria-hidden>
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="3.5"
        />
        <motion.circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke={complete ? "#34d399" : "#22c55e"}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: circumference * (1 - pct) }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
          style={complete ? { filter: "drop-shadow(0 0 6px rgba(52,211,153,0.6))" } : undefined}
        />
      </svg>
      <AnimatePresence mode="wait" initial={false}>
        {complete ? (
          <motion.svg
            key="check"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            viewBox="0 0 24 24"
            className="absolute size-4 text-emerald-300"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M20 6 9 17l-5-5" />
          </motion.svg>
        ) : (
          <motion.span
            key="count"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="absolute text-[10px] font-semibold text-neutral-200"
          >
            <AnimatedNumber value={done} />
          </motion.span>
        )}
      </AnimatePresence>
    </div>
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
