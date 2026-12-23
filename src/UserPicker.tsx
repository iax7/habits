import { motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { createUser, updateUser } from "./api";
import { ArrowButton } from "./ArrowButton";
import type { User } from "./types";
import { UserAvatar } from "./UserAvatar";
import { useDialogViewport } from "./useDialogViewport";

type Form = { user: User | null } | null;

type Props = {
  users: User[];
  activeId: number | null;
  offline?: boolean;
  onSelect: (user: User) => void;
  onSaved: (user: User, isNew: boolean) => void;
  onBack?: () => void;
};

export function UserPicker({ users, activeId, offline = false, onSelect, onSaved, onBack }: Props) {
  const { t } = useTranslation();
  const [form, setForm] = useState<Form>(null);

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,197,94,0.08),transparent_60%)]" />
      <div className="relative mx-auto max-w-xl px-4 py-8">
        <header className="flex items-center gap-3">
          {onBack && <ArrowButton onClick={onBack} label={t("common.back")} />}
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{t("users.title")}</h1>
            <p className="text-sm text-neutral-400">{t("users.subtitle")}</p>
          </div>
        </header>

        {offline && (
          <p className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {t("users.offline")}
          </p>
        )}

        {users.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-neutral-400">
            {t("users.empty")}
          </p>
        ) : (
          <motion.ul
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.045 } } }}
            className="mt-6 space-y-2"
          >
            {users.map((user) => {
              const active = user.id === activeId;
              return (
                <motion.li
                  key={user.id}
                  variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  className={`flex items-center gap-1 rounded-2xl bg-neutral-900/80 p-2 ring-1 backdrop-blur transition-shadow ${
                    active
                      ? "ring-emerald-400/40 shadow-[0_0_28px_-14px_rgba(52,211,153,0.9)]"
                      : "ring-white/10"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(user)}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/5 active:scale-[0.99]"
                  >
                    <UserAvatar user={user} size={44} />
                    <span className="truncate font-medium">{user.name}</span>
                    {active && (
                      <span className="ml-auto shrink-0 text-xs text-emerald-400">
                        {t("users.active")}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ user })}
                    disabled={offline}
                    aria-label={t("users.editAria", { name: user.name })}
                    className="grid size-10 shrink-0 place-items-center rounded-full text-neutral-400 transition hover:bg-white/5 hover:text-neutral-100 disabled:opacity-30 disabled:hover:bg-transparent"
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
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </button>
                </motion.li>
              );
            })}
          </motion.ul>
        )}

        <button
          type="button"
          onClick={() => setForm({ user: null })}
          disabled={offline}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-sm text-neutral-200 transition hover:bg-white/5 active:scale-[0.99] disabled:opacity-40 disabled:hover:bg-transparent"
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
          {t("users.new")}
        </button>
      </div>

      <UserForm
        form={form}
        onClose={() => setForm(null)}
        onSaved={(user, isNew) => {
          onSaved(user, isNew);
          setForm(null);
        }}
      />
    </main>
  );
}

function UserForm({
  form,
  onClose,
  onSaved,
}: {
  form: Form;
  onClose: () => void;
  onSaved: (user: User, isNew: boolean) => void;
}) {
  const { t } = useTranslation();
  const open = form !== null;
  const editing = form?.user ?? null;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useDialogViewport(ref, open);

  useEffect(() => {
    if (!form) return;
    setName(editing?.name ?? "");
    setEmail(editing?.email ?? "");
    setError(null);
  }, [form, editing]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const body = { name: trimmed, email: email.trim() || null };
      const saved = editing ? await updateUser(editing.id, body) : await createUser(body);
      onSaved(saved, !editing);
    } catch {
      setError(t("users.saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-1rem)] w-[min(22rem,90vw)] overflow-y-auto rounded-2xl border-0 bg-neutral-900 p-6 text-neutral-100 shadow-2xl ring-1 ring-white/10"
    >
      <form onSubmit={submit}>
        <p className="mb-3 text-sm font-medium">
          {t(editing ? "users.editTitle" : "users.newTitle")}
        </p>

        <label className="sr-only" htmlFor="user-name">
          {t("common.name")}
        </label>
        <input
          id="user-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("common.name")}
          maxLength={80}
          className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-white/30"
        />

        <label className="mt-5 block text-xs text-neutral-400" htmlFor="user-email">
          {t("common.email")}
        </label>
        <input
          id="user-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("users.emailPlaceholder")}
          maxLength={254}
          className="mt-2 w-full rounded-lg bg-white/5 px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-white/30"
        />
        <p className="mt-2 text-xs leading-relaxed text-neutral-500">{t("users.emailHint")}</p>

        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-300 transition hover:border-white/25 hover:bg-white/5 active:scale-[0.98]"
          >
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="flex-1 rounded-lg bg-white px-3 py-2 text-sm font-medium text-neutral-950 transition hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-40"
          >
            {t(editing ? "common.save" : "common.create")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
