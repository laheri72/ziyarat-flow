import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HEDGE_AFTER_MS, routeLeg } from "./osrm";
import { NoRouteError } from "./types";

type Plan = { after: number; status?: number; body: unknown };
const FIRST = "routing.openstreetmap.de";
const SECOND = "router.project-osrm.org";

const ok = (km: number) => ({ code: "Ok", routes: [{ distance: km * 1000, duration: 60, geometry: { coordinates: [[72.8, 19], [72.9, 19.1]] } }] });
const A = { lat: 19, lng: 72.8 };
const B = { lat: 19.1, lng: 72.9 };

// A fake fetch: each server answers after a delay (on fake timers) unless the request is cancelled first.
function serve(plans: Record<string, Plan>) {
  const asked: string[] = [];
  const cancelled: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: { signal: AbortSignal }) => {
      const host = new URL(url).hostname;
      asked.push(host);
      const plan = plans[host];
      return new Promise((resolve, reject) => {
        let answered = false;
        const timer = setTimeout(() => {
          answered = true;
          resolve(new Response(JSON.stringify(plan.body), { status: plan.status ?? 200 }));
        }, plan.after);
        // Like a real fetch, cancelling after the response has arrived changes nothing.
        init.signal.addEventListener("abort", () => {
          if (answered) return;
          clearTimeout(timer);
          cancelled.push(host);
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    }),
  );
  return { asked, cancelled };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("asking the OSRM servers", () => {
  it("asks only the first server when it answers quickly", async () => {
    const net = serve({ [FIRST]: { after: 800, body: ok(10) }, [SECOND]: { after: 800, body: ok(99) } });
    const leg = routeLeg(A, B);
    await vi.advanceTimersByTimeAsync(800);
    expect((await leg).distanceKm).toBe(10);
    expect(net.asked).toEqual([FIRST]);
  });

  it("also asks the second when the first stalls, and takes the first answer", async () => {
    const net = serve({ [FIRST]: { after: 12000, body: ok(10) }, [SECOND]: { after: 900, body: ok(20) } });
    const leg = routeLeg(A, B);
    await vi.advanceTimersByTimeAsync(HEDGE_AFTER_MS - 1);
    expect(net.asked).toEqual([FIRST]);
    await vi.advanceTimersByTimeAsync(901);
    expect((await leg).distanceKm).toBe(20);
    expect(net.asked).toEqual([FIRST, SECOND]);
    expect(net.cancelled).toEqual([FIRST]);
  });

  it("moves to the second at once when the first fails", async () => {
    const net = serve({ [FIRST]: { after: 100, status: 503, body: { code: "Busy" } }, [SECOND]: { after: 300, body: ok(20) } });
    const leg = routeLeg(A, B);
    await vi.advanceTimersByTimeAsync(400);
    expect((await leg).distanceKm).toBe(20);
    expect(net.asked).toEqual([FIRST, SECOND]);
  });

  it("treats 'no route' as an answer and stops", async () => {
    const net = serve({ [FIRST]: { after: 100, body: { code: "NoRoute" } }, [SECOND]: { after: 100, body: ok(20) } });
    const leg = routeLeg(A, B);
    const failed = expect(leg).rejects.toBeInstanceOf(NoRouteError);
    await vi.advanceTimersByTimeAsync(5000);
    await failed;
    expect(net.asked).toEqual([FIRST]);
  });

  it("fails only when both servers fail", async () => {
    serve({ [FIRST]: { after: 100, status: 500, body: null }, [SECOND]: { after: 100, status: 500, body: null } });
    const leg = routeLeg(A, B);
    const failed = expect(leg).rejects.toThrow(/OSRM 500/);
    await vi.advanceTimersByTimeAsync(300);
    await failed;
  });

  it("does not let requests stuck on a stalled server hold up the other one", async () => {
    // Three requests at once: two take the first server's slots and stall; all three must still be answered by
    // the second server soon after the hedge, not after the stalled ones time out.
    serve({ [FIRST]: { after: 14000, body: ok(10) }, [SECOND]: { after: 500, body: ok(20) } });
    const legs = [routeLeg(A, B), routeLeg(A, { lat: 19.2, lng: 72.9 }), routeLeg(A, { lat: 19.3, lng: 72.9 })];
    let answered = 0;
    legs.forEach((l) => l.then(() => answered++));
    await vi.advanceTimersByTimeAsync(HEDGE_AFTER_MS + 600);
    expect(answered).toBe(2);
    await vi.advanceTimersByTimeAsync(HEDGE_AFTER_MS + 600);
    expect(answered).toBe(3);
  });

  it("still answers on a slow day, when both servers take several seconds", async () => {
    serve({ [FIRST]: { after: 7000, body: ok(10) }, [SECOND]: { after: 9000, body: ok(20) } });
    const leg = routeLeg(A, B);
    await vi.advanceTimersByTimeAsync(7000);
    expect((await leg).distanceKm).toBe(10);
  });
});
