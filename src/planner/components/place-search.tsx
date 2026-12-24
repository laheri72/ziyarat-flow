
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { type Suggestion, fetchPlaces, resolvePlace } from "@/planner/lib/api";
import { type Place, mazaarPlace } from "@/planner/lib/journey";
import { searchMazaars } from "@/planner/lib/mazaars";
import { normalize } from "@/planner/lib/search";
import { CheckIcon, SearchIcon } from "./icons";
import { Octagon } from "./ui";

function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

type Option = { place: Suggestion; group: "mazaar" | "place"; taken: boolean };

type Props = {
  label: string;
  hint?: string;
  placeholder: string;
  includePlaces?: boolean;
  taken?: Set<string>;
  onSelect: (place: Place) => void;
  autoFocus?: boolean;
  labelHidden?: boolean;
};

export function PlaceSearch({ label, hint, placeholder, includePlaces = false, taken, onSelect, autoFocus, labelHidden }: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [resolving, setResolving] = useState(false);
  const [lookupFailed, setLookupFailed] = useState(false);
  // One search session per pick, so Google bills the typing and the lookup together.
  const session = useRef<string | null>(null);
  const sessionId = () => (session.current ??= crypto.randomUUID());
  const trimmed = query.trim();
  const debounced = useDebounced(trimmed, 280);

  const mazaarOptions: Option[] = useMemo(
    () =>
      searchMazaars(trimmed, includePlaces ? 5 : 8).map((m) => ({
        place: mazaarPlace(m.id)!,
        group: "mazaar",
        taken: taken?.has(m.id) ?? false,
      })),
    [trimmed, includePlaces, taken],
  );

  const places = useQuery({
    queryKey: ["places", debounced],
    queryFn: ({ signal }) => fetchPlaces(debounced, sessionId(), undefined, signal),
    enabled: includePlaces && debounced.length >= 2,
    staleTime: 1000 * 60 * 60,
    retry: 0,
  });

  const placeOptions: Option[] = useMemo(
    () =>
      includePlaces && debounced === trimmed
        ? (places.data ?? []).map((p) => ({ place: p, group: "place", taken: false }))
        : [],
    [includePlaces, debounced, trimmed, places.data],
  );

  // When a town's name matches what was typed, the traveller most likely means the town.
  const options = useMemo(() => {
    const q = normalize(trimmed);
    const townFirst = placeOptions.some((o) => normalize(o.place.name).startsWith(q));
    return townFirst ? [...placeOptions, ...mazaarOptions.slice(0, 3)] : [...mazaarOptions, ...placeOptions];
  }, [mazaarOptions, placeOptions, trimmed]);
  const searchingPlaces = includePlaces && trimmed.length >= 2 && (debounced !== trimmed || places.isFetching);
  const showList = open && trimmed.length > 0;
  const activeIndex = Math.min(active, Math.max(0, options.length - 1));

  async function choose(option: Option | undefined) {
    if (!option || option.taken || resolving) return;
    setLookupFailed(false);
    let place: Place;
    try {
      setResolving(true);
      place = await resolvePlace(option.place, sessionId());
    } catch {
      setLookupFailed(true);
      return;
    } finally {
      setResolving(false);
    }
    session.current = null;
    onSelect(place);
    setQuery("");
    setActive(0);
    setOpen(false);
    inputRef.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      if (showList && options.length) {
        e.preventDefault();
        choose(options[activeIndex]);
      }
    } else if (e.key === "Escape") {
      if (open) setOpen(false);
      else setQuery("");
    }
  }

  const optionId = (i: number) => `${id}-opt-${i}`;
  const status = resolving
    ? "Finding the location…"
    : lookupFailed
      ? "That place could not be found. Try again or pick another."
      : !trimmed
    ? ""
    : searchingPlaces && options.length === 0
      ? "Searching…"
      : `${options.length} ${options.length === 1 ? "result" : "results"}`;

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className={labelHidden ? "sr-only" : "mb-2 block text-base font-semibold"}>
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mb-3 text-ink-2">
          {hint}
        </p>
      )}
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showList && options.length ? optionId(activeIndex) : undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-16 w-full rounded-control border-2 border-line-strong bg-surface pl-13 pr-4 text-lg text-ink shadow-[inset_0_1px_2px_rgb(18_48_42/0.06)] outline-none transition-colors placeholder:text-ink-3 focus:border-ink focus-visible:outline-none"
        />
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      {showList && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-panel border border-line bg-surface shadow-lift">
          <ul id={`${id}-list`} role="listbox" aria-label={label} className="max-h-[min(26rem,60vh)] overflow-y-auto py-2">
            {options.map((o, i) => {
              const firstOfGroup = i === 0 || options[i - 1].group !== o.group;
              return (
                <li key={o.place.id} role="presentation">
                  {firstOfGroup && (
                    <p role="presentation" className="px-4 pb-1 pt-3 text-sm font-semibold text-ink-3">
                      {o.group === "mazaar" ? "Mazaars" : "Towns and cities"}
                    </p>
                  )}
                  <div
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === activeIndex}
                    aria-disabled={o.taken || undefined}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(o)}
                    onMouseMove={(e) => {
                      // Browsers can fire mousemove when the list re-renders under a still pointer; ignore those.
                      const last = pointer.current;
                      pointer.current = { x: e.clientX, y: e.clientY };
                      if (last && (last.x !== e.clientX || last.y !== e.clientY)) setActive(i);
                    }}
                    className={`mx-2 flex min-h-14 cursor-pointer items-center gap-3 rounded-control px-3 py-2 ${
                      i === activeIndex ? "bg-zari-wash" : ""
                    } ${o.taken ? "cursor-default opacity-60" : ""}`}
                  >
                    {o.group === "mazaar" ? (
                      <Octagon tone="nearby" size={28} />
                    ) : (
                      <span className="grid size-7 shrink-0 place-items-center">
                        <span className="size-3 rounded-full border-2 border-ink-2" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{o.place.name}</span>
                      {o.place.detail && <span className="block truncate text-sm text-ink-2">{o.place.detail}</span>}
                    </span>
                    {o.taken && (
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-zari-deep">
                        <CheckIcon size={18} /> Added
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {options.length === 0 && !searchingPlaces && (
            <p className="px-5 py-4 text-ink-2">
              {includePlaces
                ? `Nothing matches “${trimmed}”. Try the town’s name, or a shorter spelling.`
                : `No mazaar matches “${trimmed}”. Try the town it is in, or a shorter spelling.`}
            </p>
          )}
          {searchingPlaces && (
            <p className="border-t border-line px-5 py-3 text-sm text-ink-3">Searching towns and cities…</p>
          )}
          {places.isError && includePlaces && (
            <p className="border-t border-line px-5 py-3 text-sm text-alert">Town search is not responding. Mazaars still work.</p>
          )}
          {resolving && <p className="border-t border-line px-5 py-3 text-sm text-ink-3">Finding the location…</p>}
          {lookupFailed && (
            <p className="border-t border-line px-5 py-3 text-sm text-alert">That place could not be found. Try again or pick another.</p>
          )}
        </div>
      )}
    </div>
  );
}
