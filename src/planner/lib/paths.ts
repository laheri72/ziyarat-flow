// The planner lives under this prefix so it never clashes with the rest of the app (login is "/").
export const PLANNER_BASE = "/planner";

// "/mazaars" becomes "/planner/mazaars"; "/" becomes "/planner". Anything else (external links) passes through.
export function plannerPath(href: string): string {
  if (!href.startsWith("/")) return href;
  return href === "/" ? PLANNER_BASE : `${PLANNER_BASE}${href}`;
}
