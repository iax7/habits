export function ArrowButton({
  onClick,
  label,
  direction = "left",
  disabled,
}: {
  onClick: () => void;
  label: string;
  direction?: "left" | "right";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid size-10 shrink-0 place-items-center rounded-full border border-white/15 text-neutral-200 transition hover:bg-white/5 disabled:opacity-30"
    >
      <svg
        viewBox="0 0 24 24"
        className={`size-5 ${direction === "right" ? "rotate-180" : ""}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
