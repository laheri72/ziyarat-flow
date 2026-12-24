import { Link } from "@/planner/components/nav";
import { correctionLink } from "@/planner/lib/site";

const LINKS = [
  { href: "/plan/new", label: "Plan a journey" },
  { href: "/mazaars", label: "Mazaars" },
  { href: "/journeys", label: "My journeys" },
  { href: "/about", label: "About and sources" },
];

const linkStyle = "inline-flex min-h-11 items-center font-semibold underline decoration-zari underline-offset-4 hover:decoration-2";

export function SiteFooter() {
  const report = correctionLink("Correction for Rihlat al-Zair");
  return (
    <footer className="border-t border-line bg-surface">
      <div className="site-container flex flex-col gap-6 py-10 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-sm">
          <p className="font-serif text-xl font-semibold">Rihlat al-Zair</p>
          <p className="mt-2 text-ink-2">
            A ziyarat planner for mumineen.{" "}
            {report ? (
              <>
                If anything is wrong or missing,{" "}
                <a href={report} className="font-semibold text-ink underline decoration-zari underline-offset-4">
                  report a correction
                </a>
                .
              </>
            ) : (
              "If anything is wrong or missing, tell your local jamaat so it can be corrected."
            )}
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={linkStyle}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
