import { Link } from "@/planner/components/nav";
import { duatAt } from "@/planner/lib/duat";
import type { Mazaar } from "@/planner/lib/mazaars";
import { Octagon } from "./ui";

function restingLine(m: Mazaar) {
  const names = m.duat.length ? duatAt(m.id).map((d) => d.name) : m.others;
  if (names.length === 0) return null;
  return names.length === 1 ? names[0] : `${names[0]} and ${names.length - 1} more`;
}

// Photo slot first, so cards look right now and simply gain a picture once one is added to the data.
function Media({ mazaar, priority }: { mazaar: Mazaar; priority?: boolean }) {
  const isDuat = mazaar.duat.length > 0;
  if (mazaar.image) {
    return (
      <img
        src={mazaar.image.src}
        alt={`${mazaar.name}, ${mazaar.city}`}
        loading={priority ? "eager" : "lazy"}
        className="absolute inset-0 size-full object-cover"
      />
    );
  }
  return (
    <div className={`absolute inset-0 grid place-items-center ${isDuat ? "bg-zari-wash" : "bg-[#eef0eb]"}`} aria-hidden="true">
      <div
        className={`absolute inset-0 bg-[length:14px_14px] [mask-image:radial-gradient(circle_at_center,black_30%,transparent_78%)] ${
          isDuat
            ? "bg-[radial-gradient(var(--color-zari)_1.1px,transparent_1.4px)]"
            : "bg-[radial-gradient(var(--color-line-strong)_1.1px,transparent_1.4px)]"
        }`}
      />
      <span className={`relative grid place-items-center rounded-full p-4 ${isDuat ? "bg-zari-wash" : "bg-[#eef0eb]"}`}>
        <Octagon tone={isDuat ? "stop" : "nearby"} size={56} label={isDuat ? mazaar.duat.length : undefined} />
      </span>
    </div>
  );
}

export function MazaarCard({ mazaar, priority }: { mazaar: Mazaar; priority?: boolean }) {
  const line = restingLine(mazaar);
  const duatLabel = mazaar.duat.length === 1 ? "1 Dai" : `${mazaar.duat.length} Du'aat`;

  return (
    <Link
      href={`/mazaars/${mazaar.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-panel border border-line bg-surface transition-colors hover:border-line-strong"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <Media mazaar={mazaar} priority={priority} />
        {mazaar.duat.length > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-ink px-3 py-1 text-sm font-semibold text-marble">
            {duatLabel}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-serif text-[1.3125rem] font-medium leading-snug group-hover:underline group-hover:decoration-zari group-hover:decoration-2 group-hover:underline-offset-4">
          {mazaar.name}
        </h3>
        <p className="mt-1 text-ink-2">{mazaar.city}</p>
        {line && <p className="mt-3 line-clamp-2 text-sm text-ink-3">{line}</p>}
      </div>
    </Link>
  );
}
