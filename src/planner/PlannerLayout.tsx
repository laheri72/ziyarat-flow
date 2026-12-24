import { Outlet } from "react-router-dom";
import "./planner.css";

// Wraps every planner page: its own palette, fonts and sizes apply only inside this element.
export default function PlannerLayout() {
  return (
    <div className="planner-root">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-ink focus:px-5 focus:py-3 focus:text-marble"
      >
        Skip to content
      </a>
      <Outlet />
    </div>
  );
}
