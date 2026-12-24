import { type ComponentProps, useMemo } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { plannerPath } from "@/planner/lib/paths";

type LinkProps = Omit<ComponentProps<typeof RouterLink>, "to"> & { href: string };

// Planner links are written as "/mazaars"; this adds the planner's prefix so they land inside it.
export function Link({ href, ...props }: LinkProps) {
  return <RouterLink to={plannerPath(href)} {...props} />;
}

export function useRouter() {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      push: (href: string) => navigate(plannerPath(href)),
      replace: (href: string) => navigate(plannerPath(href), { replace: true }),
    }),
    [navigate],
  );
}
