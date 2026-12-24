import { Link } from "@/planner/components/nav";
import { TRAILS } from "@/planner/lib/trails";
import { Octagon } from "./ui";

// The ready-made journeys, as cards that start planning with every mazaar of the trail already chosen.
export function TrailList({ headingId }: { headingId: string }) {
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-2xl font-medium">
        Ready-made trails
      </h2>
      <p className="mt-2 max-w-2xl text-ink-2">
        Start with every mazaar of a trail chosen, then add where you set out from. You can still add or remove any.
      </p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TRAILS.map((t) => (
          <li key={t.id}>
            <Link
              href={`/plan/new?trail=${t.id}`}
              className="flex h-full items-start gap-3 rounded-panel border border-line bg-surface p-4 transition-colors hover:border-ink"
            >
              <Octagon tone={t.id.startsWith("duat") ? "stop" : "nearby"} size={32} label={t.mazaarIds.length} />
              <span className="min-w-0">
                <span className="block font-semibold leading-snug">{t.title}</span>
                <span className="mt-0.5 block text-sm text-ink-2">{t.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
