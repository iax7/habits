import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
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
import { AnimatedNumber } from "./AnimatedNumber";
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
const TOOLTIP_WRAPPER_STYLE = {
  visibility: "visible" as const,
  transition: "transform 80ms ease-out",
};

type TooltipItem = {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
  payload?: { count?: number; total?: number };
};

type ChartTooltipContentProps = {
  active?: boolean;
  label?: string | number;
  payload?: readonly TooltipItem[];
  fallbackColor: string;
  labelFormatter?: (label: string) => string;
  formatValue?: (value: number | string, item: TooltipItem) => string;
  filterItem?: (item: TooltipItem) => boolean;
};

function ChartTooltipContent({
  active,
  label,
  payload,
  fallbackColor,
  labelFormatter,
  formatValue,
  filterItem,
}: ChartTooltipContentProps) {
  const reduce = useReducedMotion();
  const last = useRef<{ label?: string | number; payload: readonly TooltipItem[] }>({
    payload: [],
  });
  const visible = Boolean(
    active && payload?.some((item) => !filterItem || filterItem(item)),
  );
  if (visible && payload) last.current = { label, payload };
  const shown = visible ? { label, payload: payload ?? [] } : last.current;
  const rawLabel = shown.label === undefined ? "" : String(shown.label);
  const labelText = labelFormatter ? labelFormatter(rawLabel) : rawLabel;
  const items = filterItem ? shown.payload.filter(filterItem) : shown.payload;

  return (
    <motion.div
      aria-hidden={!visible}
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: reduce ? 0 : visible ? 0.09 : 0.06, ease: "easeOut" }}
      style={{
        ...TOOLTIP_STYLE,
        padding: "8px 10px",
        pointerEvents: "none",
        width: "max-content",
        minWidth: 84,
      }}
    >
      {items.length > 0 && (
        <>
          {labelText && <p className="mb-1 text-neutral-100">{labelText}</p>}
          <div className="space-y-0.5">
            {items.map((item, index) => (
              <div key={`${String(item.dataKey ?? index)}`} className="flex items-center gap-1.5">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color ?? fallbackColor }}
                />
                <span className="text-neutral-400">{item.name}</span>
                <span className="ml-auto pl-2 font-medium tabular-nums text-neutral-100">
                  {formatValue && item.value !== undefined
                    ? formatValue(item.value, item)
                    : String(item.value ?? "")}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </motion.div>
  );
}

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

const WEEKDAY_RANGES = ["30d", "3m", "6m", "all"] as const;
type WeekdayRange = (typeof WEEKDAY_RANGES)[number];
const WEEKDAY_RANGE_LABELS = {
  "30d": "detail.weekdayRange.30d",
  "3m": "detail.weekdayRange.3m",
  "6m": "detail.weekdayRange.6m",
  all: "detail.weekdayRange.all",
} as const;

type Props = {
  id: number;
  onBack: () => void;
  onChanged: () => void;
};

export function HabitDetail({ id, onBack, onChanged }: Props) {
  const [detail, setDetail] = useState<HabitDetailData | null>(null);
  const [error, setError] = useState<{ notFound: boolean } | null>(null);
  const [pendingDay, setPendingDay] = useState<string | null>(null);
  const [, setCalendarRevision] = useState(0);
  const [archiving, setArchiving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [weekdayRange, setWeekdayRange] = useState<WeekdayRange>("all");
  const [weekdayMenuOpen, setWeekdayMenuOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const dayLabels = useMemo(() => weekdayLabels(locale), [locale]);
  const dayNames = useMemo(() => weekdayNames(locale), [locale]);
  // Stable data reference so unrelated re-renders (e.g. opening the range menu) do not restart
  // the chart animation, which hides the bar labels while it runs.
  const weekdays = useMemo(
    () => (detail ? weekdayPattern(detail, dayLabels, dayNames, weekdayRange) : []),
    [detail, dayLabels, dayNames, weekdayRange],
  );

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
          {error ? (
            <LoadError
              notFound={error.notFound}
              onRetry={
                error.notFound
                  ? undefined
                  : () => {
                      setError(null);
                      void load();
                    }
              }
            />
          ) : (
            <Loading />
          )}
        </div>
      </main>
    );
  }

  const color = detail.color ?? "#22c55e";
  const monthPct = monthProgress(detail);
  const daysWithData = weekdays.filter((day) => day.total > 0);
  const hasChecks = daysWithData.some((day) => day.count > 0);
  const hardest = hasChecks
    ? [...daysWithData].sort((a, b) => a.pct - b.pct || b.total - a.total)[0]
    : undefined;
  const best = hasChecks
    ? [...daysWithData].sort((a, b) => b.pct - a.pct || b.count - a.count)[0]
    : undefined;
  const thisWeek = detail.checkedDays.filter((day) => day >= mondayOf(detail.today)).length;
  const motivationText = motivation(detail, thisWeek, t);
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

        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={motivationText}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="text-sm text-neutral-300"
          >
            {motivationText}
          </motion.p>
        </AnimatePresence>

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
            delay={0.04}
          />
          <Stat
            label={t("detail.thisMonth")}
            value={monthPct}
            suffix="%"
            color={color}
            delay={0.08}
          />
        </div>

        <Card delay={0.06}>
          <CardTitle>{t("detail.lastSixMonths")}</CardTitle>
          <Heatmap detail={detail} color={color} />
        </Card>

        <Card delay={0.1}>
          <CardTitle>{t("detail.markDay")}</CardTitle>
          <Calendar
            detail={detail}
            color={color}
            onToggle={toggle}
            onMonthChange={() => setCalendarRevision((revision) => revision + 1)}
          />
        </Card>

        <Card delay={0.14} className={weekdayMenuOpen ? "z-20" : undefined}>
          <CardTitle
            help={t("detail.weekdaysHelp")}
            action={
              <PeriodSelect
                value={weekdayRange}
                options={WEEKDAY_RANGES.map((range) => ({
                  value: range,
                  label: t(WEEKDAY_RANGE_LABELS[range]),
                }))}
                onChange={setWeekdayRange}
                onOpenChange={setWeekdayMenuOpen}
                menuLabel={t("detail.weekdays")}
              />
            }
          >
            {t("detail.weekdays")}
          </CardTitle>
          <WeekdayChart data={weekdays} color={color} />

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

        <HistoryCard detail={detail} color={color} delay={0.18} />

        <Card delay={0.22}>
          <CardTitle>{t("detail.manage")}</CardTitle>
          <p className="text-sm text-neutral-400">
            {t(detail.archivedAt ? "detail.archivedNote" : "detail.archiveNote")}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void toggleArchived()}
              disabled={archiving}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-200 transition hover:border-white/25 hover:bg-white/5 active:scale-[0.98] disabled:opacity-40"
            >
              {t(detail.archivedAt ? "detail.unarchive" : "detail.archive")}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setConfirmDelete(true);
              }}
              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-500 active:scale-[0.98]"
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

const WeekdayChart = memo(function WeekdayChart({
  data,
  color,
}: {
  data: ReturnType<typeof weekdayPattern>;
  color: string;
}) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  return (
    <ResponsiveContainer width="100%" height={224}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 36, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
        <XAxis
          type="number"
          domain={[0, 100]}
          ticks={[0, 50, 100]}
          tickFormatter={(value) => `${value}%`}
          tick={AXIS_TICK}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="label"
          width={32}
          tick={AXIS_TICK}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          wrapperStyle={TOOLTIP_WRAPPER_STYLE}
          cursor={{ fill: "rgba(255,255,255,0.04)" }}
          content={
            <ChartTooltipContent
              fallbackColor={color}
              formatValue={(_, item) =>
                t("detail.weekdaysTooltip", {
                  count: item.payload?.total ?? 0,
                  done: item.payload?.count ?? 0,
                  total: item.payload?.total ?? 0,
                })
              }
            />
          }
        />
        <Bar
          dataKey="pct"
          name={t("detail.met")}
          fill={color}
          radius={[0, 4, 4, 0]}
          minPointSize={2}
          animationDuration={600}
          animationEasing="ease-out"
          isAnimationActive={!reduce}
        >
          <LabelList
            dataKey="pct"
            position="right"
            formatter={(value) => `${value}%`}
            fill="#e5e5e5"
            fontSize={12}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
});

function LoadError({ notFound, onRetry }: { notFound: boolean; onRetry?: () => void }) {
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
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-full border border-white/15 px-4 py-2 text-sm text-neutral-200 transition hover:bg-white/5"
        >
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}

function Card({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay,
        duration: 0.32,
        ease: [0.22, 1, 0.36, 1],
        layout: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
      }}
      className={`relative rounded-2xl bg-neutral-900/60 p-4 ring-1 ring-white/10 backdrop-blur ${className}`}
    >
      {children}
    </motion.section>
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
  delay = 0,
}: {
  label: string;
  value: number;
  suffix: string;
  color: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl bg-neutral-900/60 p-3 ring-1 ring-white/10"
    >
      <p className="text-[10px] uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color }}>
        <AnimatedNumber value={value} />
        <span className="ml-0.5 text-xs font-normal text-neutral-400">{suffix}</span>
      </p>
    </motion.div>
  );
}

function Heatmap({ detail, color }: { detail: HabitDetailData; color: string }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const [tip, setTip] = useState<{ text: string; x: number; y: number; below: boolean } | null>(
    null,
  );
  const checked = useMemo(() => new Set(detail.checkedDays), [detail.checkedDays]);
  const weeks = useMemo(() => {
    const start = addDays(mondayOf(detail.today), -7 * 25);
    return Array.from({ length: 26 }, (_, week) =>
      Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)),
    );
  }, [detail.today]);
  const pastDays = weeks.flat().filter((day) => day <= detail.today);
  const checkedCount = pastDays.filter((day) => checked.has(day)).length;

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

  function showTip(target: HTMLElement, text: string) {
    const rect = target.getBoundingClientRect();
    const half = 72;
    const x = Math.min(Math.max(rect.left + rect.width / 2, half), window.innerWidth - half);
    const below = rect.top < 44;
    setTip({ text, x, y: below ? rect.bottom + 6 : rect.top - 6, below });
  }

  return (
    <>
      <div
        role="img"
        aria-label={t("detail.heatmapSummary", {
          checked: checkedCount,
          total: pastDays.length,
        })}
        className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1"
      >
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
          {weeks.flat().map((day, index) => {
            const future = day > detail.today;
            const isChecked = checked.has(day);
            const label = future
              ? null
              : `${formatDayMonth(locale, day)} · ${t(
                  isChecked ? "detail.dayDone" : "detail.dayNotChecked",
                )}`;
            return (
              <motion.div
                key={day}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  delay: Math.min(index * 0.0015, 0.24),
                  duration: 0.22,
                  ease: "easeOut",
                }}
                onPointerEnter={(e) => {
                  if (label) showTip(e.currentTarget, label);
                }}
                onPointerLeave={() => setTip(null)}
                className="relative aspect-square rounded-[2px] transition-[scale,filter] duration-150 hover:z-10 hover:scale-[1.15] hover:brightness-110"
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

      {tip &&
        createPortal(
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.08, ease: "easeOut" }}
            className="pointer-events-none fixed z-50 whitespace-nowrap rounded-md bg-neutral-800 px-2 py-1 text-[11px] leading-none text-neutral-100 shadow-xl ring-1 ring-white/10"
            style={{
              left: tip.x,
              top: tip.y,
              translate: tip.below ? "-50% 0" : "-50% -100%",
            }}
          >
            {tip.text}
          </motion.div>,
          document.body,
        )}
    </>
  );
}

function Calendar({
  detail,
  color,
  onToggle,
  onMonthChange,
}: {
  detail: HabitDetailData;
  color: string;
  onToggle: (day: string) => void;
  onMonthChange?: () => void;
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

  const canGoNext = month < detail.today.slice(0, 7);

  function go(delta: number) {
    if (delta > 0 && !canGoNext) return;
    setDirection(delta);
    setMonth(shiftMonth(month, delta));
    onMonthChange?.();
  }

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
              className="w-full p-1"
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
                    ? "rounded-full"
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
                      whileTap={allowed ? { scale: 0.9 } : undefined}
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

function HistoryCard({
  detail,
  color,
  delay = 0,
}: {
  detail: HabitDetailData;
  color: string;
  delay?: number;
}) {
  const { t, i18n } = useTranslation();
  const reduce = useReducedMotion();
  const [period, setPeriod] = useState<Period>("month");
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [narrowChart, setNarrowChart] = useState(() => window.innerWidth < 360);
  const data = useMemo(
    () => historyPoints(detail, period, i18n.language, t),
    [detail, period, i18n.language, t],
  );

  useEffect(() => {
    const update = () => setNarrowChart(window.innerWidth < 360);
    addEventListener("resize", update);
    return () => removeEventListener("resize", update);
  }, []);

  return (
    <Card delay={delay} className={periodMenuOpen ? "z-20" : undefined}>
      <CardTitle
        action={
          <PeriodSelect
            value={period}
            options={PERIODS.map((option) => ({
              value: option,
              label: t(PERIOD_LABELS[option]),
            }))}
            onChange={setPeriod}
            onOpenChange={setPeriodMenuOpen}
            menuLabel={t("detail.history")}
          />
        }
      >
        {t("detail.history")}
      </CardTitle>
      <ResponsiveContainer width="100%" height={180}>
        <ComposedChart
          key={period}
          data={data}
          margin={{ top: 24, right: 4, left: 0, bottom: 0 }}
          barCategoryGap="18%"
        >
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={HistoryTick}
            interval={narrowChart ? "preserveStartEnd" : 0}
            axisLine={false}
            tickLine={false}
            height={38}
          />
          <YAxis hide />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            cursor={{ fill: "rgba(255,255,255,0.04)", stroke: "none" }}
            content={
              <ChartTooltipContent
                fallbackColor={color}
                labelFormatter={(label) => label.replace("\n", " ")}
                filterItem={(item) => (item.payload?.count ?? 0) > 0}
              />
            }
          />
          <Bar
            dataKey="count"
            name={t("detail.seriesDone")}
            fill={color}
            radius={[3, 3, 0, 0]}
            maxBarSize={56}
            animationDuration={500}
            animationEasing="ease-out"
            isAnimationActive={!reduce}
          >
            <LabelList dataKey="count" position="top" fill="#e5e5e5" fontSize={12} />
          </Bar>
          {data.some((point) => point.count > 0) && (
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
              animationDuration={700}
              animationEasing="ease-out"
              isAnimationActive={!reduce}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );
}

function PeriodSelect<T extends string>({
  value,
  options,
  onChange,
  onOpenChange,
  menuLabel,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  onOpenChange?: (open: boolean) => void;
  menuLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();
  const current = options.find((option) => option.value === value)?.label ?? "";

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[options.findIndex((option) => option.value === value)]?.focus();
  }, [open, value, options]);

  function close(refocus = true) {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }

  function onKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    const currentIndex = itemRefs.current.findIndex((item) => item === document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const delta = e.key === "ArrowDown" ? 1 : -1;
      const base = currentIndex < 0 ? (delta > 0 ? -1 : 0) : currentIndex;
      itemRefs.current[(base + delta + options.length) % options.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      itemRefs.current[options.length - 1]?.focus();
    }
  }

  return (
    <div
      className="relative"
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        if (open && !e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-white/10 px-3 text-sm text-neutral-300 transition hover:bg-white/5 active:scale-[0.98]"
      >
        {current}
        <motion.svg
          viewBox="0 0 24 24"
          className="size-4"
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </motion.svg>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="backdrop"
              aria-hidden="true"
              onClick={() => setOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="fixed inset-0 z-10 cursor-default"
            />
            <motion.div
              key="menu"
              id={menuId}
              role="menu"
              aria-label={menuLabel}
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.14, ease: "easeOut" }}
              className="absolute right-0 z-20 mt-1 w-36 origin-top-right rounded-xl bg-neutral-800 p-1 shadow-xl ring-1 ring-white/10"
            >
              {options.map((option, index) => (
                <motion.button
                  key={option.value}
                  ref={(element) => {
                    itemRefs.current[index] = element;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={option.value === value}
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.02, duration: 0.14 }}
                  onClick={() => {
                    onChange(option.value);
                    close();
                  }}
                  className={`flex min-h-11 w-full items-center rounded-md px-3 text-left text-sm transition ${
                    option.value === value
                      ? "bg-white/10 text-neutral-100"
                      : "text-neutral-400 hover:bg-white/5"
                  }`}
                >
                  {option.label}
                </motion.button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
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
      <text y={0} dy={14} textAnchor="middle" fill="#a3a3a3" fontSize={12}>
        {main}
      </text>
      {sub && (
        <text y={0} dy={27} textAnchor="middle" fill="#737373" fontSize={10}>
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

function weekdayPattern(
  detail: HabitDetailData,
  labels: string[],
  names: string[],
  range: WeekdayRange,
) {
  const checked = new Set(detail.checkedDays);
  const totals = [0, 0, 0, 0, 0, 0, 0];
  const done = [0, 0, 0, 0, 0, 0, 0];
  // The period starts at the first check; if there is none, at creation.
  let start = detail.checkedDays.length
    ? detail.checkedDays.reduce((earliest, day) => (day < earliest ? day : earliest))
    : detail.createdDay;
  const cutoff = weekdayCutoff(detail.today, range);
  if (cutoff && cutoff > start) start = cutoff;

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

function weekdayCutoff(today: string, range: WeekdayRange) {
  if (range === "all") return undefined;
  if (range === "30d") return addDays(today, -29);
  const date = new Date(`${today}T12:00:00Z`);
  const months = range === "3m" ? 3 : 6;
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - months + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.toISOString().slice(0, 10);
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
