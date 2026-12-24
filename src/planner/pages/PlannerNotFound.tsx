import { Link } from "@/planner/components/nav";
import { useTitle } from "@/planner/lib/use-title";
import { SiteFooter } from "@/planner/components/site-footer";
import { SiteHeader } from "@/planner/components/site-header";
import { buttonStyles } from "@/planner/components/ui";

export default function PlannerNotFound() {
  useTitle("Page not found");
  return (
    <>
      <SiteHeader />
      <main id="main" className="site-container min-h-[60vh] py-20">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-medium">This page does not exist</h1>
          <p className="mt-4 text-lg text-ink-2">The link may be old or mistyped. Start a journey, or look through the mazaars.</p>
          <div className="mt-8 flex flex-wrap gap-3">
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
