import { MAZAARS, type Mazaar } from "./mazaars";

// Ready-made journeys, worked out from the mazaar data so they stay right as mazaars are added. Opening one starts
// a journey with its mazaars already chosen; the traveller adds where they start from.

export type Trail = { id: string; title: string; description: string; mazaarIds: string[] };

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const regionOf = (m: Mazaar) => (m.countryCode === "IN" ? m.region : m.country);
const duatCount = (list: Mazaar[]) => list.reduce((n, m) => n + m.duat.length, 0);

function buildTrails(): Trail[] {
  const trails: Trail[] = [];

  for (const [code, place] of [["IN", "India"], ["YE", "Yemen"]] as const) {
    const list = MAZAARS.filter((m) => m.countryCode === code && m.duat.length > 0);
    if (list.length < 2) continue;
    trails.push({
      id: `duat-${slug(place)}`,
      title: `Mazaraat of the Du'aat in ${place}`,
      description: `${list.length} mazaraat where ${duatCount(list)} Du'aat al-Mutlaqeen rest.`,
      mazaarIds: list.map((m) => m.id),
    });
  }

  const regions = [...new Set(MAZAARS.filter((m) => m.countryCode === "IN").map(regionOf))].sort();
  for (const region of regions) {
    const list = MAZAARS.filter((m) => m.countryCode === "IN" && regionOf(m) === region);
    if (list.length < 2) continue;
    trails.push({
      id: `all-${slug(region)}`,
      title: `All mazaraat in ${region}`,
      description: `${list.length} mazaraat${list.some((m) => m.duat.length) ? `, including ${duatCount(list)} Du'aat` : ""}.`,
      mazaarIds: list.map((m) => m.id),
    });
  }
  return trails;
}

export const TRAILS: readonly Trail[] = buildTrails();
export const getTrail = (id: string) => TRAILS.find((t) => t.id === id);
