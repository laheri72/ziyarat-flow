import { MazaarCard } from "@/planner/components/mazaar-card";
import { SiteFooter } from "@/planner/components/site-footer";
import { SiteHeader } from "@/planner/components/site-header";
import { TrailList } from "@/planner/components/trail-list";
import { MAZAARS, type Mazaar } from "@/planner/lib/mazaars";
import { useTitle } from "@/planner/lib/use-title";
import { DirectorySearch } from "./directory-search";

const GROUP_ORDER = ["Gujarat", "Madhya Pradesh", "Maharashtra", "Rajasthan", "Yemen"];

const groupOf = (m: Mazaar) => (m.countryCode === "IN" ? m.region : m.country);
const anchor = (name: string) => name.toLowerCase().replace(/\s+/g, "-");

// Mazaars of the Du'aat first, in order of the earliest Dai resting there, then the rest by town.
function byImportance(a: Mazaar, b: Mazaar) {
  if (a.duat.length && b.duat.length) return a.duat[0] - b.duat[0];
  if (a.duat.length || b.duat.length) return a.duat.length ? -1 : 1;
  return a.city.localeCompare(b.city);
}

export default function MazaarsPage() {
  useTitle("Mazaars");
  const groups = GROUP_ORDER.map((g) => ({ name: g, list: MAZAARS.filter((m) => groupOf(m) === g).sort(byImportance) })).filter(
    (g) => g.list.length > 0,
  );

  return (
    <>
      <SiteHeader />
      <main id="main" className="site-container pb-24 pt-12">
        <h1 className="text-3xl font-medium sm:text-[3.5rem] sm:leading-[1.05]">Mazaars</h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-2">
          {MAZAARS.length} mazaraat of the Du&apos;aat, Hudood and Awliya, with more being added. Open one to see who rests there and
          to plan a journey.
        </p>

        <DirectorySearch total={MAZAARS.length}>
          <nav aria-label="Jump to a region" className="mt-8 flex flex-wrap gap-2">
            {groups.map((g) => (
              <a
                key={g.name}
                href={`#${anchor(g.name)}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 font-semibold hover:border-ink"
              >
                {g.name}
                <span className="ml-2 text-ink-3 tabular">{g.list.length}</span>
              </a>
            ))}
          </nav>

          {groups.map((g, gi) => (
            <section key={g.name} id={anchor(g.name)} aria-labelledby={`${anchor(g.name)}-heading`} className="mt-16 scroll-mt-24">
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
                <h2 id={`${anchor(g.name)}-heading`} className="text-2xl font-medium">
                  {g.name}
                </h2>
                <p className="text-ink-3 tabular">{g.list.length === 1 ? "1 mazaar" : `${g.list.length} mazaraat`}</p>
              </div>
              <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {g.list.map((m, i) => (
                  <li key={m.id}>
                    <MazaarCard mazaar={m} priority={gi === 0 && i < 4} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </DirectorySearch>

        <div className="mt-20 border-t border-line pt-12">
          <TrailList headingId="directory-trails" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
