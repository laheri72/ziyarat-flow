Ziyarat flow Mnagement for karachi mumineen

## Ziyarat route planner (`/planner`)

A public, no-login planner ported from the Mazaraat project (Rihlat al-Zair). Open `/planner`. It has a mazaar
directory with detail pages, the Du'aat list and ready-made trails, and a step-by-step journey planner (start, mazaars,
mazaars near the route, how you travel) with a map, stage-by-stage car/bus/train/flight plan, a day-by-day schedule,
and share-by-link and print. Journeys are saved in the browser (`localStorage`); there is no account.

- Code lives in `src/planner/` and is loaded lazily, so the rest of the app is unaffected. Its styles apply only inside
  `.planner-root` (`src/planner/planner.css`, palette and sizes in `tailwind.config.ts`).
- There is no planner server. Roads come from the public OSRM servers and place search from Photon, called from the
  browser, and the train timetable and airport data are bundled and load when the first stage is planned.
- Optional env vars: `VITE_CONTACT_EMAIL` (where "report a correction" links go) and `VITE_SITE_URL`.
- `npm test` runs the planner's unit tests; `npm run typecheck:planner` type-checks `src/planner`.
