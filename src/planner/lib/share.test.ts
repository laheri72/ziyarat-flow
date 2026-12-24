import { describe, expect, it } from "vitest";
import { createJourney } from "./journey";
import { decodeJourney, encodeJourney, shareUrl } from "./share";

const planned = createJourney({
  name: "Ziyarat with family — Ramadan",
  start: { id: "osm:N1", kind: "place", name: "Mumbai", detail: "Maharashtra, India", lat: 19.055, lng: 72.8692, countryCode: "IN" },
  mazaarIds: ["mazar-e-qutbi", "mazar-e-fakhri"],
  nearbyIds: ["mazar-e-saifee"],
  radiusKm: 50,
  roundTrip: false,
  mode: "mixed",
  legModes: { "osm:N1>m:mazar-e-qutbi": "train" },
  legTrains: { "osm:N1>m:mazar-e-qutbi": "12009" },
  legAirports: {},
  customOrder: ["m:mazar-e-fakhri", "m:mazar-e-qutbi", "m:mazar-e-saifee"],
  step: "plan",
});

describe("share links", () => {
  it("carry every answer to a new copy with its own id", () => {
    const copy = decodeJourney(encodeJourney(planned))!;
    expect(copy.id).not.toBe(planned.id);
    const answers = (j: typeof planned) => ({ ...j, id: "", createdAt: "", updatedAt: "" });
    expect(answers(copy)).toEqual(answers(planned));
  });

  it("open at the furthest step the answers allow", () => {
    expect(decodeJourney(encodeJourney(planned))!.step).toBe("plan");
    const unfinished = createJourney({ start: planned.start, mazaarIds: ["mazar-e-qutbi"], mode: null });
    expect(decodeJourney(encodeJourney(unfinished))!.step).toBe("travel");
  });

  it("keep non-Latin text intact", () => {
    const named = createJourney({ ...planned, name: "رحلة الزائر" });
    expect(decodeJourney(encodeJourney(named))!.name).toBe("رحلة الزائر");
  });

  it("use only URL-safe characters after the #", () => {
    const url = shareUrl("https://example.org", planned);
    expect(url.startsWith("https://example.org/planner/plan/import#")).toBe(true);
    expect(url.split("#")[1]).toMatch(/^[\w-]+$/);
  });

  it.each([
    ["empty", ""],
    ["not base64", "%%%"],
    ["not JSON", "bm90IGpzb24"],
    ["a JSON list", "WzEsMiwzXQ"],
    ["far too long", "a".repeat(20_000)],
  ])("refuse a link that is %s", (_label, fragment) => {
    expect(decodeJourney(fragment)).toBeNull();
  });

  it("refuse answers that fail validation", () => {
    const bad = Buffer.from(JSON.stringify({ version: 1, radiusKm: -5 })).toString("base64url");
    expect(decodeJourney(bad)).toBeNull();
  });
});
