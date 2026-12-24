import { ESTIMATE } from "@/planner/lib/travel";

// Countries whose scheduled flights are limited: only some of their airports have service, and most countries have
// no direct flights there, so travellers connect through a hub. The airport data only says an airport has scheduled
// flights, not where they go, so this is curated by hand. Review it whenever operations change.

export type LimitedCountry = {
  name: string;
  // Airports with current scheduled passenger flights.
  airports: string[];
  // Where travellers usually connect, best known first.
  hubs: string[];
  // Countries those hubs are in: travellers already there can fly in directly.
  hubCountries: string[];
  // Shown on every stage into or out of the country.
  advisory: string;
  // Shown when the traveller asked for road travel.
  overland: string;
  // Direct routes that have been listed but must be confirmed, by the other end's country code.
  listedDirect?: Record<string, string>;
};

export const LIMITED: Record<string, LimitedCountry> = {
  // Reviewed November 2026. Routes: India to Jeddah, Riyadh or Dammam, Muscat, Kuwait City, Addis Ababa, Cairo,
  // Amman or Djibouti, then on to Aden (or Sana'a or Seiyun, depending on availability and permissions).
  YE: {
    name: "Yemen",
    airports: ["ADE", "SAH", "GXF"],
    hubs: ["JED", "RUH", "DMM", "MCT", "KWI", "ADD", "CAI", "AMM", "JIB"],
    hubCountries: ["SA", "OM", "KW", "ET", "EG", "JO", "DJ"],
    advisory:
      "Flights to Yemen are limited and change often. Before booking, check current flight operations, transit and entry visas, Yemeni entry permission, and security advisories.",
    overland:
      "Travelling overland to Yemen through Oman or Saudi Arabia is geographically possible, but border access is highly restricted and security-sensitive; planned as a flight.",
    listedDirect: { IN: "Mumbai–Aden has appeared as a direct flight in published route listings; confirm current operations with the airline." },
  },
};

export const CONNECTION_MIN = ESTIMATE.connectionMin;

// The limited country a flight between these two countries touches, and whether it needs a connection.
export function limitedRoute(from: string, to: string): { rule: LimitedCountry; other: string; connect: boolean } | null {
  if (from === to) return null;
  const [code, other] = LIMITED[to] ? [to, from] : LIMITED[from] ? [from, to] : [null, null];
  if (!code || !other) return null;
  const rule = LIMITED[code];
  return { rule, other, connect: !rule.hubCountries.includes(other) };
}
