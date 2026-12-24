
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Link } from "@/planner/components/nav";
import { useRef, type ReactNode } from "react";
import { type Journey, STEPS, type StepId, canOpen } from "@/planner/lib/journey";
import { BackIcon, CheckIcon } from "../icons";
import { Brand } from "../site-header";
import { buttonStyles } from "../ui";

gsap.registerPlugin(useGSAP);

type Props = {
  journey: Journey;
  step: StepId;
  hint?: ReactNode;
  children: ReactNode;
  footer: ReactNode;
  wide?: boolean;
};

export function FlowShell({ journey, step, hint, children, footer, wide = false }: Props) {
  const scope = useRef<HTMLDivElement>(null);
  const index = STEPS.findIndex((s) => s.id === step);
  const current = STEPS[index];

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-enter]", { y: 14, opacity: 0, duration: 0.45, ease: "power2.out", stagger: 0.06, clearProps: "transform,opacity" });
      });
      return () => mm.revert();
    },
    { scope, dependencies: [step] },
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line/70 bg-marble">
        <div className="site-container flex h-[4.5rem] items-center justify-between gap-3">
          <Brand compact />
          <p className="inline-flex items-center gap-1.5 text-sm text-ink-2">
            <CheckIcon size={18} className="text-zari-deep" />
            <span>
              Saved <span className="hidden sm:inline">on this device</span>
            </span>
          </p>
        </div>
      </header>

      <nav aria-label="Journey steps" className="border-b border-line/70 bg-marble">
        <div className="site-container py-3">
          <p className="text-sm font-semibold text-ink-2 sm:hidden">
            Step {index + 1} of {STEPS.length}: {current.label}
          </p>
          <ol className="mt-2 grid grid-cols-4 gap-1.5 sm:mt-0 sm:gap-3">
            {STEPS.map((s, i) => {
              const done = i < index;
              const isCurrent = i === index;
              const reachable = canOpen(journey, s.id) && !isCurrent;
              const content = (
                <>
                  <span
                    className={`block h-1.5 rounded-full transition-colors ${
                      isCurrent ? "bg-zari" : done ? "bg-ink" : "bg-line"
                    }`}
                  />
                  <span className={`mt-2 hidden text-sm sm:block ${isCurrent ? "font-semibold text-ink" : "text-ink-2"}`}>
                    <span className="tabular">{i + 1}.</span> {s.label}
                  </span>
                </>
              );
              return (
                <li key={s.id} aria-current={isCurrent ? "step" : undefined}>
                  {reachable ? (
                    <Link href={`/plan/${journey.id}/${s.id}`} className="block rounded-md py-1 hover:[&>span:first-child]:bg-ink-2">
                      <span className="sr-only">Go back to step {i + 1}: </span>
                      {content}
                    </Link>
                  ) : (
                    <span className="block py-1">
                      <span className="sr-only">{isCurrent ? "Current step" : "Step"} {i + 1}: </span>
                      {content}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </nav>

      <main id="main" ref={scope} className="flex-1">
        <div className="site-container pb-36 pt-8 sm:pt-12">
          <div className={wide ? "" : "max-w-2xl"}>
            <h1 data-enter className="text-2xl font-medium sm:text-3xl">
              {current.question}
            </h1>
            {hint && (
              <div data-enter className="mt-3 max-w-xl text-lg text-ink-2">
                {hint}
              </div>
            )}
            <div data-enter className="mt-8">
              {children}
            </div>
          </div>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-marble/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="site-container py-3">
          <div className={`flex items-center gap-3 ${wide ? "" : "max-w-2xl"}`}>
            {index > 0 ? (
              <Link href={`/plan/${journey.id}/${STEPS[index - 1].id}`} className={buttonStyles("secondary", "lg", "px-5")}>
                <BackIcon size={22} />
                Back
              </Link>
            ) : (
              <Link href="/" className={buttonStyles("quiet", "lg", "px-4")}>
                Cancel
              </Link>
            )}
            <div className="flex flex-1 justify-end">{footer}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContinueButton({
  href,
  disabled,
  children,
  onClick,
}: {
  href: string;
  disabled?: boolean;
  children: ReactNode;
  onClick?: () => void;
}) {
  if (disabled) {
    return (
      <button type="button" disabled className={buttonStyles("primary", "lg", "w-full sm:w-auto")}>
        {children}
      </button>
    );
  }
  return (
    <Link href={href} onClick={onClick} className={buttonStyles("primary", "lg", "w-full sm:w-auto")}>
      {children}
    </Link>
  );
}
