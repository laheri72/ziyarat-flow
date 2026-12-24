import { Route, Routes } from "react-router-dom";
import PlannerLayout from "./PlannerLayout";
import About from "./pages/About";
import Home from "./pages/Home";
import ImportJourney from "./pages/ImportJourney";
import Journeys from "./pages/Journeys";
import MazaarDetail from "./pages/MazaarDetail";
import Mazaars from "./pages/Mazaars";
import NewJourney from "./pages/NewJourney";
import PlanStep from "./pages/PlanStep";
import PlannerNotFound from "./pages/PlannerNotFound";

// Everything under /planner. Paths here are relative to that prefix (see lib/paths.ts).
export default function PlannerApp() {
  return (
    <Routes>
      <Route element={<PlannerLayout />}>
        <Route index element={<Home />} />
        <Route path="mazaars" element={<Mazaars />} />
        <Route path="mazaars/:id" element={<MazaarDetail />} />
        <Route path="about" element={<About />} />
        <Route path="journeys" element={<Journeys />} />
        <Route path="plan/new" element={<NewJourney />} />
        <Route path="plan/import" element={<ImportJourney />} />
        <Route path="plan/:id/:step" element={<PlanStep />} />
        <Route path="*" element={<PlannerNotFound />} />
      </Route>
    </Routes>
  );
}
