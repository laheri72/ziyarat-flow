import { afterEach, describe, expect, it, vi } from "vitest";

async function site(email?: string) {
  vi.resetModules();
  vi.stubEnv("VITE_CONTACT_EMAIL", email ?? "");
  return import("./site");
}

afterEach(() => vi.unstubAllEnvs());

describe("correctionLink", () => {
  it("is absent when no contact address is set", async () => {
    const { correctionLink, CONTACT_EMAIL } = await site();
    expect(CONTACT_EMAIL).toBeNull();
    expect(correctionLink("Anything")).toBeNull();
  });

  it("ignores an address that is not an email", async () => {
    expect((await site("not an email")).CONTACT_EMAIL).toBeNull();
  });

  it("opens an email with the subject and details filled in", async () => {
    const { correctionLink } = await site("corrections@example.org");
    const link = correctionLink("Correction: Mazar-e-Qutbi, Ahmedabad", ["Mazaar: Mazar-e-Qutbi (mazar-e-qutbi)"])!;
    const url = new URL(link);
    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe("corrections@example.org");
    expect(url.searchParams.get("subject")).toBe("Correction: Mazar-e-Qutbi, Ahmedabad");
    expect(url.searchParams.get("body")).toContain("Mazaar: Mazar-e-Qutbi (mazar-e-qutbi)");
    expect(url.searchParams.get("body")).toContain("What is wrong or missing:");
  });
});
