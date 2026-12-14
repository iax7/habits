import { motion } from "motion/react";
import { useRef, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { backupSchema, type Backup } from "../shared/backup";
import { deleteUser, exportUrl, importBackup } from "./api";
import { buildInfo } from "./build-info";
import { ConfirmDialog } from "./ConfirmDialog";
import { ArrowButton } from "./ArrowButton";
import { formatDateTime } from "./dates";
import { locales, setLocale } from "./i18n";
import type { User } from "./types";

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function Settings({
  user,
  offline = false,
  onBack,
  onImported,
  onDeleted,
}: {
  user: User;
  offline?: boolean;
  onBack: () => void;
  onImported: () => Promise<void>;
  onDeleted: () => void;
}) {
  const { t, i18n } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setResult(null);

    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setError(t("settings.errors.invalidJson"));
      return;
    }

    const backup = backupSchema.safeParse(parsed);
    if (!backup.success) {
      setError(t("settings.errors.invalidBackup"));
      return;
    }
    if (backup.data.habits.length === 0) {
      setError(t("settings.errors.emptyBackup"));
      return;
    }
    setPending(backup.data);
  }

  async function confirmImport() {
    if (!pending || busy) return;
    if (offline) {
      setError(t("settings.errors.offlineImport"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await importBackup(pending);
      setResult(
        t("settings.imported", {
          habits: res.habits,
          checks: res.checks,
          habitWord: t("common.habit", { count: res.habits }),
          checkWord: t("common.check", { count: res.checks }),
        }),
      );
      await onImported();
    } catch {
      setError(t("settings.errors.importFailed"));
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  async function confirmDelete() {
    if (deleting) return;
    if (offline) {
      setDeleteError(t("settings.errors.offlineDelete"));
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteUser(user.id);
      onDeleted();
    } catch {
      setDeleteError(t("settings.errors.deleteFailed"));
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  }

  const recordCount = pending?.habits.reduce((sum, habit) => sum + habit.checks.length, 0) ?? 0;

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,197,94,0.08),transparent_60%)]" />
      <div className="relative mx-auto max-w-xl px-4 py-8">
        <header className="flex items-center gap-3">
          <ArrowButton onClick={onBack} label={t("common.back")} />
          <h1 className="text-2xl font-semibold tracking-tight">{t("settings.title")}</h1>
        </header>

        {offline && (
          <p className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {t("settings.offline")}
          </p>
        )}

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 rounded-2xl bg-neutral-900/60 p-4 ring-1 ring-white/10 backdrop-blur"
        >
          <h2 className="flex items-center gap-2 text-sm font-medium text-neutral-300">
            <svg {...iconProps} className="size-4" aria-hidden>
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M3 5v14a9 3 0 0 0 18 0V5" />
              <path d="M3 12a9 3 0 0 0 18 0" />
            </svg>
            {t("settings.data")}
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            {t("settings.backupNote", { name: user.name })}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/5 pt-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={offline}
              className="flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-200 transition hover:border-white/25 hover:bg-white/5 active:scale-[0.98] disabled:opacity-40 disabled:hover:border-white/15 disabled:hover:bg-transparent"
            >
              <svg {...iconProps} className="size-4" aria-hidden>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <path d="m17 8-5-5-5 5" />
                <path d="M12 3v12" />
              </svg>
              {t("common.import")}
            </button>
            {offline ? (
              <span className="flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-200 opacity-40">
                <svg {...iconProps} className="size-4" aria-hidden>
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <path d="m7 10 5 5 5-5" />
                  <path d="M12 15V3" />
                </svg>
                {t("common.export")}
              </span>
            ) : (
              <a
                href={exportUrl(user.id)}
                download
                className="flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-200 transition hover:border-white/25 hover:bg-white/5 active:scale-[0.98]"
              >
                <svg {...iconProps} className="size-4" aria-hidden>
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <path d="m7 10 5 5 5-5" />
                  <path d="M12 15V3" />
                </svg>
                {t("common.export")}
              </a>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={pickFile}
            className="hidden"
          />
          {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
          {result && <p className="mt-3 text-sm text-emerald-400">{result}</p>}
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 rounded-2xl bg-red-500/10 p-4 ring-1 ring-red-500/30 backdrop-blur"
        >
          <h2 className="flex items-center gap-2 text-sm font-medium text-red-300">
            <svg {...iconProps} className="size-4" aria-hidden>
              <path d="M3 6h18" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              <path d="M10 11v6M14 11v6" />
            </svg>
            {t("settings.deleteData")}
          </h2>
          <p className="mt-1 text-sm text-neutral-400">
            {t("settings.deleteNote", { name: user.name })}
          </p>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            disabled={offline}
            className="mt-3 w-full rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-500 active:scale-[0.98] disabled:opacity-40 disabled:hover:bg-red-600"
          >
            {t("settings.deleteData")}
          </button>
          {deleteError && <p className="mt-3 text-sm text-red-300">{deleteError}</p>}
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 rounded-2xl bg-neutral-900/60 p-4 ring-1 ring-white/10 backdrop-blur"
        >
          <h2 className="flex items-center gap-2 text-sm font-medium text-neutral-300">
            <svg {...iconProps} className="size-4" aria-hidden>
              <circle cx="12" cy="12" r="10" />
              <path d="M2 12h20" />
              <path d="M12 2a15.3 15.3 0 0 1 0 20a15.3 15.3 0 0 1 0-20" />
            </svg>
            {t("settings.language")}
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/5 pt-3">
            {locales.map((locale) => (
              <button
                key={locale}
                type="button"
                onClick={() => setLocale(locale)}
                aria-pressed={i18n.language === locale}
                className={`rounded-lg border px-3 py-2 text-sm transition ${
                  i18n.language === locale
                    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
                    : "border-white/15 text-neutral-200 hover:border-white/25 hover:bg-white/5"
                }`}
              >
                {t(locale === "es-MX" ? "settings.languageEs" : "settings.languageEn")}
              </button>
            ))}
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 rounded-2xl bg-neutral-900/60 p-4 ring-1 ring-white/10 backdrop-blur"
        >
          <h2 className="flex items-center gap-2 text-sm font-medium text-neutral-300">
            <svg {...iconProps} className="size-4" aria-hidden>
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4" />
              <path d="M12 8h.01" />
            </svg>
            {t("settings.about")}
          </h2>
          <dl className="mt-3 space-y-3 border-t border-white/5 pt-3 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-neutral-400">{t("settings.version")}</dt>
              <dd className="font-mono text-neutral-200">{buildInfo.version}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-neutral-400">{t("settings.commit")}</dt>
              <dd className="font-mono text-neutral-200">
                <a
                  href="https://github.com/iax7/habits"
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-white/20 underline-offset-4 hover:text-emerald-300"
                >
                  {buildInfo.commit}
                </a>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-neutral-400">{t("settings.built")}</dt>
              <dd className="text-neutral-200" title={buildInfo.date}>
                {formatDateTime(i18n.language, buildInfo.date)}
              </dd>
            </div>
          </dl>
        </motion.section>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={t("settings.importTitle", {
          habits: pending?.habits.length ?? 0,
          checks: recordCount,
          habitWord: t("common.habit", { count: pending?.habits.length ?? 0 }),
          checkWord: t("common.check", { count: recordCount }),
        })}
        confirmLabel={t("common.import")}
        confirmDisabled={busy}
        onConfirm={() => void confirmImport()}
        onCancel={() => setPending(null)}
      >
        <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto border-t border-white/5 pt-3 text-sm">
          {pending?.habits.map((habit, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3">
              <span className="truncate text-neutral-200">
                {habit.name}
                {habit.archivedAt && (
                  <span className="ml-1 text-xs text-neutral-500">{t("settings.archived")}</span>
                )}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-neutral-400">
                {habit.checks.length} {t("common.check", { count: habit.checks.length })}
              </span>
            </li>
          ))}
        </ul>
      </ConfirmDialog>

      <ConfirmDialog
        open={deleteOpen}
        title={t("settings.deleteConfirm", { name: user.name })}
        confirmLabel={t("common.delete")}
        destructive
        confirmDisabled={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </main>
  );
}
