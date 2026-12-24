import { useParams } from "react-router-dom";
import { JourneyFlow } from "@/planner/components/flow/journey-flow";
import { STEPS, isStage } from "@/planner/lib/journey";
import { useTitle } from "@/planner/lib/use-title";
import PlannerNotFound from "./PlannerNotFound";

export default function PlanStepPage() {
  const { id = "", step = "" } = useParams();
  const found = STEPS.find((s) => s.id === step);
  useTitle(found ? found.label : "Your plan");
  if (!isStage(step) || !/^[a-z0-9-]{4,40}$/i.test(id)) return <PlannerNotFound />;
  return <JourneyFlow id={id} stage={step} />;
}
