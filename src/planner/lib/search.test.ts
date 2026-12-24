import { describe, expect, it } from "vitest";
import { buildIndex, fold, normalize, search } from "./search";

type Item = { name: string; city: string };
const items: Item[] = [
  { name: "Dargah-e-Hakimi", city: "Burhanpur" },
  { name: "Mazaar of Moulai Abdullah", city: "Khambhat" },
  { name: "Raudat Tahera", city: "Mumbai" },
  { name: "Mazaar-e-Fakhri", city: "Galiakot" },
  { name: "Mazaar of Syedi Sadiq Ali Saheb", city: "Surat" },
];
const index = buildIndex(items, [
  { get: (i) => i.name, weight: 3 },
  { get: (i) => i.city, weight: 2 },
]);
const names = (q: string) => search(index, q).map((i) => i.name);

describe("normalize and fold", () => {
  it("strips accents, punctuation and case", () => {
    expect(normalize("Dargāh-e-Ḥakīmī")).toBe("dargah e hakimi");
  });

  it("folds common transliteration variants together", () => {
    expect(fold("moulai")).toBe(fold("maulai"));
    expect(fold("mawlai")).toBe(fold("maulai"));
    expect(fold("hakeemi")).toBe(fold("hakimi"));
  });
});

describe("search", () => {
  it("finds by name, city and prefix", () => {
    expect(names("hakimi")[0]).toBe("Dargah-e-Hakimi");
    expect(names("burhan")[0]).toBe("Dargah-e-Hakimi");
    expect(names("mumbai")[0]).toBe("Raudat Tahera");
  });

  it("tolerates spelling variants and small typos", () => {
    expect(names("maulai abdulla")[0]).toBe("Mazaar of Moulai Abdullah");
    expect(names("galiyakot")[0]).toBe("Mazaar-e-Fakhri");
    expect(names("sayyedi sadik")[0]).toBe("Mazaar of Syedi Sadiq Ali Saheb");
  });

  it("requires every word to match", () => {
    expect(names("raudat burhanpur")).toEqual([]);
  });

  it("returns nothing for an empty query", () => {
    expect(names("   ")).toEqual([]);
  });
});
