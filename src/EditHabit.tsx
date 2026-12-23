import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { COLORS, COLOR_KEYS } from "./CreateHabit";
import type { HabitDetail } from "./types";
import { useDialogViewport } from "./useDialogViewport";

type Values = { name: string; quota: number; color: string };

type Props = {
  habit: HabitDetail;
  onSave: (values: Values) => Promise<void>;
};

export function EditHabit({ habit, onSave }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(habit.name);
  const [quota, setQuota] = useState(habit.quota);
  const [color, setColor] = useState(habit.color ?? COLORS[0]);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useDialogViewport(ref, open);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function start() {
    setName(habit.name);
    setQuota(habit.quota);
    setColor(habit.color ?? COLORS[0]);
    setOpen(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await onSave({ name: trimmed, quota, color });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        aria-label={t("habit.edit")}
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
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>

      <dialog
        ref={ref}
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === ref.current) setOpen(false);
        }}
        className="m-auto max-h-[calc(100dvh-1rem)] w-[min(22rem,90vw)] overflow-y-auto rounded-2xl border-0 bg-neutral-900 p-6 text-neutral-100 shadow-2xl ring-1 ring-white/10"
      >
        <form onSubmit={submit}>
          <p className="mb-3 text-sm font-medium">{t("habit.edit")}</p>

          <label className="sr-only" htmlFor="edit-habit-name">
            {t("common.name")}
          </label>
          <input
            id="edit-habit-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("common.name")}
            maxLength={80}
            className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-white/30"
          />

          <p id="edit-quota-label" className="mt-5 mb-2 text-xs text-neutral-400">
            {t("common.daysPerWeek")}
          </p>
          <div role="group" aria-labelledby="edit-quota-label" className="grid grid-cols-7 gap-1">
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

          <p id="edit-color-label" className="mt-5 mb-2 text-xs text-neutral-400">
            {t("common.color")}
          </p>
          <div role="group" aria-labelledby="edit-color-label" className="grid grid-cols-5 gap-2">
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
              onClick={() => setOpen(false)}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-300 transition hover:border-white/25 hover:bg-white/5 active:scale-[0.98]"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="flex-1 rounded-lg bg-white px-3 py-2 text-sm font-medium text-neutral-950 transition hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-40"
            >
              {t("common.save")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
