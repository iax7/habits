import { ArrowButton } from "./HabitDetail";
import { buildInfo } from "./build-info";

export function Settings({ onBack }: { onBack: () => void }) {
  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,197,94,0.08),transparent_60%)]" />
      <div className="relative mx-auto max-w-xl px-4 py-8">
        <header className="flex items-center gap-3">
          <ArrowButton onClick={onBack} label="Volver" />
          <h1 className="text-2xl font-semibold tracking-tight">Ajustes</h1>
        </header>

        <section className="mt-6 rounded-2xl bg-neutral-900/60 p-4 ring-1 ring-white/10 backdrop-blur">
          <h2 className="text-sm font-medium text-neutral-300">Acerca de</h2>
          <dl className="mt-3 space-y-3 border-t border-white/5 pt-3 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-neutral-400">Commit</dt>
              <dd className="font-mono text-neutral-200">{buildInfo.commit}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-neutral-400">Compilado</dt>
              <dd className="text-neutral-200" title={buildInfo.date}>
                {formatDate(buildInfo.date)}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </main>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("es", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
