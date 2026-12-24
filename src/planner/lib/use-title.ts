import { useEffect } from "react";

// Sets the browser tab title while a planner page is open, then restores the previous one.
export function useTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} – Rihlat al-Zair`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
