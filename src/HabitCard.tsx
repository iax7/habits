import { Fragment } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { burst } from "./celebrate";
import { formatDayMonth, weekdayLabels } from "./dates";
import type { Habit } from "./types";

type Props = {
  habit: Habit;
  days: string[];
  today: string;
  index?: number;
  onToggle: (habit: Habit) => void;
  onOpen: (habit: Habit) => void;
};

export function HabitCard({ habit, days, today, index = 0, onToggle, onOpen }: Props) {
  const { t, i18n } = useTranslation();
  const dayLabels = weekdayLabels(i18n.language);
  const color = habit.color ?? "#22c55e";
  const count = habit.checkedDays.length;
  const progress = Math.min(count / habit.quota, 1);
  const checkedToday = habit.checkedDays.includes(today);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileTap={{ scale: 0.99 }}
      transition={{
        type: "spring",
        stiffness: 400,
        damping: 30,
        delay: Math.min(index * 0.035, 0.2),
      }}
      tabIndex={-1}
      className="relative overflow-hidden rounded-2xl bg-neutral-900/80 p-4 ring-1 ring-white/10 backdrop-blur"
      style={{ boxShadow: `0 0 0 1px ${color}22, 0 8px 30px -14px ${color}66` }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(140% 140% at 2.5rem 50%, ${color}3d 0%, ${color}14 32%, transparent 68%)`,
          opacity: checkedToday ? 1 : 0.45,
        }}
      />
      <a
        href={`/habit/${habit.id}`}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          onOpen(habit);
        }}
        aria-label={habit.name}
        className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/40"
      />

      <div className="relative flex items-center gap-4">
        <CheckButton
          checked={checkedToday}
          color={color}
          habitName={habit.name}
          onToggle={() => onToggle(habit)}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="truncate font-medium">{habit.name}</h3>
            {habit.streak > 0 && (
              <motion.span
                key={habit.streak}
                initial={{ scale: 0.85, opacity: 0.6 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 24 }}
                className="shrink-0 rounded-full bg-amber-400/10 px-2 py-0.5 text-xs text-amber-200 ring-1 ring-amber-400/20"
              >
                {t("habit.streak", { count: habit.streak })}
              </motion.span>
            )}
          </div>

          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}88` }}
                initial={false}
                animate={{ width: `${progress * 100}%` }}
                transition={{ type: "spring", stiffness: 200, damping: 25 }}
              />
            </div>
            <span className="shrink-0 text-xs tabular-nums text-neutral-400">
              {count}/{habit.quota}
            </span>
          </div>

          <div className="mt-3 grid max-w-[18rem] grid-cols-7">
            {days.map((day, i) => {
              const checked = habit.checkedDays.includes(day);
              const linkedLeft = checked && i > 0 && habit.checkedDays.includes(days[i - 1]);
              const linkedRight =
                checked && i < days.length - 1 && habit.checkedDays.includes(days[i + 1]);
              const dayLabel = formatDayMonth(i18n.language, day);
              const stateLabel = t(checked ? "detail.dayDone" : "detail.dayNotChecked");

              return (
                <div key={day} className="relative flex flex-col items-center gap-1">
                  {checked && (
                    <span
                      aria-hidden
                      className={`pointer-events-none absolute bottom-0 h-6 ${
                        linkedLeft && linkedRight
                          ? "border-y-2"
                          : linkedLeft
                            ? "rounded-r-[12px] border-y-2 border-r-2"
                            : linkedRight
                              ? "rounded-l-[12px] border-y-2 border-l-2"
                              : "rounded-[12px] border-2"
                      }`}
                      style={{
                        borderColor: color,
                        backgroundColor: `${color}1f`,
                        left: linkedLeft ? 0 : "calc(50% - 0.75rem)",
                        right: linkedRight ? 0 : "calc(50% - 0.75rem)",
                      }}
                    />
                  )}
                  <span
                    className={
                      day === today
                        ? "text-[10px] font-semibold text-neutral-200"
                        : "text-[10px] text-neutral-500"
                    }
                  >
                    {dayLabels[i]}
                  </span>

                  <div
                    role="img"
                    aria-label={`${dayLabel} · ${stateLabel}`}
                    title={dayLabel}
                    className={`relative flex size-6 items-center justify-center rounded-full border text-[10px] tabular-nums ${
                      checked
                        ? "border-transparent"
                        : day === today
                          ? "border-neutral-300/50"
                          : "border-white/10"
                    }`}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {checked ? (
                        <Fragment key="checked">
                          <motion.span
                            key="day-fill"
                            aria-hidden
                            initial={{ clipPath: "inset(100% 0% 0% 0% round 9999px)" }}
                            animate={{ clipPath: "inset(0% 0% 0% 0% round 9999px)" }}
                            exit={{ clipPath: "inset(100% 0% 0% 0% round 9999px)" }}
                            transition={{
                              duration: 0.6,
                              ease: [0.22, 1, 0.36, 1],
                              delay: Math.min(i * 0.02, 0.16),
                            }}
                            className="absolute inset-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <motion.svg
                            key="day-check"
                            aria-hidden
                            initial={{ scale: 0.4, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.4, opacity: 0 }}
                            transition={{
                              type: "spring",
                              stiffness: 500,
                              damping: 28,
                              delay: Math.min(i * 0.02, 0.16),
                            }}
                            viewBox="0 0 24 24"
                            className="relative z-10 size-3.5"
                            fill="none"
                            stroke="#0a0a0a"
                            strokeWidth={3}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M20 6 9 17l-5-5" />
                          </motion.svg>
                        </Fragment>
                      ) : (
                        <motion.span
                          key="number"
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          transition={{ duration: 0.15 }}
                          className={
                            day === today ? "font-semibold text-neutral-200" : "text-neutral-400"
                          }
                        >
                          {Number(day.slice(8, 10))}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </motion.li>
  );
}

function CheckButton({
  checked,
  color,
  habitName,
  onToggle,
}: {
  checked: boolean;
  color: string;
  habitName: string;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (!checked) burst(e.currentTarget, color);
        onToggle();
      }}
      aria-pressed={checked}
      aria-label={t(checked ? "habit.unmarkName" : "habit.markName", { name: habitName })}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.85 }}
      animate={
        checked
          ? { scale: [1, 1.18, 1], boxShadow: `0 0 20px ${color}55` }
          : { scale: 1, boxShadow: `0 0 0px ${color}00` }
      }
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="relative z-20 grid size-12 shrink-0 place-items-center rounded-full border-2"
      style={{ borderColor: color }}
    >
      <AnimatePresence>
        {checked && (
          <motion.span
            key="fill"
            aria-hidden
            initial={{ clipPath: "inset(100% 0% 0% 0% round 9999px)" }}
            animate={{ clipPath: "inset(0% 0% 0% 0% round 9999px)" }}
            exit={{ clipPath: "inset(100% 0% 0% 0% round 9999px)" }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 rounded-full"
            style={{ backgroundColor: color }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {checked && (
          <motion.svg
            key="check"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            viewBox="0 0 24 24"
            className="relative z-10 size-6"
            fill="none"
            stroke="#0a0a0a"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <motion.path
              d="M20 6 9 17l-5-5"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
            />
          </motion.svg>
        )}
      </AnimatePresence>
      {checked && (
        <motion.span
          initial={{ scale: 0.6, opacity: 0.8 }}
          animate={{ scale: 2.1, opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="pointer-events-none absolute inset-0 rounded-full border-2"
          style={{ borderColor: color }}
        />
      )}
    </motion.button>
  );
}
