import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { createHabit, getHabits, setCheck } from "./api";
import { ConfirmDialog } from "./ConfirmDialog";
import { CreateHabit } from "./CreateHabit";
import { HabitCard } from "./HabitCard";
import { HabitDetail } from "./HabitDetail";
import { Loading } from "./Loading";
import { Settings } from "./Settings";
import type { Habit } from "./types";

function habitIdFromPath(): number | null {
  const match = location.pathname.match(/^\/habit\/(\d+)$/);
  return match ? Number(match[1]) : null;
}

const settingsOpenFromPath = () => location.pathname === "/settings";

export default function App() {
  const [habitId, setHabitId] = useState(habitIdFromPath);
  const [settingsOpen, setSettingsOpen] = useState(settingsOpenFromPath);
  const [state, setState] = useState<{
    today: string;
    days: string[];
    habits: Habit[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingUnmark, setPendingUnmark] = useState<Habit | null>(null);

  useEffect(() => {
    const sync = () => {
      setHabitId(habitIdFromPath());
      setSettingsOpen(settingsOpenFromPath());
    };
    addEventListener("popstate", sync);
    return () => removeEventListener("popstate", sync);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await getHabits();
      setState({ today: res.today, days: res.days, habits: res.habits });
      setError(null);
    } catch {
      setError("No se pudo cargar. Reintentá.");
    }
  }, []);

  useEffect(() => {
    void refresh();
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

  if (settingsOpen) {
    return <Settings onBack={closeSettings} onImported={refresh} />;
  }

  if (habitId !== null) {
    return <HabitDetail id={habitId} onBack={closeHabit} onChanged={refresh} />;
  }

  const total = state?.habits.length ?? 0;
  const done = state
    ? state.habits.filter((habit) => habit.checkedDays.includes(state.today)).length
    : 0;

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,197,94,0.08),transparent_60%)]" />
      <div className="relative mx-auto max-w-xl px-4 py-8">
        <header className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Hábitos</h1>
            <p className="text-sm text-neutral-400">
              {state ? formatDate(state.today) : "…"}
              {total > 0 && (
                <>
                  {" "}
                  · {done}/{total} hoy
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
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

        {error && (
          <p className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>
        )}

        {!state ? (
          <Loading />
        ) : state.habits.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-neutral-400">
            Todavía no hay hábitos. Creá el primero.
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
