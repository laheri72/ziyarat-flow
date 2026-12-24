import { Link } from "@/planner/components/nav";
import { HeroStart } from "@/planner/components/home/hero-start";
import { SiteFooter } from "@/planner/components/site-footer";
import { SiteHeader } from "@/planner/components/site-header";
import { TrailList } from "@/planner/components/trail-list";
import { Octagon, buttonStyles } from "@/planner/components/ui";
import { DUAT } from "@/planner/lib/duat";
import { MAZAARS } from "@/planner/lib/mazaars";

const STEPS = [
  {
    title: "Tell us where you start",
    text: "A town or city, your current location, or a mazaar you are setting out from.",
  },
  {
    title: "Choose the mazaars to visit",
    text: "Search by name, by town, or by who rests there. We work out the best order for you.",
  },
  {
    title: "See the mazaars on your way",
    text: "Others close to the roads you will travel, with the extra time each one adds. Include any you like.",
  },
  {
    title: "Get your plan",
    text: "Stage by stage by car, bus, train or flight, with distances, times and the route on the map.",
  },
];

export default function Home() {
  const duatMazaars = MAZAARS.filter((m) => m.duat.length > 0).length;
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section aria-labelledby="hero-title">
          <div className="site-container flex min-h-[calc(80svh-4.5rem)] flex-col items-center justify-center py-16 text-center">
            <h1 id="hero-title" className="max-w-4xl text-[2.5rem] font-medium leading-[1.05] sm:text-[3.5rem] xl:text-[4.25rem]">
              Plan your ziyarat. <span className="sm:block">Miss no mazaar along the way.</span>
            </h1>
            <div className="mt-10 w-full max-w-xl text-left">
              <HeroStart />
            </div>
          </div>
        </section>

        <section aria-labelledby="how-title" className="border-t border-line/70 bg-surface">
          <div className="site-container py-16 sm:py-20">
            <h2 id="how-title" className="text-2xl font-medium sm:text-3xl">
              How it works
            </h2>
            <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4 lg:flex-col">
                  <Octagon tone="stop" size={40} label={i + 1} />
                  <div>
                    <h3 className="font-sans text-lg font-semibold leading-snug">{s.title}</h3>
                    <p className="mt-1 text-ink-2">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-10 max-w-2xl text-ink-2">
              Your journeys are saved on this device as you plan, with no account to create.{" "}
              <Link href="/about" className="font-semibold text-ink underline decoration-zari underline-offset-4 hover:decoration-2">
                How the numbers are worked out
              </Link>
            </p>
          </div>
        </section>

        <section aria-labelledby="browse-title">
          <div className="site-container flex flex-col gap-6 py-16 sm:flex-row sm:items-center sm:justify-between sm:py-20">
            <div className="max-w-2xl">
              <h2 id="browse-title" className="text-2xl font-medium sm:text-3xl">
                {MAZAARS.length} mazaraat to explore
              </h2>
              <p className="mt-3 text-lg text-ink-2">
                Including the {duatMazaars} that hold Du&apos;aat al-Mutlaqeen, with the resting places of all {DUAT.length} Du&apos;aat.
                Open any mazaar to see who rests there, where it is, and which mazaars are close by.
              </p>
            </div>
            <Link href="/mazaars" className={buttonStyles("secondary", "lg", "shrink-0")}>
              Browse mazaars
            </Link>
          </div>
        </section>

        <div className="site-container pb-20">
          <TrailList headingId="home-trails" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
