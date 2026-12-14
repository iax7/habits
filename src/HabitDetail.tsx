import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { addDays, mondayOf } from "../shared/date";
import { deleteHabit, getHabit, setArchived, setCheck, updateHabit } from "./api";
import { ArrowButton } from "./ArrowButton";
import { ConfirmDialog } from "./ConfirmDialog";
import { EditHabit } from "./EditHabit";
import { Loading } from "./Loading";
import { formatDayMonth, formatMonth, monthLabels, weekdayLabels, weekdayNames } from "./dates";
import type { HabitDetail as HabitDetailData } from "./types";

const AXIS_TICK = { fill: "#a3a3a3", fontSize: 10 };
const TOOLTIP_STYLE = {
  background: "#171717",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 8,
  fontSize: 12,
};

const SLIDE_TRANSITION = { duration: 0.24, ease: "easeOut" } as const;
// Full-width drag: the outgoing pane and the incoming one sit side by side, never overlapping.
const SLIDE_VARIANTS = {
  enter: (dir: number) => ({ x: `${dir * 100}%` }),
  center: { x: 0 },
  exit: (dir: number) => ({ x: `${dir * -100}%` }),
};

const PERIODS = ["week", "month", "quarter", "fourMonth", "year"] as const;
const PERIOD_LABELS = {
  week: "detail.period.week",
  month: "detail.period.month",
  quarter: "detail.period.quarter",
  fourMonth: "detail.period.fourMonth",
  year: "detail.period.year",
} as const;

type Period = (typeof PERIODS)[number];

type Props = {
  id: number;
  onBack: () => void;
  onChanged: () => void;
};

export function HabitDetail({ id, onBack, onChanged }: Props) {
  const [detail, setDetail] = useState<HabitDetailData | null>(null);
  const [error, setError] = useState<{ notFound: boolean } | null>(null);
  const [pendingDay, setPendingDay] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const dayLabels = weekdayLabels(locale);
  const dayNames = weekdayNames(locale);

  const load = useCallback(async () => {
    try {
      setDetail(await getHabit(id));
      setError(null);
    } catch (err) {
      setError({ notFound: err instanceof Error && err.message.startsWith("404 ") });
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  function toggle(day: string) {
    if (!detail) return;
    const on = !detail.checkedDays.includes(day);
    if (on && day < detail.today) {
      setPendingDay(day);
      return;
    }
    void apply(day, on);
  }

  async function apply(day: string, on: boolean) {
    if (!detail) return;

    setDetail({
      ...detail,
      checkedDays: on ? [...detail.checkedDays, day] : detail.checkedDays.filter((d) => d !== day),
    });

    try {
      await setCheck(detail.id, day, on);
    } finally {
      await load();
      onChanged();
    }
  }

  async function saveHabit(values: { name: string; quota: number; color: string }) {
    await updateHabit(id, values);
    await load();
    onChanged();
  }

  async function toggleArchived() {
    if (!detail || archiving) return;
    setArchiving(true);
    try {
      await setArchived(detail.id, !detail.archivedAt);
      await load();
      onChanged();
    } finally {
      setArchiving(false);
    }
  }

  async function removeHabit() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteHabit(id);
      onChanged();
      onBack();
    } catch {
      setDeleteError(t("detail.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  }

  if (!detail) {
    return (
      <main className="min-h-dvh bg-neutral-950 text-neutral-100">
        <div className="mx-auto max-w-xl px-4 py-8">
          <ArrowButton onClick={onBack} label={t("common.back")} />
          {error ? <LoadError notFound={error.notFound} /> : <Loading />}
        </div>
      </main>
    );
  }

  const color = detail.color ?? "#22c55e";
  const monthPct = monthProgress(detail);
  const weekdays = weekdayPattern(detail, dayLabels, dayNames);
  const ranked = weekdays.filter((day) => day.count > 0);
  const hardest = [...ranked].sort((a, b) => a.pct - b.pct || b.total - a.total)[0];
  const best = [...ranked].sort((a, b) => b.pct - a.pct || b.count - a.count)[0];
  const thisWeek = detail.checkedDays.filter((day) => day >= mondayOf(detail.today)).length;
  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{
          background: `radial-gradient(ellipse at top, ${color}14, transparent 60%)`,
        }}
      />

      <div className="relative mx-auto max-w-xl space-y-4 px-4 py-8">
        <header className="flex items-center gap-3">
          <ArrowButton onClick={onBack} label={t("common.back")} />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{detail.name}</h1>
            <p className="text-sm text-neutral-400">
              {t("detail.quota", { count: detail.quota })} ·{" "}
              {t("detail.checkCount", { count: detail.checkedDays.length })}
            </p>
          </div>
          <div className="ml-auto">
            <EditHabit habit={detail} onSave={saveHabit} />
          </div>
        </header>

        <p className="text-sm text-neutral-300">{motivation(detail, thisWeek, t)}</p>

        <div className="grid grid-cols-3 gap-2">
          <Stat
            label={t("detail.streak")}
            value={detail.streak}
            suffix={t("common.weekAbbr")}
            color={color}
          />
          <Stat
            label={t("detail.record")}
            value={detail.bestStreak}
            suffix={t("common.weekAbbr")}
            color={color}
          />
          <Stat label={t("detail.thisMonth")} value={monthPct} suffix="%" color={color} />
        </div>

        <Card>
          <CardTitle>{t("detail.lastSixMonths")}</CardTitle>
          <Heatmap detail={detail} color={color} />
        </Card>

        <Card>
          <CardTitle>{t("detail.markDay")}</CardTitle>
          <Calendar detail={detail} color={color} onToggle={toggle} />
        </Card>

        <Card>
          <CardTitle help={t("detail.weekdaysHelp")}>{t("detail.weekdays")}</CardTitle>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={weekdays} margin={{ top: 18, right: 4, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis
                tick={AXIS_TICK}
                axisLine={false}
                tickLine={false}
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                tickFormatter={(value) => `${value}%`}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelStyle={{ color: "#e5e5e5" }}
                cursor={{ fill: "rgba(255,255,255,0.04)" }}
                formatter={(value) => [`${value}%`, t("detail.met")]}
              />
              <Bar dataKey="pct" fill={color} radius={[4, 4, 0, 0]} minPointSize={2}>
                <LabelList
                  dataKey="count"
                  position="top"
                  fill="#d4d4d4"
                  fontSize={10}
                  fontWeight={500}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          {hardest && best && (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/5 pt-3">
              <div>
                <p className="text-[10px] tracking-wide text-neutral-500 uppercase">
                  {t("detail.hardestDay")}
                </p>
                <p className="text-sm text-neutral-100">{hardest.name}</p>
              </div>
              <div>
                <p className="text-[10px] tracking-wide text-neutral-500 uppercase">
                  {t("detail.bestDay")}
                </p>
                <p className="text-sm text-neutral-100">
                  {t("detail.bestDayValue", { day: best.name })}
                </p>
              </div>
            </div>
          )}
        </Card>

        <HistoryCard detail={detail} color={color} />

        <Card>
          <CardTitle>{t("detail.manage")}</CardTitle>
          <p className="text-sm text-neutral-400">
            {t(detail.archivedAt ? "detail.archivedNote" : "detail.archiveNote")}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void toggleArchived()}
              disabled={archiving}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-200 transition hover:border-white/25 hover:bg-white/5 disabled:opacity-40"
            >
              {t(detail.archivedAt ? "detail.unarchive" : "detail.archive")}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setConfirmDelete(true);
              }}
              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-500"
            >
              {t("common.delete")}
            </button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={pendingDay !== null}
        title={
          pendingDay ? t("detail.markPastTitle", { date: formatDayMonth(locale, pendingDay) }) : ""
        }
        confirmLabel={t("detail.confirmMark")}
        onCancel={() => setPendingDay(null)}
        onConfirm={() => {
          const day = pendingDay;
          setPendingDay(null);
          if (day) void apply(day, true);
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        title={t("detail.deleteTitle", { name: detail.name })}
        confirmLabel={t("common.delete")}
        destructive
        confirmDisabled={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void removeHabit()}
      >
        {deleteError && <p className="mt-3 text-sm text-red-300">{deleteError}</p>}
      </ConfirmDialog>
    </main>
  );
}

function LoadError({ notFound }: { notFound: boolean }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="mt-6 rounded-2xl bg-red-500/10 p-6 text-center ring-1 ring-red-500/30 backdrop-blur"
    >
      <p className="text-5xl font-bold tracking-tight text-red-300">
        {notFound ? "404" : t("detail.oops")}
      </p>
      <h2 className="mt-3 text-base font-semibold text-red-200">
        {t(notFound ? "detail.notFound" : "detail.loadFailed")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-red-200/80">
        {t(notFound ? "detail.notFoundBody" : "detail.loadFailedBody")}
      </p>
    </div>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-2xl bg-neutral-900/60 p-4 ring-1 ring-white/10 backdrop-blur ${className}`}
    >
      {children}
    </section>
  );
}

function CardTitle({
  children,
  help,
  action,
}: {
  children: ReactNode;
  help?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-start justify-between gap-2">
      <h2 className="text-sm font-semibold tracking-wide text-neutral-100">{children}</h2>
      {(help || action) && (
        <div className="flex items-center gap-2">
          {help && <HelpTip text={help} />}
          {action}
        </div>
      )}
    </div>
  );
}

function HelpTip({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={t("detail.chartHelp")}
        className="grid size-7 shrink-0 place-items-center rounded-full border border-white/15 text-neutral-400 transition hover:bg-white/5 hover:text-neutral-100"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="M12 11v6" strokeLinecap="round" />
          <path d="M12 7h.01" strokeLinecap="round" strokeWidth={2.8} />
        </svg>
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute top-full right-0 z-10 mt-2 w-60 origin-top-right translate-y-1 scale-95 rounded-xl bg-neutral-800 p-3 text-xs leading-relaxed text-neutral-200 opacity-0 shadow-xl ring-1 ring-white/10 transition duration-200 ease-out group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:opacity-100 motion-reduce:transition-none"
      >
        {text}
      </span>
    </span>
  );
}

function Stat({
  label,
  value,
  suffix,
  color,
}: {
  label: string;
  value: number;
  suffix: string;
  color: string;
}) {
  return (
    <div className="rounded-2xl bg-neutral-900/60 p-3 ring-1 ring-white/10">
      <p className="text-[10px] uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color }}>
        {value}
        <span className="ml-0.5 text-xs font-normal text-neutral-400">{suffix}</span>
      </p>
    </div>
  );
}

function Heatmap({ detail, color }: { detail: HabitDetailData; color: string }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const checked = useMemo(() => new Set(detail.checkedDays), [detail.checkedDays]);
  const weeks = useMemo(() => {
    const start = addDays(mondayOf(detail.today), -7 * 25);
    return Array.from({ length: 26 }, (_, week) =>
      Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)),
    );
  }, [detail.today]);

  // Labels the month on the week that crosses it, like GitHub.
  const months = useMemo(() => {
    const labels = monthLabels(locale);
    let previous = "";
    return weeks.map((week) => {
      const first = week[0].slice(0, 7);
      const last = week[6].slice(0, 7);
      const month = last > first ? last : first;
      if (month === previous) return "";
      previous = month;
      return labels[Number(month.slice(5, 7)) - 1];
    });
  }, [weeks, locale]);

  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
      <span aria-hidden />
      <div className="grid auto-cols-fr grid-flow-col gap-[3px]">
        {months.map((month, i) => (
          <span key={i} className="whitespace-nowrap text-[9px] leading-none text-neutral-500">
            {month}
          </span>
        ))}
      </div>

      <div className="grid grid-rows-7 gap-[3px] text-[9px] leading-none text-neutral-600">
        {weekdayLabels(locale).map((label, i) => (
          <span key={i} className="flex items-center justify-end">
            {i === 0 || i === 2 || i === 4 ? label : ""}
          </span>
        ))}
      </div>

      <div className="grid auto-cols-fr grid-flow-col grid-rows-7 gap-[3px]">
        {weeks.flat().map((day) => {
          const future = day > detail.today;
          const isChecked = checked.has(day);
          return (
            <div
              key={day}
              title={
                future
                  ? undefined
                  : `${formatDayMonth(locale, day)} · ${t(
                      isChecked ? "detail.dayDone" : "detail.dayNotChecked",
                    )}`
              }
              className="aspect-square rounded-[2px]"
              style={{
                backgroundColor: isChecked
                  ? color
                  : future
                    ? "transparent"
                    : "rgba(255,255,255,0.06)",
                boxShadow: isChecked ? `0 0 8px ${color}55` : undefined,
                outline: day === detail.today ? `1px solid ${color}` : undefined,
                outlineOffset: -1,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

function Calendar({
  detail,
  color,
  onToggle,
}: {
  detail: HabitDetailData;
  color: string;
  onToggle: (day: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const [month, setMonth] = useState(detail.today.slice(0, 7));
  const [direction, setDirection] = useState(1);
  const checked = useMemo(() => new Set(detail.checkedDays), [detail.checkedDays]);
  const [year, monthNumber] = month.split("-").map(Number);
  const offset = (new Date(`${month}-01T12:00:00Z`).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const label = formatMonth(locale, month);
  const monthTotal = useMemo(
    () => detail.checkedDays.filter((day) => day.startsWith(month)).length,
    [detail.checkedDays, month],
  );

  function go(delta: number) {
    setDirection(delta);
    setMonth(shiftMonth(month, delta));
  }

  const canGoNext = month < detail.today.slice(0, 7);

  return (
    <>
      <div className="mx-auto max-w-sm">
        <div className="mb-2 flex items-center justify-between">
          <ArrowButton onClick={() => go(-1)} label={t("detail.monthPrev")} />
          <div className="relative flex-1 overflow-hidden text-center">
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.p
                key={month}
                custom={direction}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={SLIDE_TRANSITION}
                className="w-full text-sm text-neutral-200"
              >
                {label}
              </motion.p>
            </AnimatePresence>
          </div>
          <ArrowButton
            onClick={() => go(1)}
            label={t("detail.monthNext")}
            direction="right"
            disabled={!canGoNext}
          />
        </div>

        <div className="relative overflow-hidden">
          <AnimatePresence initial={false} custom={direction} mode="popLayout">
            <motion.div
              key={month}
              custom={direction}
              variants={SLIDE_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={SLIDE_TRANSITION}
              className="w-full"
            >
              <div className="grid grid-cols-7 gap-1 text-center text-xs text-neutral-500">
                {weekdayLabels(locale).map((label, i) => (
                  <span key={i}>{label}</span>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-1">
                {Array.from({ length: offset }, (_, i) => (
                  <span key={`blank-${i}`} />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const day = `${month}-${String(i + 1).padStart(2, "0")}`;
                  const allowed = day <= detail.today;
                  const isChecked = checked.has(day);
                  const col = (offset + i) % 7;
                  const linkedLeft = isChecked && i > 0 && col > 0 && checked.has(addDays(day, -1));
                  const linkedRight =
                    isChecked && i < daysInMonth - 1 && col < 6 && checked.has(addDays(day, 1));
                  const radius = !isChecked
                    ? "rounded-lg"
                    : linkedLeft
                      ? linkedRight
                        ? "rounded-none"
                        : "rounded-l-none rounded-r-full"
                      : linkedRight
                        ? "rounded-l-full rounded-r-none"
                        : "rounded-full";
                  return (
                    <motion.button
                      key={day}
                      type="button"
                      disabled={!allowed}
                      onClick={() => onToggle(day)}
                      whileTap={allowed ? { scale: 0.88 } : undefined}
                      aria-pressed={isChecked}
                      aria-label={formatDayMonth(locale, day)}
                      className={`grid aspect-square place-items-center text-sm tabular-nums transition-colors ${radius} ${
                        isChecked
                          ? "font-semibold text-neutral-950"
                          : allowed
                            ? "text-neutral-100 hover:bg-white/10"
                            : "text-neutral-500"
                      } ${day === detail.today && !isChecked ? "ring-1 ring-white/30" : ""}`}
                      style={
                        isChecked
                          ? {
                              backgroundColor: color,
                              // Fills the 4px gap (gap-1) to join consecutive days.
                              boxShadow: linkedRight ? `4px 0 0 0 ${color}` : undefined,
                            }
                          : undefined
                      }
                    >
                      {i + 1}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-3 border-t border-white/5 pt-3">
        <p className="text-[10px] tracking-wide text-neutral-500 uppercase">
          {t("detail.monthChecks")}
        </p>
        <p className="text-sm tabular-nums text-neutral-100">{monthTotal}</p>
      </div>
    </>
  );
}

type HistoryPoint = { label: string; count: number; expected: number };

function HistoryCard({ detail, color }: { detail: HabitDetailData; color: string }) {
  const { t, i18n } = useTranslation();
  const [period, setPeriod] = useState<Period>("month");
  const data = useMemo(
    () => historyPoints(detail, period, i18n.language, t),
    [detail, period, i18n.language, t],
  );

  return (
    <Card>
      <CardTitle action={<PeriodSelect period={period} onChange={setPeriod} />}>
        {t("detail.history")}
      </CardTitle>
      <ResponsiveContainer width="100%" height={180}>
        <ComposedChart
          data={data}
          margin={{ top: 18, right: 4, left: 0, bottom: 0 }}
          barCategoryGap="35%"
        >
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={HistoryTick}
            interval={0}
            axisLine={false}
            tickLine={false}
            height={34}
          />
          <YAxis hide />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={{ color: "#e5e5e5" }}
            cursor={{ fill: "rgba(255,255,255,0.04)", stroke: "none" }}
            labelFormatter={(label) => String(label).replace("\n", " ")}
          />
          <Bar
            dataKey="count"
            name={t("detail.seriesDone")}
            fill={color}
            radius={[3, 3, 0, 0]}
            maxBarSize={40}
          >
            <LabelList dataKey="count" position="top" fill="#d4d4d4" fontSize={9} />
          </Bar>
          <Line
            type="monotone"
            dataKey="expected"
            name={t("detail.seriesMinimum")}
            stroke={color}
            strokeDasharray="4 4"
            strokeOpacity={0.6}
            strokeWidth={1.5}
            dot={false}
            activeDot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );
}

function PeriodSelect({
  period,
  onChange,
}: {
  period: Period;
  onChange: (period: Period) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const current = t(PERIOD_LABELS[period]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2 py-1 text-xs text-neutral-300 transition hover:bg-white/5"
      >
        {current}
        <svg
          viewBox="0 0 24 24"
          className={`size-3 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label={t("common.closeMenu")}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div className="absolute right-0 z-20 mt-1 w-32 rounded-lg bg-neutral-800 p-1 shadow-xl ring-1 ring-white/10">
            {PERIODS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  onChange(option);
                  setOpen(false);
                }}
                className={`block w-full rounded-md px-2 py-1.5 text-left text-xs transition ${
                  option === period
                    ? "bg-white/10 text-neutral-100"
                    : "text-neutral-400 hover:bg-white/5"
                }`}
              >
                {t(PERIOD_LABELS[option])}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function HistoryTick({
  x,
  y,
  payload,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: number | string };
}) {
  const [main, sub] = String(payload?.value ?? "").split("\n");

  return (
    <g transform={`translate(${x ?? 0},${y ?? 0})`}>
      <text y={0} dy={12} textAnchor="middle" fill="#a3a3a3" fontSize={10}>
        {main}
      </text>
      {sub && (
        <text y={0} dy={24} textAnchor="middle" fill="#737373" fontSize={9}>
          {sub}
        </text>
      )}
    </g>
  );
}

function historyPoints(
  detail: HabitDetailData,
  period: Period,
  locale: string,
  t: TFunction,
): HistoryPoint[] {
  const checked = detail.checkedDays;
  const months = monthLabels(locale);

  if (period === "week") {
    const current = mondayOf(detail.today);
    let previousMonth = "";
    return Array.from({ length: 12 }, (_, i) => {
      const start = addDays(current, -7 * (11 - i));
      const end = addDays(start, 6);
      const month = start.slice(0, 7);
      const day = String(Number(start.slice(8, 10)));
      const label =
        month === previousMonth ? day : `${day}\n${months[Number(start.slice(5, 7)) - 1]}`;
      previousMonth = month;
      return {
        label,
        count: checked.filter((day) => day >= start && day <= end).length,
        expected: expectedCount(detail, start, end),
      };
    });
  }

  if (period === "month") {
    const [year, month] = detail.today.split("-").map(Number);
    return withYears(
      Array.from({ length: 12 }, (_, i) => {
        const date = new Date(Date.UTC(year, month - 1 - (11 - i), 1));
        const key = date.toISOString().slice(0, 7);
        const start = `${key}-01`;
        const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0))
          .toISOString()
          .slice(0, 10);
        return {
          label: months[date.getUTCMonth()],
          year: date.getUTCFullYear(),
          count: checked.filter((day) => day.startsWith(key)).length,
          expected: expectedCount(detail, start, end),
        };
      }),
    );
  }

  if (period === "quarter") {
    const [year, month] = detail.today.split("-").map(Number);
    const currentQuarterStart = Math.floor((month - 1) / 3) * 3;
    return withYears(
      Array.from({ length: 8 }, (_, i) => {
        const date = new Date(Date.UTC(year, currentQuarterStart - 3 * (7 - i), 1));
        const quarterYear = date.getUTCFullYear();
        const quarter = Math.floor(date.getUTCMonth() / 3) + 1;
        const start = date.toISOString().slice(0, 10);
        const end = new Date(Date.UTC(quarterYear, quarter * 3, 0)).toISOString().slice(0, 10);
        return {
          label: t("detail.quarterLabel", { n: quarter }),
          year: quarterYear,
          count: checked.filter((day) => day >= start && day <= end).length,
          expected: expectedCount(detail, start, end),
        };
      }),
    );
  }

  if (period === "fourMonth") {
    const [year, month] = detail.today.split("-").map(Number);
    const currentStart = Math.floor((month - 1) / 4) * 4;
    return withYears(
      Array.from({ length: 6 }, (_, i) => {
        const date = new Date(Date.UTC(year, currentStart - 4 * (5 - i), 1));
        const periodYear = date.getUTCFullYear();
        const index = Math.floor(date.getUTCMonth() / 4);
        const start = date.toISOString().slice(0, 10);
        const end = new Date(Date.UTC(periodYear, index * 4 + 4, 0)).toISOString().slice(0, 10);
        return {
          label: t("detail.fourMonthLabel", { n: index + 1 }),
          year: periodYear,
          count: checked.filter((day) => day >= start && day <= end).length,
          expected: expectedCount(detail, start, end),
        };
      }),
    );
  }

  const years = [
    ...new Set([...checked.map((day) => day.slice(0, 4)), detail.today.slice(0, 4)]),
  ].sort();
  return years.map((year) => ({
    label: year,
    count: checked.filter((day) => day.startsWith(year)).length,
    expected: expectedCount(detail, `${year}-01-01`, `${year}-12-31`),
  }));
}

function expectedCount(detail: HabitDetailData, start: string, end: string) {
  const days = (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
  return Math.round(((detail.quota * days) / 7) * 10) / 10;
}

function withYears(
  points: {
    label: string;
    year: number;
    count: number;
    expected: number;
  }[],
): HistoryPoint[] {
  let previous = 0;
  return points.map(({ label, year, count, expected }) => {
    const text = year === previous ? label : `${label}\n${year}`;
    previous = year;
    return { label: text, count, expected };
  });
}

function weekdayPattern(detail: HabitDetailData, labels: string[], names: string[]) {
  const checked = new Set(detail.checkedDays);
  const totals = [0, 0, 0, 0, 0, 0, 0];
  const done = [0, 0, 0, 0, 0, 0, 0];
  // The period starts at the first check; if there is none, at creation.
  const start = detail.checkedDays.length
    ? detail.checkedDays.reduce((earliest, day) => (day < earliest ? day : earliest))
    : detail.createdDay;

  for (let day = start; day <= detail.today; day = addDays(day, 1)) {
    const index = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
    totals[index]++;
    if (checked.has(day)) done[index]++;
  }

  return labels.map((label, i) => ({
    label,
    name: names[i],
    count: done[i],
    total: totals[i],
    pct: totals[i] ? Math.round((done[i] / totals[i]) * 100) : 0,
  }));
}

function monthProgress(detail: HabitDetailData) {
  const prefix = detail.today.slice(0, 7);
  const done = detail.checkedDays.filter((day) => day.startsWith(prefix)).length;
  const elapsed = Number(detail.today.slice(8, 10));
  return Math.round((done / elapsed) * 100);
}

function motivation(detail: HabitDetailData, thisWeek: number, t: TFunction) {
  if (detail.bestStreak === 0) {
    const missing = detail.quota - thisWeek;
    if (missing <= 0) return t("detail.motivation.done");
    return t("detail.motivation.missing", { count: missing });
  }
  if (detail.streak >= detail.bestStreak) return t("detail.motivation.best");
  if (detail.streak === 0) return t("detail.motivation.record", { count: detail.bestStreak });
  const missing = detail.bestStreak - detail.streak;
  return t("detail.motivation.tie", { count: missing });
}

function shiftMonth(month: string, delta: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + delta, 1)).toISOString().slice(0, 7);
}
