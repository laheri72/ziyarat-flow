import { describe, expect, it } from "vitest";
import { JOURNEY_VERSION, createJourney, upgradeJourney } from "./journey";
import { readStored, writeStored } from "./journey-store";

const journey = () => JSON.parse(JSON.stringify(createJourney({ name: "Test" })));

describe("readStored", () => {
  it("reads valid journeys", () => {
    const j = journey();
    expect(readStored(JSON.stringify([j])).journeys.map((x) => x.id)).toEqual([j.id]);
  });

  it("treats nothing saved as no journeys", () => {
    expect(readStored(null)).toEqual({ journeys: [], unreadable: [] });
  });

  it("keeps entries it cannot read instead of dropping them", () => {
    const good = journey();
    const future = { ...journey(), version: JOURNEY_VERSION + 1, somethingNew: true };
    const stored = readStored(JSON.stringify([good, future, "garbage"]));
    expect(stored.journeys).toHaveLength(1);
    expect(stored.unreadable).toEqual([future, "garbage"]);
  });

  it("writes unreadable entries back unchanged when saving", () => {
    const future = { ...journey(), version: JOURNEY_VERSION + 1 };
    const stored = readStored(JSON.stringify([journey(), future]));
    const saved = JSON.parse(writeStored({ ...stored, journeys: [] }));
    expect(saved).toEqual([future]);
  });

  it("keeps text that is not JSON at all", () => {
    expect(readStored("{broken").unreadable).toEqual(["{broken"]);
  });

  it("fills defaults for fields added after a journey was saved", () => {
    const { legTrains, legAirports, ...older } = journey();
    void legTrains;
    void legAirports;
    const [read] = readStored(JSON.stringify([older])).journeys;
    expect(read.legTrains).toEqual({});
    expect(read.legAirports).toEqual({});
  });
});

describe("upgradeJourney", () => {
  it("leaves current and unrecognised values alone", () => {
    const j = journey();
    expect(upgradeJourney(j)).toEqual(j);
    expect(upgradeJourney("text")).toBe("text");
    expect(upgradeJourney({ no: "version" })).toEqual({ no: "version" });
  });
});
