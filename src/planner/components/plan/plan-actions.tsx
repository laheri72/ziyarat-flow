
import { useState } from "react";
import type { Journey } from "@/planner/lib/journey";
import { googleRouteLinks } from "@/planner/lib/route-links";
import { shareUrl } from "@/planner/lib/share";
import type { Plan } from "@/planner/lib/use-plan";
import { CheckIcon, ExternalIcon, PrintIcon, ShareIcon } from "../icons";
import { buttonStyles } from "../ui";

type ShareState = "idle" | "copied" | { manual: string };

export function PlanActions({ journey, plan, title }: { journey: Journey; plan: Plan; title: string }) {
  const [share, setShare] = useState<ShareState>("idle");
  const routes = plan.totals.pending ? null : googleRouteLinks(plan.stages);

  async function onShare() {
    const url = shareUrl(window.location.origin, journey);
    // The phone's own share sheet where there is one (WhatsApp and the rest); otherwise copy the link.
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, text: `Ziyarat plan: ${title}`, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShare("copied");
      window.setTimeout(() => setShare("idle"), 4000);
    } catch {
      setShare({ manual: url });
    }
  }

  return (
    <section aria-label="Share and print" className="mt-6 print:hidden">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onShare} className={buttonStyles("secondary", "md")}>
          {share === "copied" ? <CheckIcon size={20} /> : <ShareIcon size={20} />}
          {share === "copied" ? "Link copied" : "Share"}
        </button>
        <button type="button" onClick={() => window.print()} className={buttonStyles("secondary", "md")}>
          <PrintIcon size={20} />
          Print
        </button>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {share === "copied" ? "Link copied. Anyone who opens it gets their own copy of this plan." : ""}
      </p>
      {share === "copied" && <p className="mt-2 text-sm text-ink-2">Anyone who opens the link gets their own copy of this plan.</p>}
      {typeof share === "object" && (
        <label className="mt-3 block">
          <span className="mb-1 block text-sm font-semibold text-ink-2">Copy this link to share the plan</span>
          <input
            readOnly
            value={share.manual}
            onFocus={(e) => e.currentTarget.select()}
            className="h-12 w-full rounded-control border-2 border-line-strong bg-surface px-3 text-sm"
          />
        </label>
      )}

      {routes && (
        <div className="mt-4">
          <p className="text-sm text-ink-2">
            {routes.length === 1 ? "Drive it with Google Maps:" : "Drive it with Google Maps, one part at a time:"}
          </p>
          <ul className="mt-1 flex flex-wrap gap-x-5">
            {routes.map((r, i) => (
              <li key={r.href}>
                <a
                  href={r.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 font-semibold underline decoration-zari underline-offset-4 hover:decoration-2"
                >
                  {routes.length === 1 ? "Whole route" : `Part ${i + 1}`}
                  <span className="sr-only">, opens Google Maps</span>
                  <ExternalIcon size={18} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
