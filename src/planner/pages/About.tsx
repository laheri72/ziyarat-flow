import { Link } from "@/planner/components/nav";
import type { ReactNode } from "react";
import { SiteFooter } from "@/planner/components/site-footer";
import { SiteHeader } from "@/planner/components/site-header";
import { buttonStyles } from "@/planner/components/ui";
import { DUAT } from "@/planner/lib/duat";
import { MAZAARS } from "@/planner/lib/mazaars";
import { correctionLink } from "@/planner/lib/site";
import { useTitle } from "@/planner/lib/use-title";
import { TIMETABLE_MONTH } from "@/planner/lib/stage";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-2xl font-medium">{title}</h2>
      <div className="mt-4 space-y-4 text-lg leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

const external = "font-semibold text-ink underline decoration-zari underline-offset-4 hover:decoration-2";

function Source({ name, href, children }: { name: string; href: string; children: ReactNode }) {
  return (
    <li>
      <a href={href} target="_blank" rel="noopener noreferrer" className={external}>
        {name}
      </a>
      : {children}
    </li>
  );
}

export default function AboutPage() {
  useTitle("About and sources");
  const report = correctionLink("Correction for Rihlat al-Zair");
  return (
    <>
      <SiteHeader />
      <main id="main" className="site-container pb-24 pt-12">
        <div className="max-w-3xl">
          <h1 className="text-3xl font-medium sm:text-[3.5rem] sm:leading-[1.05]">About and sources</h1>
          <p className="mt-4 text-lg text-ink-2">
            Rihlat al-Zair helps mumineen plan a ziyarat journey. Tell it where you start and which mazaars you wish to visit,
            and it works out the order, the route and the time for every stage, and shows the mazaars near your way.
          </p>

          <Section title="Your journeys">
            <p>
              Journeys are saved in this browser on this device. There is no account and nothing to sign in to. Clearing your
              browser data removes them, and they do not appear on your other devices.
            </p>
            <p>
              When you choose &ldquo;Use my current location&rdquo;, your position is sent to the Photon place-search service
              (see below) only to find the name of your town. Routes are asked of the public OSRM service in the same way,
              with just the coordinates of the places on your journey. Nothing that identifies you is sent.
            </p>
          </Section>

          <Section title="The mazaars">
            <p>
              The planner covers {MAZAARS.length} mazaraat and the resting places of all {DUAT.length} Du&apos;aat al-Mutlaqeen.
              The mazaraat in India, with their names, wording and who rests in each, come from{" "}
              <a href="https://mazaraat.org" target="_blank" rel="noopener noreferrer" className={external}>
                mazaraat.org
              </a>
              . Those in Yemen come from published sources. Locations come from OpenStreetMap, Wikidata or Wikipedia and are
              never guessed; where only the town is known, the mazaar&apos;s page says so.
            </p>
            <p>
              {report ? (
                <>
                  If a name, a location or anything else is wrong or missing,{" "}
                  <a href={report} className={external}>
                    report a correction
                  </a>
                  . Each mazaar&apos;s page also has a link that fills in which mazaar you mean.
                </>
              ) : (
                "If a name, a location or anything else is wrong or missing, tell your local jamaat so it can be corrected."
              )}
            </p>
          </Section>

          <Section title="How the numbers are worked out">
            <p>
              Roads and driving times come from real road routes, with no allowance for traffic or rest stops. Bus times are the
              same roads, a quarter slower. Trains are real direct services from the Indian Railways timetable of {TIMETABLE_MONTH}
              . Flights are estimates between real airports, and travel to and from Yemen is planned with a connection, because
              regular direct flights are not available.
            </p>
            <p>
              Every figure is a guide for planning, not a booking. Before you travel, check current timetables, flights, visas,
              permissions and travel advisories. Each plan explains its own assumptions under &ldquo;How we work out the
              numbers&rdquo;.
            </p>
          </Section>

          <Section title="Data and services">
            <ul className="list-disc space-y-2 pl-6">
              <Source name="OpenStreetMap" href="https://www.openstreetmap.org/copyright">
                map data, place names and locations, © OpenStreetMap contributors, available under the Open Database License
              </Source>
              <Source name="OpenFreeMap" href="https://openfreemap.org">
                the map, with tiles from OpenMapTiles
              </Source>
              <Source name="Esri World Imagery" href="https://www.esri.com">
                satellite views. Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community
              </Source>
              <Source name="OSRM" href="https://project-osrm.org">
                road routes and driving times
              </Source>
              <Source name="Photon by komoot" href="https://photon.komoot.io">
                town and city search
              </Source>
              <Source name="Indian Railways timetable" href="https://github.com/Neo2308/indianrailways-gtfs">
                trains and stations, from a community-published GTFS feed
              </Source>
              <Source name="OurAirports" href="https://ourairports.com/data/">
                airports with scheduled passenger flights, in the public domain
              </Source>
            </ul>
                      </Section>

          <div className="mt-12 flex flex-wrap gap-3">
            <Link href="/plan/new" className={buttonStyles("primary", "lg")}>
              Plan a journey
            </Link>
            <Link href="/mazaars" className={buttonStyles("secondary", "lg")}>
              Browse mazaars
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
