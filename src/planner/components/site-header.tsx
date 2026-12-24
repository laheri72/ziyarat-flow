import { Link } from "@/planner/components/nav";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group inline-flex min-h-12 items-center gap-3 rounded-control pr-2" aria-label="Rihlat al-Zair, home">
      <img src="/planner-logo.png" alt="" width={44} height={44} className="size-10 sm:size-11" />
      <span className="flex flex-col leading-none">
        <span className="whitespace-nowrap font-serif text-[1.1875rem] font-semibold tracking-[-0.01em] sm:text-[1.3125rem]">Rihlat al-Zair</span>
        {!compact && (
          <span lang="ar" dir="rtl" className="mt-1 self-start font-kufi text-sm text-zari-deep">
            رحلة الزائر
          </span>
        )}
      </span>
    </Link>
  );
}

const NAV = [
  { href: "/mazaars", label: "Mazaars", short: "Mazaars" },
  { href: "/journeys", label: "My journeys", short: "Journeys" },
];

export function SiteHeader() {
  return (
    <header className="border-b border-line/70 bg-marble/90 backdrop-blur supports-[backdrop-filter]:bg-marble/75 sticky top-0 z-30">
      <div className="site-container flex h-[4.5rem] items-center justify-between gap-2 sm:gap-4">
        <Brand />
        <nav aria-label="Main">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-12 items-center whitespace-nowrap rounded-control px-2.5 text-base font-semibold text-ink-2 hover:bg-ink/6 hover:text-ink sm:px-4"
                >
                  <span className="sm:hidden">{item.short}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
