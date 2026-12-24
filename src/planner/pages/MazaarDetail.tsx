import { Link } from "@/planner/components/nav";
import { useParams } from "react-router-dom";
import type { ReactNode } from "react";
import { ExternalIcon } from "@/planner/components/icons";
import { SiteFooter } from "@/planner/components/site-footer";
import { SiteHeader } from "@/planner/components/site-header";
import { Octagon, buttonStyles } from "@/planner/components/ui";
import { duatAt, ordinal, restingCount } from "@/planner/lib/duat";
import { haversineKm } from "@/planner/lib/geo";
import { MAZAARS, getMazaar, placeLine } from "@/planner/lib/mazaars";
import { SITE_URL, correctionLink } from "@/planner/lib/site";
import { formatDistance } from "@/planner/lib/travel";
import { useTitle } from "@/planner/lib/use-title";
import { PLANNER_BASE } from "@/planner/lib/paths";
import PlannerNotFound from "./PlannerNotFound";
import { MazaarMap } from "./mazaar-map";

type Row = { key: string; lead: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode };

// One table style for the Du'aat, the others resting here, and nearby places.
function Table({ rows }: { rows: Row[] }) {
  return (
    <ul className="mt-3 divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
      {rows.map((r) => (
        <li key={r.key} className="flex min-h-16 items-center gap-4 px-4 py-3 sm:px-5">
          <span className="grid w-12 shrink-0 place-items-center">{r.lead}</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-snug">{r.title}</p>
            {r.sub && <p className="text-sm text-ink-3">{r.sub}</p>}
          </div>
          {r.end}
        </li>
      ))}
    </ul>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-12 first:mt-0">
      <h2 id={id} className="text-xl font-medium">
        {title}
      </h2>
      {children}
    </section>
  );
}

const ordinalLead = (n: number) => <span className="font-serif text-xl font-medium text-zari-deep tabular">{ordinal(n)}</span>;
const markLead = <Octagon tone="nearby" size={26} />;

export default function MazaarPage() {
  const { id } = useParams();
  const m = getMazaar(id ?? "");
  useTitle(m ? `${m.name}, ${m.city}` : "Mazaar not found");
  if (!m) return <PlannerNotFound />;

  const near = MAZAARS.filter((o) => o.id !== m.id)
    .map((o) => ({ o, km: haversineKm(m, o) }))
    .filter((x) => x.km <= 300)
    .sort((a, b) => a.km - b.km)
    .slice(0, 6);
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`;
  const duat = duatAt(m.id);
  const about = (m.about || m.description).split(/\n+/).filter(Boolean);
  const correction = correctionLink(`Correction: ${m.name}, ${m.city}`, [
    `Mazaar: ${m.name} (${m.id})`,
    `Page: ${SITE_URL}${PLANNER_BASE}/mazaars/${m.id}`,
    `Location on the map: ${m.lat}, ${m.lng} (${m.precision === "site" ? "the mazaar itself" : "town centre"})`,
  ]);

  return (
    <>
      <SiteHeader />
      <main id="main" className="site-container pb-24 pt-10">
        <nav aria-label="Breadcrumb" className="text-ink-2">
          <Link href="/mazaars" className="inline-flex min-h-11 items-center underline decoration-line-strong underline-offset-4 hover:text-ink">
            All mazaars
          </Link>
        </nav>

        {/* On phones the mark sits above the title, so long names get the full width instead of breaking. */}
        <header className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
          <Octagon tone={duat.length ? "stop" : "nearby"} size={56} />
          <div className="min-w-0">
            <h1 className="text-3xl font-medium sm:text-[3.25rem] sm:leading-[1.05]">{m.name}</h1>
            <p className="mt-2 text-lg text-ink-2">{placeLine(m)}</p>
            {duat.length > 0 && <p className="mt-1 font-semibold text-zari-deep">{restingCount(duat.length)}</p>}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href={`/plan/new?add=${m.id}`} className={buttonStyles("primary", "lg", "text-center")}>
                Plan a journey here
              </Link>
              <Link href={`/plan/new?start=${m.id}`} className={buttonStyles("secondary", "lg", "text-center")}>
                Start a journey from here
              </Link>
            </div>
          </div>
        </header>

        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_27rem] xl:gap-16">
          <div className="min-w-0">
            {duat.length > 0 && (
              <Section id="duat" title="Du'aat resting here">
                <Table rows={duat.map((d) => ({ key: String(d.number), lead: ordinalLead(d.number), title: d.name, sub: d.years }))} />
              </Section>
            )}

            {m.others.length > 0 && (
              <Section id="others" title={duat.length ? "Also resting here" : "Resting here"}>
                <Table rows={m.others.map((o) => ({ key: o, lead: markLead, title: o }))} />
              </Section>
            )}

            {about.length > 0 && (
              <Section id="about" title="About">
                <div className="mt-3 max-w-prose space-y-4 text-lg leading-relaxed">
                  {about.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </Section>
            )}

            {m.nearbyZiyarat.length > 0 && (
              <Section id="atraf" title="Ziyarat close by">
                <Table
                  rows={m.nearbyZiyarat.map((z) => ({
                    key: z.mapUrl,
                    lead: markLead,
                    title: z.name,
                    end: (
                      <a
                        href={z.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold underline decoration-zari underline-offset-4"
                      >
                        Directions <span className="sr-only">to {z.name}, opens Google Maps</span>
                        <ExternalIcon size={16} />
                      </a>
                    ),
                  }))}
                />
              </Section>
            )}

            {near.length > 0 && (
              <Section id="near" title="Other mazaars nearby">
                <ul className="mt-3 divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
                  {near.map(({ o, km }) => (
                    <li key={o.id}>
                      <Link href={`/mazaars/${o.id}`} className="flex min-h-16 items-center gap-4 px-4 py-3 hover:bg-marble sm:px-5">
                        <span className="grid w-12 shrink-0 place-items-center">
                          <Octagon tone={o.duat.length ? "stop" : "nearby"} size={26} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold leading-snug">{o.name}</span>
                          <span className="block text-sm text-ink-3">{o.city}</span>
                        </span>
                        <span className="shrink-0 text-sm text-ink-2 tabular">{formatDistance(km)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>

          <aside aria-label="Location and visiting" className="space-y-4 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-panel border border-line bg-surface">
              <MazaarMap
                stop={{ id: m.id, name: m.name, detail: placeLine(m), lat: m.lat, lng: m.lng, label: "", tone: "stop" }}
                neighbours={near.map(({ o }) => ({
                  id: o.id,
                  name: o.name,
                  detail: placeLine(o),
                  lat: o.lat,
                  lng: o.lng,
                  included: false,
                  detour: null,
                  href: `/mazaars/${o.id}`,
                }))}
              />
              <div className="p-4">
                {m.precision !== "site" && (
                  <p className="mb-3 text-sm text-ink-2">Marked at the centre of {m.city}; ask locally for the way to the mazaar.</p>
                )}
                <a href={directions} target="_blank" rel="noopener noreferrer" className={buttonStyles("secondary", "md", "w-full")}>
                  Directions in Google Maps
                  <ExternalIcon size={18} />
                </a>
                {correction && (
                  <a href={correction} className="mt-3 inline-flex min-h-11 items-center text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">
                    Report a correction to this mazaar
                  </a>
                )}
              </div>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
