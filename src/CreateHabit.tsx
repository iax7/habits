import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "./ConfirmDialog";
import { useDialogViewport } from "./useDialogViewport";

export const COLORS = [
  "#22c55e",
  "#3b82f6",
  "#a855f7",
  "#f97316",
  "#ef4444",
  "#eab308",
  "#14b8a6",
  "#06b6d4",
  "#ec4899",
  "#64748b",
];

export const COLOR_KEYS = [
  "green",
  "blue",
  "purple",
  "orange",
  "red",
  "yellow",
  "teal",
  "cyan",
  "pink",
  "slate",
] as const;

type NewHabit = { name: string; quota: number; color: string };

export function CreateHabit({ onCreate }: { onCreate: (habit: NewHabit) => Promise<void> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [name, setName] = useState("");
  const [quota, setQuota] = useState(7);
  const [color, setColor] = useState(COLORS[0]);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useDialogViewport(ref, open);

  const dirty = name.trim() !== "" || quota !== 7 || color !== COLORS[0];

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function reset() {
    setName("");
    setQuota(7);
    setColor(COLORS[0]);
  }

  function requestClose() {
    if (dirty) setConfirmDiscard(true);
    else setOpen(false);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await onCreate({ name: trimmed, quota, color });
      reset();
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 items-center gap-1.5 rounded-full bg-emerald-400 px-4 text-sm font-medium text-neutral-950 shadow-[0_0_24px_-6px_rgba(52,211,153,0.65)] transition hover:bg-emerald-300 active:scale-95"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        {t("habit.new")}
      </button>

      <dialog
        ref={ref}
        onCancel={(e) => {
          e.preventDefault();
          requestClose();
        }}
        onClick={(e) => {
          if (e.target === ref.current) requestClose();
        }}
        className="m-auto max-h-[calc(100dvh-1rem)] w-[min(22rem,90vw)] overflow-y-auto rounded-2xl border-0 bg-neutral-900 p-6 text-neutral-100 shadow-2xl ring-1 ring-white/10"
      >
        <form onSubmit={submit}>
          <label className="sr-only" htmlFor="create-habit-name">
            {t("common.name")}
          </label>
          <input
            id="create-habit-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("common.name")}
            maxLength={80}
            className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-white/30"
          />

          <p id="create-quota-label" className="mt-5 mb-2 text-xs text-neutral-400">
            {t("common.daysPerWeek")}
          </p>
          <div role="group" aria-labelledby="create-quota-label" className="grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, i) => i + 1).map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={quota === n}
                onClick={() => setQuota(n)}
                className={`grid aspect-square place-items-center rounded-lg text-sm transition duration-150 active:scale-90 ${
                  quota === n ? "scale-105 font-semibold" : ""
                }`}
                style={{
                  backgroundColor: quota === n ? color : "rgba(255,255,255,0.06)",
                  color: quota === n ? "#0a0a0a" : "rgba(255,255,255,0.6)",
                  boxShadow: quota === n ? `0 0 16px -4px ${color}` : undefined,
                }}
              >
                {n}
              </button>
            ))}
          </div>

          <p id="create-color-label" className="mt-5 mb-2 text-xs text-neutral-400">
            {t("common.color")}
          </p>
          <div role="group" aria-labelledby="create-color-label" className="grid grid-cols-5 gap-2">
            {COLORS.map((c, index) => (
              <button
                type="button"
                key={c}
                aria-pressed={color === c}
                aria-label={t(`common.colors.${COLOR_KEYS[index]}`)}
                onClick={() => setColor(c)}
                className="aspect-square rounded-full transition duration-150 active:scale-90"
                style={{
                  backgroundColor: c,
                  outline: color === c ? `2px solid ${c}` : undefined,
                  outlineOffset: 2,
                  boxShadow: color === c ? `0 0 14px -2px ${c}` : undefined,
                }}
              />
            ))}
          </div>

          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={requestClose}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-300 transition hover:border-white/25 hover:bg-white/5 active:scale-[0.98]"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="flex-1 rounded-lg bg-white px-3 py-2 text-sm font-medium text-neutral-950 transition hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-40"
            >
              {t("common.create")}
            </button>
          </div>
        </form>
      </dialog>

      <ConfirmDialog
        open={confirmDiscard}
        title={t("habit.discardTitle")}
        confirmLabel={t("habit.discard")}
        cancelLabel={t("habit.keepEditing")}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          reset();
          setConfirmDiscard(false);
          setOpen(false);
        }}
      />
    </>
  );
}
