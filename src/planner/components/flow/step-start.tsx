
import { useState } from "react";
import { fetchReverse } from "@/planner/lib/api";
import type { Journey, Place } from "@/planner/lib/journey";
import { updateJourney } from "@/planner/lib/journey-store";
import { LocateIcon } from "../icons";
import { PlaceSearch } from "../place-search";
import { Notice, Octagon, buttonStyles } from "../ui";
import { ContinueButton, FlowShell } from "./flow-shell";

type LocateState = { status: "idle" | "locating" } | { status: "error"; message: string };

const GEO_ERRORS: Record<number, string> = {
  1: "Location access is turned off for this site. Type your town instead.",
  2: "Your location could not be found. Type your town instead.",
  3: "Finding your location took too long. Type your town instead.",
};

export function StepStart({ journey }: { journey: Journey }) {
  const [locate, setLocate] = useState<LocateState>({ status: "idle" });
  const setStart = (start: Place | null) => updateJourney(journey.id, (j) => ({ ...j, start, customOrder: null }));

  function locateMe() {
    if (!("geolocation" in navigator)) {
      setLocate({ status: "error", message: "This browser cannot share your location. Type your town instead." });
      return;
    }
    setLocate({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const place = await fetchReverse({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setStart(place);
          setLocate({ status: "idle" });
        } catch {
          setLocate({ status: "error", message: "We found you, but could not name the place. Type your town instead." });
        }
      },
      (err) => setLocate({ status: "error", message: GEO_ERRORS[err.code] ?? GEO_ERRORS[2] }),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 },
    );
  }

  return (
    <FlowShell
      journey={journey}
      step="start"
      hint="A town or city, or a mazaar you are setting out from."
      footer={
        <ContinueButton href={`/plan/${journey.id}/mazaars`} disabled={!journey.start}>
          Continue
        </ContinueButton>
      }
    >
      {journey.start ? (
        <div className="flex items-center gap-4 rounded-panel border border-line bg-surface p-5 shadow-lift">
          <Octagon tone="start" size={40} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-ink-3">Starting from</p>
            <p className="text-xl font-semibold leading-snug">{journey.start.name}</p>
            {journey.start.detail && <p className="text-ink-2">{journey.start.detail}</p>}
          </div>
          <button type="button" onClick={() => setStart(null)} className={buttonStyles("secondary", "md")}>
            Change
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <PlaceSearch
            label="Search for your starting point"
            placeholder="For example, Mumbai or Raudat Tahera"
            includePlaces
            onSelect={setStart}
            autoFocus
          />
          <div className="flex items-center gap-4 text-ink-3">
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>
          <button
            type="button"
            onClick={locateMe}
            disabled={locate.status === "locating"}
            className={buttonStyles("secondary", "lg", "w-full")}
          >
            <LocateIcon />
            {locate.status === "locating" ? "Finding where you are…" : "Use my current location"}
          </button>
          {locate.status === "error" && <Notice tone="alert">{locate.message}</Notice>}
        </div>
      )}
      {!journey.start && <p className="mt-8 text-ink-3">Choose a starting point to continue.</p>}
    </FlowShell>
  );
}
