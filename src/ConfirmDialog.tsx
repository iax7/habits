import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

type Props = {
  open: boolean;
  title: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmDisabled?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
};

export function ConfirmDialog({
  open,
  title,
  confirmLabel,
  cancelLabel,
  confirmDisabled = false,
  destructive = false,
  onConfirm,
  onCancel,
  children,
}: Props) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
      className="m-auto w-[min(22rem,90vw)] rounded-2xl border-0 bg-neutral-900 p-5 text-neutral-100 shadow-2xl ring-1 ring-white/10"
    >
      <p className="text-sm leading-relaxed text-neutral-200">{title}</p>
      {children}
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-300 transition hover:border-white/25 hover:bg-white/5 active:scale-[0.98]"
        >
          {cancelLabel ?? t("common.cancel")}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={confirmDisabled}
          className={`rounded-lg px-3 py-2 text-sm font-medium transition active:scale-[0.98] disabled:opacity-40 ${
            destructive
              ? "bg-red-600 text-white hover:bg-red-500"
              : "bg-white text-neutral-950 hover:bg-neutral-200"
          }`}
        >
          {confirmLabel ?? t("common.confirmUnmark")}
        </button>
      </div>
    </dialog>
  );
}
