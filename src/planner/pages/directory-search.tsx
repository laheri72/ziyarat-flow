
import { type ReactNode, useId, useState } from "react";
import { SearchIcon } from "@/planner/components/icons";
import { MazaarCard } from "@/planner/components/mazaar-card";
import { searchMazaars } from "@/planner/lib/mazaars";

// Filters the directory with the same spelling-tolerant search as the planner. Without a query the full listing,
// rendered on the server, is shown unchanged.
export function DirectorySearch({ total, children }: { total: number; children: ReactNode }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const trimmed = query.trim();
  const results = trimmed ? searchMazaars(trimmed, total) : null;

  return (
    <>
      <div className="mt-8 max-w-xl">
        <label htmlFor={id} className="mb-2 block text-base font-semibold">
          Find a mazaar
        </label>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            id={id}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="By name, town, or who rests there"
            autoComplete="off"
            spellCheck={false}
            className="h-14 w-full rounded-control border-2 border-line-strong bg-surface pl-13 pr-4 text-lg outline-none placeholder:text-ink-3 focus:border-ink"
          />
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {results ? `${results.length} ${results.length === 1 ? "mazaar matches" : "mazaraat match"}` : ""}
      </p>

      {results ? (
        <section aria-label="Search results" className="mt-10">
          {results.length > 0 ? (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {results.map((m) => (
                <li key={m.id}>
                  <MazaarCard mazaar={m} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-panel border border-dashed border-line-strong p-6">
              <p className="text-lg font-semibold">No mazaar matches &ldquo;{trimmed}&rdquo;.</p>
              <p className="mt-1 text-ink-2">Try the town it is in, or a shorter spelling.</p>
            </div>
          )}
        </section>
      ) : (
        children
      )}
    </>
  );
}
